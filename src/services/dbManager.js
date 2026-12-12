import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import dotenv from 'dotenv';
import { neon } from '@neondatabase/serverless';
import pg from 'pg';
import { UNIVERSITY_SCHEMA_SQL, buildSeedStatements } from './seedData.js';

dotenv.config();

const { Pool } = pg;

export const CORE_TABLES = [
  'department',
  'instructor',
  'student',
  'course',
  'enrollment',
  'payments'
];

const READ_ONLY_START_RE = /^\s*(?:--[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*(SELECT|WITH|SHOW|EXPLAIN|VALUES|TABLE)\b/i;
const MUTATION_KEYWORDS_RE = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE|COPY)\b/i;

function isReadOnlySql(sqlText) {
  const cleaned = String(sqlText || '').trim();
  if (!cleaned) return true;
  if (!READ_ONLY_START_RE.test(cleaned)) return false;
  // Disallow CTEs with modifying statements in read-only mode
  if (/^\s*WITH\b/i.test(cleaned) && MUTATION_KEYWORDS_RE.test(cleaned)) return false;
  return true;
}

function quoteIdent(name) {
  return `"${String(name).replace(/"/g, '""')}"`;
}

function escapeSqlLiteral(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (val instanceof Date) return `'${val.toISOString()}'`;
  return `'${String(val).replace(/'/g, "''")}'`;
}

function escapeCsvCell(val) {
  if (val === null || val === undefined) return '';
  let str;
  if (val instanceof Date) {
    str = val.toISOString();
  } else if (typeof val === 'object') {
    str = JSON.stringify(val);
  } else {
    str = String(val);
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function splitSqlStatements(rawSql) {
  const statements = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < rawSql.length; i++) {
    const ch = rawSql[i];
    const next = rawSql[i + 1];

    if (inLineComment) {
      current += ch;
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      current += ch;
      if (ch === '*' && next === '/') {
        current += '/';
        i++;
        inBlockComment = false;
      }
      continue;
    }
    if (!inSingle && !inDouble) {
      if (ch === '-' && next === '-') {
        inLineComment = true;
        current += '--';
        i++;
        continue;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        current += '/*';
        i++;
        continue;
      }
    }
    if (ch === "'" && !inDouble) {
      if (inSingle && next === "'") {
        current += "''";
        i++;
        continue;
      }
      inSingle = !inSingle;
      current += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      current += ch;
      continue;
    }
    if (ch === ';' && !inSingle && !inDouble) {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
      continue;
    }
    current += ch;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

async function loadPGliteModule() {
  // Support both normal node_modules and Electron app.asar.unpacked
  try {
    const unpackedCandidate = path.join(
      process.resourcesPath || '',
      'app.asar.unpacked',
      'node_modules',
      '@electric-sql',
      'pglite',
      'dist',
      'index.js'
    );
    if (process.resourcesPath && fs.existsSync(unpackedCandidate)) {
      const mod = await import(pathToFileURL(unpackedCandidate).href);
      return mod.PGlite;
    }
  } catch {
    // Fallback to normal package resolution
  }
  const mod = await import('@electric-sql/pglite');
  return mod.PGlite;
}

function buildPgPoolConfig(profile) {
  const sslMode = profile.sslMode || 'prefer';
  let ssl = false;
  if (sslMode === 'require') {
    ssl = { rejectUnauthorized: false };
  } else if (sslMode === 'verify-full') {
    ssl = { rejectUnauthorized: true };
  } else if (sslMode === 'prefer') {
    const urlStr = profile.connectionString || '';
    if (/sslmode=require|neon\.tech|supabase\.co|amazonaws\.com|render\.com|azure\.com/i.test(urlStr)) {
      ssl = { rejectUnauthorized: false };
    }
  }

  if (profile.connectionString && profile.connectionString.trim()) {
    return {
      connectionString: profile.connectionString.trim(),
      ssl,
      max: 8,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000
    };
  }

  return {
    host: profile.host || 'localhost',
    port: Number(profile.port) || 5432,
    database: profile.database || 'postgres',
    user: profile.user || 'postgres',
    password: profile.password || '',
    ssl,
    max: 8,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  };
}

class DatabaseManager {
  constructor() {
    this.activeProfile = null;
    this.driver = null; // 'pglite' | 'postgres' | 'neon'
    this.pglite = null;
    this.pgPool = null;
    this.neonSql = null;
    this.userDataDir = null;
    this.queryLog = [];
    this.logSeq = 0;
    this.connectedAt = null;
    this.lastLatencyMs = null;
    this.initPromise = null;
  }

  setUserDataDir(dir) {
    this.userDataDir = dir;
  }

  getQueryLog() {
    return [...this.queryLog];
  }

  clearQueryLog() {
    this.queryLog = [];
  }

  recordLog(entry) {
    this.logSeq += 1;
    this.queryLog.unshift({
      id: this.logSeq,
      timestamp: new Date().toISOString(),
      connectionName: this.activeProfile?.name || 'Unconnected',
      ...entry
    });
    if (this.queryLog.length > 200) {
      this.queryLog.length = 200;
    }
  }

  async disconnect() {
    if (this.pgPool) {
      try {
        await this.pgPool.end();
      } catch {
        // Ignore pool close errors
      }
      this.pgPool = null;
    }
    if (this.pglite) {
      try {
        await this.pglite.close();
      } catch {
        // Ignore close errors
      }
      this.pglite = null;
    }
    this.neonSql = null;
    this.driver = null;
    this.activeProfile = null;
    this.connectedAt = null;
  }

  async connect(profile) {
    await this.disconnect();

    const driver = profile.driver || 'pglite';
    const start = Date.now();

    if (driver === 'pglite') {
      const PGlite = await loadPGliteModule();
      const baseDir = this.userDataDir || path.join(process.cwd(), '.local-db');
      const safeId = String(profile.id || 'local-default').replace(/[^a-zA-Z0-9_-]/g, '_');
      const dataDir = profile.inMemory ? undefined : path.join(baseDir, 'pgdata', safeId);
      if (dataDir) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      this.pglite = dataDir ? new PGlite(dataDir) : new PGlite();
      await this.pglite.waitReady;
      this.driver = 'pglite';
      this.activeProfile = { ...profile, driver: 'pglite' };
      this.connectedAt = new Date().toISOString();
      this.lastLatencyMs = Date.now() - start;

      // Auto-initialize schema & seed data if brand-new local database has zero public tables
      const check = await this.pglite.query(
        `SELECT COUNT(*)::int AS cnt FROM information_schema.tables WHERE table_schema = 'public'`
      );
      if ((check.rows[0]?.cnt || 0) === 0 && profile.autoSeed !== false) {
        await this.initializeUniversitySchema({ seed: true, systemInternal: true });
      }
    } else if (driver === 'postgres') {
      const poolConfig = buildPgPoolConfig(profile);
      const pool = new Pool(poolConfig);
      try {
        const res = await pool.query('SELECT version() AS version, current_database() AS db');
        this.pgPool = pool;
        this.driver = 'postgres';
        this.activeProfile = { ...profile, driver: 'postgres' };
        this.connectedAt = new Date().toISOString();
        this.lastLatencyMs = Date.now() - start;
        this.recordLog({
          sql: '-- Connected to PostgreSQL: ' + (res.rows[0]?.db || ''),
          durationMs: this.lastLatencyMs,
          rowCount: 1,
          status: 'ok',
          source: 'system'
        });
      } catch (err) {
        await pool.end().catch(() => {});
        throw err;
      }
    } else if (driver === 'neon') {
      const url = (profile.connectionString || '').trim();
      if (!url) throw new Error('Neon connection URL is required');
      const client = neon(url);
      await client.query('SELECT 1 AS ok');
      this.neonSql = client;
      this.driver = 'neon';
      this.activeProfile = { ...profile, driver: 'neon' };
      this.connectedAt = new Date().toISOString();
      this.lastLatencyMs = Date.now() - start;
      this.recordLog({
        sql: '-- Connected to Neon Serverless PostgreSQL',
        durationMs: this.lastLatencyMs,
        rowCount: 1,
        status: 'ok',
        source: 'system'
      });
    } else {
      throw new Error(`Unsupported database driver: ${driver}`);
    }

    return this.getDatabaseMeta();
  }

  async ensureConnected() {
    if (this.driver) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim()) {
          const url = process.env.DATABASE_URL.trim();
          const isNeon = /neon\.tech/i.test(url);
          await this.connect({
            id: 'env-default',
            name: isNeon ? 'Neon (.env)' : 'PostgreSQL (.env)',
            driver: isNeon ? 'neon' : 'postgres',
            connectionString: url,
            sslMode: 'require',
            readOnly: false
          });
        } else {
          await this.connect({
            id: 'local-embedded',
            name: 'Local University PostgreSQL',
            driver: 'pglite',
            readOnly: false,
            autoSeed: true
          });
        }
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  async testConnection(profile) {
    const start = Date.now();
    const driver = profile.driver || 'postgres';

    if (driver === 'pglite') {
      return {
        ok: true,
        driver: 'pglite',
        version: 'PostgreSQL (Embedded Local Engine)',
        database: profile.name || 'local_university_db',
        latencyMs: Date.now() - start
      };
    }

    if (driver === 'postgres') {
      const pool = new Pool(buildPgPoolConfig(profile));
      try {
        const res = await pool.query('SELECT version() AS version, current_database() AS database, current_user AS username');
        const row = res.rows[0] || {};
        return {
          ok: true,
          driver: 'postgres',
          version: String(row.version || '').split(',')[0],
          database: row.database,
          user: row.username,
          latencyMs: Date.now() - start
        };
      } catch (err) {
        return {
          ok: false,
          driver: 'postgres',
          latencyMs: Date.now() - start,
          error: err.message
        };
      } finally {
        await pool.end().catch(() => {});
      }
    }

    if (driver === 'neon') {
      try {
        const url = (profile.connectionString || '').trim();
        if (!url) throw new Error('Connection URL is required');
        const client = neon(url);
        const rows = await client.query('SELECT version() AS version, current_database() AS database, current_user AS username');
        const row = rows[0] || {};
        return {
          ok: true,
          driver: 'neon',
          version: String(row.version || '').split(',')[0],
          database: row.database,
          user: row.username,
          latencyMs: Date.now() - start
        };
      } catch (err) {
        return {
          ok: false,
          driver: 'neon',
          latencyMs: Date.now() - start,
          error: err.message
        };
      }
    }

    return { ok: false, error: `Unknown driver: ${driver}` };
  }

  async rawQuery(queryText, params = [], options = {}) {
    await this.ensureConnected();

    const text = String(queryText || '').trim();
    if (!text) {
      throw new Error('SQL query cannot be empty');
    }

    if (this.activeProfile?.readOnly && !options.systemInternal && !isReadOnlySql(text)) {
      const err = new Error('Connection is in Read-Only Mode. Disable Read-Only on this profile to modify data or schema.');
      this.recordLog({
        sql: text,
        durationMs: 0,
        rowCount: 0,
        status: 'error',
        error: err.message,
        source: options.source || 'query'
      });
      throw err;
    }

    const start = Date.now();
    try {
      let rows = [];
      let fields = [];
      let rowCount = 0;
      let command = '';

      if (this.driver === 'pglite') {
        const result = await this.pglite.query(text, params);
        rows = result.rows || [];
        fields = (result.fields || []).map((f) => ({ name: f.name, dataTypeID: f.dataTypeID }));
        rowCount = typeof result.affectedRows === 'number' && result.affectedRows > 0
          ? result.affectedRows
          : rows.length;
        command = text.split(/\s+/)[0].toUpperCase();
      } else if (this.driver === 'postgres') {
        const result = await this.pgPool.query(text, params);
        rows = result.rows || [];
        fields = (result.fields || []).map((f) => ({ name: f.name, dataTypeID: f.dataTypeID }));
        rowCount = typeof result.rowCount === 'number' ? result.rowCount : rows.length;
        command = result.command || text.split(/\s+/)[0].toUpperCase();
      } else if (this.driver === 'neon') {
        const result = await this.neonSql.query(text, params);
        rows = Array.isArray(result) ? result : (result?.rows || []);
        if (rows.length > 0) {
          fields = Object.keys(rows[0]).map((name) => ({ name }));
        }
        rowCount = rows.length;
        command = text.split(/\s+/)[0].toUpperCase();
      }

      const durationMs = Date.now() - start;
      this.lastLatencyMs = durationMs;

      if (!options.silent) {
        this.recordLog({
          sql: text.length > 500 ? text.slice(0, 500) + '...' : text,
          durationMs,
          rowCount,
          status: 'ok',
          source: options.source || 'query'
        });
      }

      return { rows, fields, rowCount, command, durationMs };
    } catch (error) {
      const durationMs = Date.now() - start;
      if (!options.silent) {
        this.recordLog({
          sql: text.length > 500 ? text.slice(0, 500) + '...' : text,
          durationMs,
          rowCount: 0,
          status: 'error',
          error: error.message,
          source: options.source || 'query'
        });
      }
      throw error;
    }
  }

  async executeScript(rawSql, options = {}) {
    await this.ensureConnected();
    const statements = splitSqlStatements(rawSql);
    if (statements.length === 0) {
      throw new Error('No executable SQL statements found');
    }

    let lastResult = null;
    let totalDuration = 0;
    const results = [];

    for (const stmt of statements) {
      const res = await this.rawQuery(stmt, [], { ...options, source: options.source || 'console' });
      totalDuration += res.durationMs;
      lastResult = res;
      results.push({
        statement: stmt,
        rowCount: res.rowCount,
        command: res.command,
        durationMs: res.durationMs
      });
    }

    return {
      rows: lastResult?.rows || [],
      fields: lastResult?.fields || [],
      rowCount: lastResult?.rowCount || 0,
      command: lastResult?.command || '',
      durationMs: totalDuration,
      statementsExecuted: statements.length,
      summary: results
    };
  }

  async taggedSql(strings, ...values) {
    let queryText = '';
    const params = [];
    for (let i = 0; i < strings.length; i++) {
      queryText += strings[i];
      if (i < values.length) {
        params.push(values[i]);
        queryText += `$${params.length}`;
      }
    }
    const res = await this.rawQuery(queryText, params, { source: 'controller' });
    return res.rows;
  }

  async getDatabaseMeta() {
    await this.ensureConnected();
    try {
      const res = await this.rawQuery(
        `SELECT version() AS version, current_database() AS database, current_user AS username`,
        [],
        { silent: true, systemInternal: true }
      );
      const row = res.rows[0] || {};
      return {
        connected: true,
        profileId: this.activeProfile?.id,
        profileName: this.activeProfile?.name || 'Database',
        driver: this.driver,
        readOnly: Boolean(this.activeProfile?.readOnly),
        version: String(row.version || '').split(',')[0],
        database: row.database || 'university',
        user: row.username || 'postgres',
        latencyMs: res.durationMs,
        connectedAt: this.connectedAt
      };
    } catch (err) {
      return {
        connected: false,
        profileId: this.activeProfile?.id,
        profileName: this.activeProfile?.name || 'Disconnected',
        driver: this.driver,
        readOnly: Boolean(this.activeProfile?.readOnly),
        error: err.message
      };
    }
  }

  async listTables() {
    await this.ensureConnected();
    const res = await this.rawQuery(
      `SELECT table_name, table_type
       FROM information_schema.tables
       WHERE table_schema = 'public'
       ORDER BY table_name`,
      [],
      { silent: true, systemInternal: true }
    );

    const tables = [];
    for (const row of res.rows) {
      const name = row.table_name;
      let count = 0;
      try {
        const cntRes = await this.rawQuery(
          `SELECT COUNT(*)::int AS cnt FROM ${quoteIdent(name)}`,
          [],
          { silent: true, systemInternal: true }
        );
        count = cntRes.rows[0]?.cnt ?? 0;
      } catch {
        count = 0;
      }
      tables.push({
        name,
        type: row.table_type,
        rowCount: count,
        isCore: CORE_TABLES.includes(name.toLowerCase())
      });
    }

    // Sort core tables in canonical order first, then custom tables alphabetically
    tables.sort((a, b) => {
      const idxA = CORE_TABLES.indexOf(a.name.toLowerCase());
      const idxB = CORE_TABLES.indexOf(b.name.toLowerCase());
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.name.localeCompare(b.name);
    });

    return tables;
  }

  async getTableStructure(tableName) {
    await this.ensureConnected();
    const safeName = String(tableName || '').toLowerCase();

    const colsRes = await this.rawQuery(
      `SELECT
         c.column_name,
         c.data_type,
         c.udt_name,
         c.character_maximum_length,
         c.numeric_precision,
         c.numeric_scale,
         c.is_nullable,
         c.column_default,
         c.ordinal_position
       FROM information_schema.columns c
       WHERE c.table_schema = 'public' AND LOWER(c.table_name) = LOWER($1)
       ORDER BY c.ordinal_position`,
      [safeName],
      { silent: true, systemInternal: true }
    );

    if (colsRes.rows.length === 0) {
      throw new Error(`Table "${tableName}" not found in public schema`);
    }

    const pkRes = await this.rawQuery(
      `SELECT kcu.column_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
       WHERE tc.constraint_type = 'PRIMARY KEY'
         AND tc.table_schema = 'public'
         AND LOWER(tc.table_name) = LOWER($1)`,
      [safeName],
      { silent: true, systemInternal: true }
    );
    const pkSet = new Set(pkRes.rows.map((r) => r.column_name));

    const fkRes = await this.rawQuery(
      `SELECT
         tc.constraint_name,
         kcu.column_name,
         ccu.table_name AS foreign_table_name,
         ccu.column_name AS foreign_column_name
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
       JOIN information_schema.constraint_column_usage ccu
         ON ccu.constraint_name = tc.constraint_name
        AND ccu.table_schema = tc.table_schema
       WHERE tc.constraint_type = 'FOREIGN KEY'
         AND tc.table_schema = 'public'
         AND LOWER(tc.table_name) = LOWER($1)`,
      [safeName],
      { silent: true, systemInternal: true }
    );
    const fkMap = new Map();
    for (const fk of fkRes.rows) {
      fkMap.set(fk.column_name, {
        constraintName: fk.constraint_name,
        table: fk.foreign_table_name,
        column: fk.foreign_column_name
      });
    }

    const constraintsRes = await this.rawQuery(
      `SELECT constraint_name, constraint_type
       FROM information_schema.table_constraints
       WHERE table_schema = 'public' AND LOWER(table_name) = LOWER($1)
       ORDER BY constraint_type, constraint_name`,
      [safeName],
      { silent: true, systemInternal: true }
    );

    const columns = colsRes.rows.map((c) => {
      let typeLabel = c.data_type;
      if (c.data_type === 'character varying' && c.character_maximum_length) {
        typeLabel = `VARCHAR(${c.character_maximum_length})`;
      } else if (c.data_type === 'numeric' && c.numeric_precision) {
        typeLabel = `DECIMAL(${c.numeric_precision}, ${c.numeric_scale || 0})`;
      } else if (c.data_type === 'integer') {
        typeLabel = 'INT';
      } else {
        typeLabel = String(c.data_type).toUpperCase();
      }

      return {
        name: c.column_name,
        dataType: c.data_type,
        typeLabel,
        nullable: c.is_nullable === 'YES',
        defaultValue: c.column_default,
        isPrimaryKey: pkSet.has(c.column_name),
        foreignKey: fkMap.get(c.column_name) || null
      };
    });

    // Generate clean CREATE TABLE DDL
    const ddlLines = columns.map((col) => {
      let line = `    ${col.name} ${col.typeLabel}`;
      if (col.isPrimaryKey && pkSet.size === 1) line += ' PRIMARY KEY';
      if (!col.nullable && !(col.isPrimaryKey && pkSet.size === 1)) line += ' NOT NULL';
      if (col.defaultValue) line += ` DEFAULT ${col.defaultValue}`;
      return line;
    });
    if (pkSet.size > 1) {
      ddlLines.push(`    PRIMARY KEY (${Array.from(pkSet).join(', ')})`);
    }
    for (const fk of fkRes.rows) {
      ddlLines.push(
        `    CONSTRAINT ${fk.constraint_name} FOREIGN KEY (${fk.column_name}) REFERENCES ${fk.foreign_table_name}(${fk.foreign_column_name})`
      );
    }
    const ddl = `CREATE TABLE public.${safeName} (\n${ddlLines.join(',\n')}\n);`;

    return {
      tableName: safeName,
      columns,
      primaryKeys: Array.from(pkSet),
      foreignKeys: fkRes.rows,
      constraints: constraintsRes.rows,
      ddl
    };
  }

  async getSchemaGraph() {
    const tables = await this.listTables();
    const nodes = [];
    const edges = [];

    for (const t of tables) {
      try {
        const struct = await this.getTableStructure(t.name);
        nodes.push({
          name: t.name,
          rowCount: t.rowCount,
          isCore: t.isCore,
          columns: struct.columns
        });
        for (const fk of struct.foreignKeys) {
          edges.push({
            fromTable: t.name,
            fromColumn: fk.column_name,
            toTable: fk.foreign_table_name,
            toColumn: fk.foreign_column_name,
            constraintName: fk.constraint_name
          });
        }
      } catch {
        // Skip unreadable tables/views
      }
    }

    return { nodes, edges };
  }

  async browseTable(tableName, opts = {}) {
    await this.ensureConnected();
    const structure = await this.getTableStructure(tableName);
    const validCols = structure.columns.map((c) => c.name);
    const actualTable = structure.tableName;

    const search = String(opts.search || '').trim();
    const sortBy = validCols.includes(opts.sortBy)
      ? opts.sortBy
      : (structure.primaryKeys[0] || validCols[0]);
    const sortDir = String(opts.sortDir || 'ASC').toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
    const limit = Math.min(Math.max(Number(opts.limit) || 100, 1), 1000);
    const offset = Math.max(Number(opts.offset) || 0, 0);

    const params = [];
    let whereSql = '';
    if (search) {
      params.push(`%${search}%`);
      const clauses = validCols.map((c) => `CAST(${quoteIdent(c)} AS TEXT) ILIKE $1`);
      whereSql = `WHERE ${clauses.join(' OR ')}`;
    }

    const countRes = await this.rawQuery(
      `SELECT COUNT(*)::int AS total FROM ${quoteIdent(actualTable)} ${whereSql}`,
      params,
      { silent: true, systemInternal: true }
    );
    const total = countRes.rows[0]?.total ?? 0;

    const dataParams = [...params, limit, offset];
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const dataRes = await this.rawQuery(
      `SELECT * FROM ${quoteIdent(actualTable)} ${whereSql} ORDER BY ${quoteIdent(sortBy)} ${sortDir} LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      dataParams,
      { source: 'browse' }
    );

    return {
      tableName: actualTable,
      columns: structure.columns,
      primaryKeys: structure.primaryKeys,
      rows: dataRes.rows,
      total,
      limit,
      offset,
      durationMs: dataRes.durationMs
    };
  }

  async getOverviewStats() {
    await this.ensureConnected();
    const meta = await this.getDatabaseMeta();
    const tables = await this.listTables();

    let totalRows = 0;
    const tableMap = {};
    for (const t of tables) {
      totalRows += t.rowCount;
      tableMap[t.name.toLowerCase()] = t.rowCount;
    }

    // Pull lightweight domain KPIs if core tables exist
    const kpis = {
      totalPaymentsPaid: null,
      totalPaymentsPending: null,
      avgSalary: null,
      avgCourseCredit: null,
      fkConstraintCount: 0,
      unenrolledStudents: 0,
      pendingPaymentsCount: 0,
      departmentBreakdown: [],
      recentPayments: []
    };

    try {
      const fkCntRes = await this.rawQuery(
        `SELECT COUNT(*)::int AS cnt FROM information_schema.table_constraints
         WHERE table_schema = 'public' AND constraint_type = 'FOREIGN KEY'`,
        [],
        { silent: true, systemInternal: true }
      );
      kpis.fkConstraintCount = fkCntRes.rows[0]?.cnt ?? 0;

      if (tableMap.student !== undefined && tableMap.enrollment !== undefined) {
        const unRes = await this.rawQuery(
          `SELECT COUNT(*)::int AS cnt FROM Student s
           WHERE NOT EXISTS (SELECT 1 FROM Enrollment e WHERE e.Student_ID = s.Student_ID)`,
          [],
          { silent: true, systemInternal: true }
        );
        kpis.unenrolledStudents = unRes.rows[0]?.cnt ?? 0;
      }

      if (tableMap.payments !== undefined) {
        const payRes = await this.rawQuery(
          `SELECT
             COALESCE(SUM(CASE WHEN LOWER(Payment_Status) = 'paid' THEN Payment_Amount ELSE 0 END), 0) AS paid_total,
             COALESCE(SUM(CASE WHEN LOWER(Payment_Status) = 'pending' THEN Payment_Amount ELSE 0 END), 0) AS pending_total,
             COUNT(*) FILTER (WHERE LOWER(Payment_Status) = 'pending')::int AS pending_count
           FROM Payments`,
          [],
          { silent: true, systemInternal: true }
        );
        kpis.totalPaymentsPaid = Number(payRes.rows[0]?.paid_total || 0);
        kpis.totalPaymentsPending = Number(payRes.rows[0]?.pending_total || 0);
        kpis.pendingPaymentsCount = Number(payRes.rows[0]?.pending_count || 0);

        const recRes = await this.rawQuery(
          `SELECT p.Payment_ID, s.S_Name, s.S_Surname, p.Payment_Status, p.Payment_Method, p.Payment_Date, p.Payment_Amount
           FROM Payments p
           LEFT JOIN Student s ON p.Student_ID = s.Student_ID
           ORDER BY p.Payment_Date DESC NULLS LAST, p.Payment_ID DESC
           LIMIT 6`,
          [],
          { silent: true, systemInternal: true }
        );
        kpis.recentPayments = recRes.rows;
      }

      if (tableMap.instructor !== undefined) {
        const salRes = await this.rawQuery(
          `SELECT ROUND(AVG(Salary)::numeric, 2) AS avg_salary FROM Instructor`,
          [],
          { silent: true, systemInternal: true }
        );
        kpis.avgSalary = Number(salRes.rows[0]?.avg_salary || 0);
      }

      if (tableMap.department !== undefined && tableMap.student !== undefined) {
        const deptRes = await this.rawQuery(
          `SELECT d.Department_No, d.Department_Name,
                  COUNT(DISTINCT s.Student_ID)::int AS students,
                  COUNT(DISTINCT c.Course_ID)::int AS courses,
                  COUNT(DISTINCT i.Instructor_ID)::int AS instructors
           FROM Department d
           LEFT JOIN Student s ON s.Department_No = d.Department_No
           LEFT JOIN Course c ON c.Department_No = d.Department_No
           LEFT JOIN Instructor i ON i.Department_No = d.Department_No
           GROUP BY d.Department_No, d.Department_Name
           ORDER BY students DESC, d.Department_No ASC`,
          [],
          { silent: true, systemInternal: true }
        );
        kpis.departmentBreakdown = deptRes.rows;
      }
    } catch {
      // Non-standard schema — gracefully keep base table stats
    }

    return {
      meta,
      tables,
      totalRows,
      tableCounts: tableMap,
      kpis
    };
  }

  async initializeUniversitySchema({ seed = false, systemInternal = false } = {}) {
    await this.ensureConnected();
    const stmts = splitSqlStatements(UNIVERSITY_SCHEMA_SQL);
    for (const stmt of stmts) {
      await this.rawQuery(stmt, [], { source: 'migration', systemInternal });
    }
    if (seed) {
      await this.seedUniversityData({ systemInternal });
    }
    return { ok: true, tablesCreated: CORE_TABLES.length, seeded: seed };
  }

  async seedUniversityData({ systemInternal = false } = {}) {
    await this.ensureConnected();
    const stmts = buildSeedStatements();
    for (const stmt of stmts) {
      await this.rawQuery(stmt, [], { source: 'seed', systemInternal });
    }
    return { ok: true };
  }

  async exportRows(tableName, rows, format = 'csv') {
    const fmt = String(format).toLowerCase();
    if (fmt === 'json') {
      return JSON.stringify(rows, null, 2);
    }
    if (!rows || rows.length === 0) {
      return fmt === 'sql' ? `-- No rows in ${tableName}\n` : '';
    }
    const cols = Object.keys(rows[0]);
    if (fmt === 'sql') {
      const header = `-- Exported from ${tableName} (${rows.length} rows) at ${new Date().toISOString()}\n`;
      const lines = rows.map((row) => {
        const colList = cols.map(quoteIdent).join(', ');
        const vals = cols.map((c) => escapeSqlLiteral(row[c])).join(', ');
        return `INSERT INTO ${quoteIdent(tableName)} (${colList}) VALUES (${vals});`;
      });
      return header + lines.join('\n') + '\n';
    }
    // Default CSV
    const headerRow = cols.map(escapeCsvCell).join(',');
    const bodyRows = rows.map((row) => cols.map((c) => escapeCsvCell(row[c])).join(','));
    return [headerRow, ...bodyRows].join('\r\n');
  }

  async importRowsIntoTable(tableName, records = []) {
    await this.ensureConnected();
    if (!Array.isArray(records) || records.length === 0) {
      throw new Error('No records provided for import');
    }

    const structure = await this.getTableStructure(tableName);
    const colMap = new Map(structure.columns.map((c) => [c.name.toLowerCase(), c.name]));

    let inserted = 0;
    const errors = [];

    for (let idx = 0; idx < records.length; idx++) {
      const rec = records[idx];
      const matchedCols = [];
      const values = [];

      for (const [k, v] of Object.entries(rec)) {
        const realCol = colMap.get(String(k).trim().toLowerCase());
        if (!realCol) continue;
        if (v === '' || v === undefined || v === null) continue;
        matchedCols.push(realCol);
        values.push(v);
      }

      if (matchedCols.length === 0) {
        errors.push({ row: idx + 1, error: 'No matching columns found' });
        continue;
      }

      const colList = matchedCols.map(quoteIdent).join(', ');
      const placeholders = values.map((_, i) => `$${i + 1}`).join(', ');
      try {
        await this.rawQuery(
          `INSERT INTO ${quoteIdent(structure.tableName)} (${colList}) VALUES (${placeholders})`,
          values,
          { source: 'import' }
        );
        inserted += 1;
      } catch (err) {
        errors.push({ row: idx + 1, error: err.message });
      }
    }

    return { inserted, failed: errors.length, errors: errors.slice(0, 20) };
  }
}

const dbManager = new DatabaseManager();
export default dbManager;
