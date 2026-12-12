import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

/**
 * Persistent connection profile storage.
 * Encrypts sensitive fields (password, connectionString) via Electron safeStorage
 * when running inside Electron, with graceful fallback.
 */
export class ConnectionStore {
  constructor(userDataDir, safeStorage = null) {
    this.userDataDir = userDataDir;
    this.safeStorage = safeStorage;
    this.filePath = path.join(userDataDir, 'connections.json');
    this.state = { activeId: null, profiles: [] };
    this.load();
  }

  canEncrypt() {
    try {
      return Boolean(this.safeStorage && this.safeStorage.isEncryptionAvailable());
    } catch {
      return false;
    }
  }

  encryptSecret(plain) {
    if (!plain) return '';
    if (this.canEncrypt()) {
      return 'enc:' + this.safeStorage.encryptString(String(plain)).toString('base64');
    }
    return 'plain:' + Buffer.from(String(plain), 'utf8').toString('base64');
  }

  decryptSecret(stored) {
    if (!stored) return '';
    try {
      if (stored.startsWith('enc:') && this.canEncrypt()) {
        return this.safeStorage.decryptString(Buffer.from(stored.slice(4), 'base64'));
      }
      if (stored.startsWith('plain:')) {
        return Buffer.from(stored.slice(6), 'base64').toString('utf8');
      }
      return stored;
    } catch {
      return '';
    }
  }

  ensureDefaults() {
    const hasLocal = this.state.profiles.some((p) => p.id === 'local-embedded');
    if (!hasLocal) {
      this.state.profiles.unshift({
        id: 'local-embedded',
        name: 'Local University PostgreSQL',
        driver: 'pglite',
        environment: 'local',
        readOnly: false,
        autoSeed: true,
        isBuiltin: true
      });
    }

    // Auto-import .env DATABASE_URL if present and not yet registered
    const envUrl = (process.env.DATABASE_URL || '').trim();
    if (envUrl) {
      const isNeon = /neon\.tech/i.test(envUrl);
      const existingEnv = this.state.profiles.find((p) => p.id === 'env-default');
      if (!existingEnv) {
        this.state.profiles.push({
          id: 'env-default',
          name: isNeon ? 'Neon Cloud (.env)' : 'PostgreSQL (.env)',
          driver: isNeon ? 'neon' : 'postgres',
          environment: 'production',
          connectionString: this.encryptSecret(envUrl),
          sslMode: 'require',
          readOnly: false,
          isFromEnv: true
        });
        if (!this.state.activeId) {
          this.state.activeId = 'env-default';
        }
      }
    }

    if (!this.state.activeId || !this.state.profiles.some((p) => p.id === this.state.activeId)) {
      this.state.activeId = this.state.profiles[0]?.id || 'local-embedded';
    }
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        if (raw && Array.isArray(raw.profiles)) {
          this.state = raw;
        }
      }
    } catch {
      this.state = { activeId: null, profiles: [] };
    }
    this.ensureDefaults();
    this.save();
  }

  save() {
    fs.mkdirSync(this.userDataDir, { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), 'utf8');
  }

  hydrateProfile(stored) {
    if (!stored) return null;
    return {
      ...stored,
      password: this.decryptSecret(stored.password),
      connectionString: this.decryptSecret(stored.connectionString)
    };
  }

  sanitizeForUi(stored) {
    const hydrated = this.hydrateProfile(stored);
    let displayTarget = 'Embedded PostgreSQL (Local Disk)';
    if (hydrated.driver === 'postgres') {
      if (hydrated.connectionString) {
        try {
          const u = new URL(hydrated.connectionString);
          displayTarget = `${u.hostname}:${u.port || 5432}${u.pathname}`;
        } catch {
          displayTarget = 'PostgreSQL URI';
        }
      } else {
        displayTarget = `${hydrated.host || 'localhost'}:${hydrated.port || 5432}/${hydrated.database || 'postgres'}`;
      }
    } else if (hydrated.driver === 'neon') {
      try {
        const u = new URL(hydrated.connectionString);
        displayTarget = `${u.hostname}${u.pathname}`;
      } catch {
        displayTarget = 'Neon Serverless';
      }
    }

    return {
      id: hydrated.id,
      name: hydrated.name,
      driver: hydrated.driver,
      environment: hydrated.environment || 'development',
      host: hydrated.host || '',
      port: hydrated.port || 5432,
      database: hydrated.database || '',
      user: hydrated.user || '',
      sslMode: hydrated.sslMode || 'prefer',
      readOnly: Boolean(hydrated.readOnly),
      hasPassword: Boolean(hydrated.password),
      hasConnectionString: Boolean(hydrated.connectionString),
      isBuiltin: Boolean(hydrated.isBuiltin),
      isFromEnv: Boolean(hydrated.isFromEnv),
      displayTarget
    };
  }

  listProfiles() {
    return {
      activeId: this.state.activeId,
      profiles: this.state.profiles.map((p) => this.sanitizeForUi(p))
    };
  }

  getProfileById(id) {
    const found = this.state.profiles.find((p) => p.id === id);
    return this.hydrateProfile(found);
  }

  getActiveProfile() {
    return this.getProfileById(this.state.activeId) || this.getProfileById('local-embedded');
  }

  setActiveProfile(id) {
    if (!this.state.profiles.some((p) => p.id === id)) {
      throw new Error(`Connection profile not found: ${id}`);
    }
    this.state.activeId = id;
    this.save();
    return this.getProfileById(id);
  }

  upsertProfile(input) {
    const id = input.id || 'conn_' + crypto.randomBytes(6).toString('hex');
    const existingIdx = this.state.profiles.findIndex((p) => p.id === id);
    const prev = existingIdx >= 0 ? this.state.profiles[existingIdx] : null;

    const stored = {
      id,
      name: String(input.name || 'Untitled Connection').trim(),
      driver: input.driver || 'postgres',
      environment: input.environment || 'development',
      host: String(input.host || '').trim(),
      port: Number(input.port) || 5432,
      database: String(input.database || '').trim(),
      user: String(input.user || '').trim(),
      sslMode: input.sslMode || 'prefer',
      readOnly: Boolean(input.readOnly),
      isBuiltin: Boolean(prev?.isBuiltin),
      password: input.password !== undefined && input.password !== ''
        ? this.encryptSecret(input.password)
        : (prev?.password || ''),
      connectionString: input.connectionString !== undefined && input.connectionString !== ''
        ? this.encryptSecret(input.connectionString)
        : (prev?.connectionString || '')
    };

    if (existingIdx >= 0) {
      this.state.profiles[existingIdx] = stored;
    } else {
      this.state.profiles.push(stored);
    }

    this.save();
    return this.sanitizeForUi(stored);
  }

  deleteProfile(id) {
    const target = this.state.profiles.find((p) => p.id === id);
    if (!target) throw new Error('Profile not found');
    if (target.isBuiltin) throw new Error('Built-in local database profile cannot be deleted');

    this.state.profiles = this.state.profiles.filter((p) => p.id !== id);
    if (this.state.activeId === id) {
      this.state.activeId = 'local-embedded';
    }
    this.save();
    return this.listProfiles();
  }
}
