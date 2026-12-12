(() => {
  'use strict';

  const api = window.workbench;

  const TABLE_TO_ENTITY = {
    department: 'department',
    instructor: 'instructor',
    student: 'student',
    course: 'course',
    enrollment: 'enrollment',
    payments: 'payment'
  };

  const TABLE_DOMAIN = {
    department: 'academic',
    instructor: 'academic',
    student: 'academic',
    course: 'academic',
    enrollment: 'junction',
    payments: 'finance'
  };

  const TABLE_SUBTITLE = {
    department: 'Academic units',
    instructor: 'Faculty & advisors',
    student: 'Enrolled roster',
    course: 'Curriculum catalog',
    enrollment: 'Registrations & grades',
    payments: 'Tuition ledger'
  };

  const ENTITY_SCHEMAS = {
    department: {
      pk: 'department_no',
      autoPk: false,
      fields: [
        { col: 'department_no', payload: 'Department_No', label: 'Department No', type: 'number', required: true, pk: true },
        { col: 'department_name', payload: 'Department_Name', label: 'Department Name', type: 'text', required: true }
      ]
    },
    instructor: {
      pk: 'instructor_id',
      autoPk: false,
      fields: [
        { col: 'instructor_id', payload: 'Instructor_ID', label: 'Instructor ID', type: 'number', required: true, pk: true },
        { col: 'i_name', payload: 'I_Name', label: 'First Name', type: 'text', required: true },
        { col: 'i_surname', payload: 'I_Surname', label: 'Surname', type: 'text', required: true },
        { col: 'salary', payload: 'Salary', label: 'Salary', type: 'decimal', step: '0.01' },
        { col: 'i_age', payload: 'I_Age', label: 'Age', type: 'number' },
        { col: 'i_mail', payload: 'I_Mail', label: 'Email', type: 'email' },
        { col: 'department_no', payload: 'Department_No', label: 'Department', type: 'fk', ref: 'department', required: true }
      ]
    },
    student: {
      pk: 'student_id',
      autoPk: false,
      fields: [
        { col: 'student_id', payload: 'Student_ID', label: 'Student ID', type: 'number', required: true, pk: true },
        { col: 's_name', payload: 'S_Name', label: 'First Name', type: 'text', required: true },
        { col: 's_surname', payload: 'S_Surname', label: 'Surname', type: 'text', required: true },
        { col: 's_age', payload: 'S_Age', label: 'Age', type: 'number' },
        { col: 's_email', payload: 'S_Email', label: 'Email', type: 'email' },
        { col: 'registration_year', payload: 'Registration_Year', label: 'Registration Year', type: 'number' },
        { col: 'grade', payload: 'Grade', label: 'Class / Grade', type: 'text', placeholder: 'e.g. 1, 2, 3, 4' },
        { col: 'department_no', payload: 'Department_No', label: 'Department', type: 'fk', ref: 'department', required: true },
        { col: 'advisor_id', payload: 'Advisor_ID', label: 'Academic Advisor', type: 'fk', ref: 'instructor', nullable: true }
      ]
    },
    course: {
      pk: 'course_id',
      autoPk: false,
      fields: [
        { col: 'course_id', payload: 'Course_ID', label: 'Course ID', type: 'number', required: true, pk: true },
        { col: 'course_name', payload: 'Course_Name', label: 'Course Name', type: 'text', required: true },
        { col: 'credit', payload: 'Credit', label: 'Credit (1-10)', type: 'number', required: true },
        { col: 'semester', payload: 'Semester', label: 'Semester', type: 'select', options: ['Fall', 'Spring', 'Summer'] },
        { col: 'instructor_id', payload: 'Instructor_ID', label: 'Instructor', type: 'fk', ref: 'instructor', nullable: true },
        { col: 'department_no', payload: 'Department_No', label: 'Department', type: 'fk', ref: 'department', required: true }
      ]
    },
    enrollment: {
      pk: 'enrollment_id',
      autoPk: false,
      fields: [
        { col: 'enrollment_id', payload: 'Enrollment_ID', label: 'Enrollment ID', type: 'number', required: true, pk: true },
        { col: 'student_id', payload: 'Student_ID', label: 'Student', type: 'fk', ref: 'student', required: true },
        { col: 'course_id', payload: 'Course_ID', label: 'Course', type: 'fk', ref: 'course', required: true },
        { col: 'grade', payload: 'Grade', label: 'Letter Grade', type: 'select', options: ['', 'AA', 'BA', 'BB', 'CB', 'CC', 'DC', 'DD', 'FF'] },
        { col: 'enrollment_date', payload: 'Enrollment_Date', label: 'Enrollment Date', type: 'date' },
        { col: 'semester', payload: 'Semester', label: 'Semester', type: 'select', options: ['Fall', 'Spring', 'Summer'] }
      ]
    },
    payments: {
      pk: 'payment_id',
      autoPk: true,
      fields: [
        { col: 'payment_id', payload: 'Payment_ID', label: 'Payment ID', type: 'number', pk: true, auto: true },
        { col: 'student_id', payload: 'Student_ID', label: 'Student', type: 'fk', ref: 'student', required: true },
        { col: 'payment_status', payload: 'Payment_Status', label: 'Status', type: 'select', options: ['Paid', 'Pending', 'Cancelled'], required: true },
        { col: 'payment_method', payload: 'Payment_Method', label: 'Method', type: 'select', options: ['Credit Card', 'Bank Transfer', 'Wire Transfer', 'Online Portal', 'Cash'] },
        { col: 'payment_date', payload: 'Payment_Date', label: 'Payment Date', type: 'date' },
        { col: 'payment_amount', payload: 'Payment_Amount', label: 'Amount', type: 'decimal', step: '0.01', required: true }
      ]
    }
  };

  const SQL_TEMPLATES = {
    join_students: `-- Students with Department and Academic Advisor\nSELECT s.student_id,\n       s.s_name || ' ' || s.s_surname AS student,\n       d.department_name,\n       i.i_name || ' ' || i.i_surname AS advisor,\n       s.registration_year\nFROM student s\nJOIN department d ON s.department_no = d.department_no\nLEFT JOIN instructor i ON s.advisor_id = i.instructor_id\nORDER BY s.student_id;`,
    dept_summary: `-- Department Academic & Financial Overview\nSELECT d.department_no,\n       d.department_name,\n       COUNT(DISTINCT s.student_id) AS students,\n       COUNT(DISTINCT c.course_id) AS courses,\n       ROUND(AVG(i.salary)::numeric, 2) AS avg_faculty_salary\nFROM department d\nLEFT JOIN student s ON s.department_no = d.department_no\nLEFT JOIN course c ON c.department_no = d.department_no\nLEFT JOIN instructor i ON i.department_no = d.department_no\nGROUP BY d.department_no, d.department_name\nORDER BY students DESC;`,
    payment_ledger: `-- Student Tuition Payment Summary\nSELECT s.student_id,\n       s.s_name || ' ' || s.s_surname AS student,\n       COUNT(p.payment_id) AS tx_count,\n       COALESCE(SUM(CASE WHEN p.payment_status = 'Paid' THEN p.payment_amount ELSE 0 END), 0) AS total_paid,\n       COALESCE(SUM(CASE WHEN p.payment_status = 'Pending' THEN p.payment_amount ELSE 0 END), 0) AS total_pending\nFROM student s\nLEFT JOIN payments p ON p.student_id = s.student_id\nGROUP BY s.student_id, s.s_name, s.s_surname\nORDER BY total_paid DESC;`,
    course_roster: `-- Course Enrollment Roster\nSELECT c.course_id,\n       c.course_name,\n       c.credit,\n       c.semester,\n       i.i_name || ' ' || i.i_surname AS instructor,\n       COUNT(e.enrollment_id) AS enrolled_students\nFROM course c\nLEFT JOIN instructor i ON c.instructor_id = i.instructor_id\nLEFT JOIN enrollment e ON e.course_id = c.course_id\nGROUP BY c.course_id, c.course_name, c.credit, c.semester, i.i_name, i.i_surname\nORDER BY enrolled_students DESC;`,
    pg_tables: `-- Inspect Public Schema Tables & Column Counts\nSELECT t.table_name,\n       COUNT(c.column_name) AS column_count\nFROM information_schema.tables t\nJOIN information_schema.columns c\n  ON t.table_name = c.table_name AND t.table_schema = c.table_schema\nWHERE t.table_schema = 'public'\nGROUP BY t.table_name\nORDER BY t.table_name;`,
    explain_sample: `-- Query Execution Plan Analysis\nEXPLAIN ANALYZE\nSELECT s.s_name, s.s_surname, COUNT(e.enrollment_id) AS courses\nFROM student s\nLEFT JOIN enrollment e ON s.student_id = e.student_id\nGROUP BY s.student_id;`
  };

  const state = {
    meta: null,
    connections: { activeId: null, profiles: [] },
    tables: [],
    sidebarFilter: '',
    reports: [],
    openTabs: [{ key: 'overview', view: 'overview', label: 'Overview', closable: false }],
    activeView: 'overview',
    activeTable: null,
    tableTab: 'data',
    density: localStorage.getItem('udb_density') || 'normal',
    grid: {
      columns: [],
      primaryKeys: [],
      rows: [],
      total: 0,
      limit: 50,
      offset: 0,
      search: '',
      sortBy: '',
      sortDir: 'ASC',
      durationMs: 0,
      selectedKeys: new Set(),
      focusedCell: null // { rowIdx, colName, value }
    },
    structureCache: null,
    inspector: { open: false, mode: 'create', tableName: null, row: null },
    lookups: {},
    lookupIndex: {}, // { department: Map(id -> label), instructor: ..., student: ..., course: ... }
    console: { lastRows: [], history: loadHistory() },
    reportView: { category: 'All', selectedId: 'q1', lastRows: [] },
    er: { graph: null, positions: {}, zoom: 1, dragging: null, panning: null },
    api: { status: null, snippetLang: 'curl' },
    connModal: { editingId: null },
    importState: { tableName: null, picked: null },
    logOpen: false,
    paletteIndex: 0,
    paletteItems: []
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // =========================================================================
  // ZERO-DEPENDENCY POSTGRESQL & CODE SYNTAX HIGHLIGHTER
  // =========================================================================
  const SQL_KEYWORDS = new Set([
    'SELECT', 'FROM', 'WHERE', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'FULL', 'CROSS',
    'ON', 'GROUP', 'BY', 'ORDER', 'ASC', 'DESC', 'LIMIT', 'OFFSET', 'HAVING', 'AS', 'AND',
    'OR', 'NOT', 'IN', 'IS', 'NULL', 'TRUE', 'FALSE', 'INSERT', 'INTO', 'VALUES', 'UPDATE',
    'SET', 'DELETE', 'CREATE', 'TABLE', 'DROP', 'IF', 'EXISTS', 'ALTER', 'ADD', 'COLUMN',
    'PRIMARY', 'KEY', 'FOREIGN', 'REFERENCES', 'CONSTRAINT', 'DEFAULT', 'CHECK', 'UNIQUE',
    'SERIAL', 'INT', 'INTEGER', 'VARCHAR', 'CHAR', 'TEXT', 'DECIMAL', 'NUMERIC', 'DATE',
    'TIMESTAMP', 'BOOLEAN', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'DISTINCT', 'EXPLAIN',
    'ANALYZE', 'INTERVAL', 'CURRENT_DATE', 'CURRENT_TIMESTAMP', 'LIKE', 'ILIKE', 'BETWEEN',
    'RETURNING', 'WITH', 'UNION', 'ALL', 'CONFLICT', 'DO', 'NOTHING', 'TRUNCATE', 'FILTER',
    'NULLS', 'FIRST', 'LAST', 'PUBLIC'
  ]);

  const SQL_FUNCTIONS = new Set([
    'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'ROUND', 'COALESCE', 'LOWER', 'UPPER', 'TRIM',
    'TO_CHAR', 'NULLIF', 'CAST', 'NOW', 'LENGTH', 'SUBSTRING', 'EXTRACT', 'DATE_TRUNC',
    'TRY_CAST', 'VERSION', 'CURRENT_DATABASE', 'CURRENT_USER'
  ]);

  function highlightSql(src) {
    const text = String(src ?? '');
    const re = /(--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
    let out = '';
    let last = 0;
    let match;

    while ((match = re.exec(text)) !== null) {
      if (match.index > last) {
        out += escapeHtml(text.slice(last, match.index));
      }
      const tok = match[0];
      if (tok.startsWith('--') || tok.startsWith('/*')) {
        out += `<span class="tok-cmt">${escapeHtml(tok)}</span>`;
      } else if (tok.startsWith("'")) {
        out += `<span class="tok-str">${escapeHtml(tok)}</span>`;
      } else if (/^\d/.test(tok)) {
        out += `<span class="tok-num">${escapeHtml(tok)}</span>`;
      } else {
        const up = tok.toUpperCase();
        if (SQL_KEYWORDS.has(up)) {
          out += `<span class="tok-kw">${escapeHtml(tok)}</span>`;
        } else if (SQL_FUNCTIONS.has(up)) {
          out += `<span class="tok-fn">${escapeHtml(tok)}</span>`;
        } else {
          out += escapeHtml(tok);
        }
      }
      last = re.lastIndex;
    }

    if (last < text.length) out += escapeHtml(text.slice(last));
    // Ensure trailing newline renders properly inside synced <pre> overlay
    if (text.endsWith('\n')) out += ' ';
    return out;
  }

  function highlightCodeSnippet(src, lang) {
    const text = String(src ?? '');
    const re = /(#[^\n]*|\/\/[^\n]*|"(?:\\.|[^"])*"|'(?:\\.|[^'])*'|\b(?:const|await|async|import|from|let|var|return|print|fetch|curl|headers|console)\b)/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) out += escapeHtml(text.slice(last, m.index));
      const t = m[0];
      if ((lang !== 'js' && t.startsWith('#')) || (lang === 'js' && t.startsWith('//'))) {
        out += `<span class="tok-cmt">${escapeHtml(t)}</span>`;
      } else if (t.startsWith('"') || t.startsWith("'")) {
        out += `<span class="tok-str">${escapeHtml(t)}</span>`;
      } else {
        out += `<span class="tok-kw">${escapeHtml(t)}</span>`;
      }
      last = re.lastIndex;
    }
    if (last < text.length) out += escapeHtml(text.slice(last));
    return out;
  }

  function formatDateCell(val) {
    if (!val) return null;
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) return val.slice(0, 10);
    if (val instanceof Date && !isNaN(val)) return val.toISOString().slice(0, 10);
    return String(val);
  }

  function formatMoney(num) {
    if (num === null || num === undefined || Number.isNaN(Number(num))) return '—';
    return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(num));
  }

  function formatInt(num) {
    if (num === null || num === undefined || Number.isNaN(Number(num))) return '—';
    return new Intl.NumberFormat('en-US').format(Number(num));
  }

  function loadHistory() {
    try {
      const parsed = JSON.parse(localStorage.getItem('udb_sql_history') || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem('udb_sql_history', JSON.stringify(state.console.history.slice(0, 40)));
    } catch {}
  }

  function toast(message, type = 'info') {
    const stack = $('toastStack');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s';
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  function confirmDialog({ title, message, okLabel = 'Confirm', danger = true }) {
    return new Promise((resolve) => {
      const modal = $('confirmModal');
      $('confirmTitle').textContent = title;
      $('confirmMessage').textContent = message;
      const okBtn = $('confirmOkBtn');
      okBtn.textContent = okLabel;
      okBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';
      modal.classList.remove('hidden');

      const cleanup = (result) => {
        modal.classList.add('hidden');
        okBtn.onclick = null;
        $('confirmCancelBtn').onclick = null;
        $('confirmCloseBtn').onclick = null;
        resolve(result);
      };

      okBtn.onclick = () => cleanup(true);
      $('confirmCancelBtn').onclick = () => cleanup(false);
      $('confirmCloseBtn').onclick = () => cleanup(false);
    });
  }

  // =========================================================================
  // RELATIONAL FK LOOKUP CACHE (FOR INLINE GRID LABELS & DRAWER DROPDOWNS)
  // =========================================================================
  function formatLookupOption(refTable, item) {
    if (refTable === 'department') return { value: item.department_no, short: item.department_name, label: `${item.department_no} — ${item.department_name}` };
    if (refTable === 'instructor') return { value: item.instructor_id, short: `${item.i_name} ${item.i_surname}`, label: `${item.instructor_id} — ${item.i_name} ${item.i_surname}` };
    if (refTable === 'student') return { value: item.student_id, short: `${item.s_name} ${item.s_surname}`, label: `${item.student_id} — ${item.s_name} ${item.s_surname}` };
    if (refTable === 'course') return { value: item.course_id, short: item.course_name, label: `${item.course_id} — ${item.course_name}` };
    return { value: '', short: '', label: '' };
  }

  async function refreshAllLookups() {
    const refs = ['department', 'instructor', 'student', 'course'];
    await Promise.all(refs.map(async (ref) => {
      try {
        const res = await api.entity.getAll(TABLE_TO_ENTITY[ref]);
        const items = (res.statusCode === 200 && Array.isArray(res.data?.data)) ? res.data.data : [];
        state.lookups[ref] = items;
        const map = new Map();
        for (const item of items) {
          const opt = formatLookupOption(ref, item);
          map.set(String(opt.value), opt.short);
        }
        state.lookupIndex[ref] = map;
      } catch {
        state.lookups[ref] = [];
        state.lookupIndex[ref] = new Map();
      }
    }));
  }

  function resolveFkShortLabel(tableName, val) {
    if (val === null || val === undefined) return '';
    const map = state.lookupIndex[String(tableName || '').toLowerCase()];
    return map ? (map.get(String(val)) || '') : '';
  }

  function formatCellHtml(colName, rawVal, colMeta = null) {
    if (rawVal === null || rawVal === undefined) {
      return '<span class="cell-null">NULL</span>';
    }
    const lower = colName.toLowerCase();

    if (lower === 'payment_status') {
      const v = String(rawVal);
      const cls = v === 'Paid' ? 'badge-ok' : v === 'Pending' ? 'badge-warn' : 'badge-danger';
      return `<span class="badge ${cls}"><span class="badge-dot"></span>${escapeHtml(v)}</span>`;
    }

    if (lower === 'grade' && String(rawVal).length <= 3) {
      return `<span class="badge badge-accent mono">${escapeHtml(rawVal)}</span>`;
    }

    if (lower.includes('date') || (colMeta && colMeta.dataType === 'date')) {
      return `<span class="cell-num">${escapeHtml(formatDateCell(rawVal))}</span>`;
    }

    if (lower.includes('salary') || lower.includes('amount') || lower.includes('paid') || lower.includes('payment')) {
      if (!Number.isNaN(Number(rawVal)) && String(rawVal).trim() !== '') {
        return `<span class="cell-num">${escapeHtml(formatMoney(rawVal))}</span>`;
      }
    }

    if (colMeta && colMeta.foreignKey) {
      const refTable = colMeta.foreignKey.table;
      const resolved = resolveFkShortLabel(refTable, rawVal);
      const tip = resolved
        ? `${refTable}.${colMeta.foreignKey.column} = ${rawVal} (${resolved}) — Click to jump`
        : `Jump to ${refTable}.${colMeta.foreignKey.column} = ${rawVal}`;
      return `<span class="cell-fk-wrap"><a class="cell-fk-link" data-fk-table="${escapeHtml(refTable)}" data-fk-val="${escapeHtml(rawVal)}" title="${escapeHtml(tip)}">${escapeHtml(rawVal)}</a>${resolved ? `<span class="fk-inline-label">${escapeHtml(resolved)}</span>` : ''}</span>`;
    }

    if (typeof rawVal === 'number' || (colMeta && (colMeta.dataType === 'integer' || colMeta.dataType === 'numeric'))) {
      return `<span class="cell-num">${escapeHtml(rawVal)}</span>`;
    }

    return escapeHtml(rawVal);
  }

  // =========================================================================
  // THEME & DENSITY
  // =========================================================================
  function initTheme() {
    applyTheme(localStorage.getItem('udb_theme') || 'light');
    applyDensity(state.density);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('udb_theme', theme);
    const icon = $('themeIcon');
    if (!icon) return;
    if (theme === 'dark') {
      icon.innerHTML = '<circle cx="8" cy="8" r="3.2"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1"/>';
    } else {
      icon.innerHTML = '<path d="M13.2 10.2A5.5 5.5 0 0 1 5.8 2.8a5.5 5.5 0 1 0 7.4 7.4Z"/>';
    }
  }

  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  }

  function applyDensity(density) {
    state.density = density === 'compact' ? 'compact' : 'normal';
    localStorage.setItem('udb_density', state.density);
    $('mainDataTable')?.classList.toggle('density-compact', state.density === 'compact');
    $('densityComfortBtn')?.classList.toggle('active', state.density === 'normal');
    $('densityCompactBtn')?.classList.toggle('active', state.density === 'compact');
  }

  // =========================================================================
  // WORKSPACE TABS & CHROME
  // =========================================================================
  function getActiveTabKey() {
    return state.activeView === 'table' && state.activeTable ? `table:${state.activeTable}` : state.activeView;
  }

  function ensureOpenTab(viewName, tableName = null) {
    const key = viewName === 'table' && tableName ? `table:${tableName}` : viewName;
    if (state.openTabs.some((t) => t.key === key)) return;
    const labelMap = {
      overview: 'Overview',
      console: 'SQL Console',
      reports: 'Saved Reports',
      schema: 'ER Schema',
      api: 'REST API'
    };
    state.openTabs.push({
      key,
      view: viewName,
      table: tableName || null,
      label: viewName === 'table' ? tableName : (labelMap[viewName] || viewName),
      closable: key !== 'overview'
    });
  }

  function closeTab(key) {
    const idx = state.openTabs.findIndex((t) => t.key === key);
    if (idx === -1 || !state.openTabs[idx].closable) return;
    const wasActive = getActiveTabKey() === key;
    state.openTabs.splice(idx, 1);
    if (wasActive) {
      const fallback = state.openTabs[Math.max(0, idx - 1)] || state.openTabs[0];
      switchView(fallback.view, fallback.table);
    } else {
      renderWorkspaceTabs();
    }
  }

  function renderWorkspaceTabs() {
    const bar = $('workspaceTabsBar');
    const activeKey = getActiveTabKey();
    bar.innerHTML = state.openTabs.map((t) => {
      const isAct = t.key === activeKey;
      const iconSvg = t.view === 'table'
        ? '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2.5" width="12" height="11" rx="1"/><path d="M2 6h12M6.5 6v7.5"/></svg>'
        : t.view === 'console'
          ? '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2.5 4.5 6 8l-3.5 3.5M7.5 11.5h6"/></svg>'
          : t.view === 'schema'
            ? '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="1.5" y="2" width="5" height="4" rx="0.8"/><rect x="9.5" y="10" width="5" height="4" rx="0.8"/><path d="M6.5 4h2.5v8h0.5"/></svg>'
            : '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/></svg>';
      return `
        <div class="ws-tab ${isAct ? 'active' : ''}" data-tab-key="${escapeHtml(t.key)}" role="tab">
          ${iconSvg}
          <span class="${t.view === 'table' ? 'mono' : ''}" style="${t.view === 'table' ? 'font-size:11.5px;' : ''}">${escapeHtml(t.label)}</span>
          ${t.closable ? `<span class="ws-tab-close" data-tab-close="${escapeHtml(t.key)}" title="Close tab">×</span>` : ''}
        </div>
      `;
    }).join('');
  }

  function updateContextBreadcrumb() {
    const el = $('topbarContextPath');
    if (!el) return;
    if (state.activeView === 'table' && state.activeTable) {
      el.textContent = `public.${state.activeTable} · ${state.tableTab}`;
    } else if (state.activeView === 'reports') {
      const r = state.reports.find((x) => x.id === state.reportView.selectedId);
      el.textContent = r ? `reports / ${r.code}` : 'reports';
    } else {
      el.textContent = state.activeView;
    }
  }

  function renderConnectionChrome() {
    const meta = state.meta || {};
    $('connStatusDot').className = 'status-dot ' + (meta.connected ? 'ok' : 'err');
    $('connPillName').textContent = meta.profileName || 'Not Connected';
    $('connDriverTag').textContent = meta.driver === 'pglite' ? 'LOCAL PG' : meta.driver === 'neon' ? 'NEON' : 'POSTGRES';
    $('connReadOnlyTag').classList.toggle('hidden', !meta.readOnly);

    $('statusEngineText').textContent = meta.connected ? (meta.version || 'PostgreSQL') : 'Disconnected';
    $('statusDbText').textContent = meta.connected ? `${meta.database || 'db'} (${meta.user || 'postgres'})` : (meta.error || '');
    $('statusLatencyText').textContent = meta.latencyMs != null ? `${meta.latencyMs} ms` : '';
  }

  function renderTableNav() {
    const container = $('tableNavList');
    const q = state.sidebarFilter.trim().toLowerCase();
    const filtered = q ? state.tables.filter((t) => t.name.toLowerCase().includes(q)) : state.tables;

    if (!state.tables.length) {
      container.innerHTML = '<div class="muted" style="padding:8px; font-size:12px;">No tables in public schema. Click "Init Schema" below.</div>';
      return;
    }
    if (!filtered.length) {
      container.innerHTML = '<div class="muted" style="padding:8px; font-size:12px;">No matching tables.</div>';
      return;
    }

    container.innerHTML = filtered.map((t) => {
      const isActive = state.activeView === 'table' && state.activeTable === t.name;
      return `
        <button class="nav-item ${isActive ? 'active' : ''}" data-table="${escapeHtml(t.name)}">
          <span class="nav-item-left">
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
              <rect x="2" y="2.5" width="12" height="11" rx="1"/>
              <path d="M2 6h12M6.5 6v7.5"/>
            </svg>
            <span class="nav-item-label mono" style="font-size:12px;">${escapeHtml(t.name)}</span>
          </span>
          <span class="nav-item-count">${formatInt(t.rowCount)}</span>
        </button>
      `;
    }).join('');
  }

  function updateSidebarSelection() {
    document.querySelectorAll('.sidebar .nav-item[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === state.activeView);
    });
    renderTableNav();
  }

  function switchView(viewName, tableName = null) {
    state.activeView = viewName;
    if (tableName) state.activeTable = tableName;

    ensureOpenTab(viewName, state.activeView === 'table' ? state.activeTable : null);
    renderWorkspaceTabs();
    updateContextBreadcrumb();

    document.querySelectorAll('.view-pane').forEach((p) => p.classList.remove('active'));
    const targetPane = $(`view-${viewName}`);
    if (targetPane) targetPane.classList.add('active');

    if (viewName !== 'table') closeInspector();
    updateSidebarSelection();

    if (viewName === 'overview') loadOverview();
    else if (viewName === 'table' && state.activeTable) loadTableView(state.activeTable, true);
    else if (viewName === 'reports') renderReportsView();
    else if (viewName === 'schema') loadSchemaGraph();
    else if (viewName === 'api') loadApiStatus();
    else if (viewName === 'console') {
      syncSqlEditorHighlight();
      renderConsoleHistory();
    }
  }

  async function refreshTableCatalog() {
    try {
      state.tables = await api.db.tables();
      renderTableNav();
    } catch (err) {
      state.tables = [];
      renderTableNav();
      toast('Failed to list tables: ' + err.message, 'err');
    }
  }

  // =========================================================================
  // VIEW: OVERVIEW
  // =========================================================================
  async function loadOverview() {
    try {
      const data = await api.db.overview();
      state.meta = data.meta;
      state.tables = data.tables || [];
      renderConnectionChrome();
      renderTableNav();

      $('overviewDbBadge').textContent = `${data.meta.database || 'public'} · ${data.tables.length} tables`;
      $('overviewConnTarget').textContent = data.meta.profileName || '';
      $('kpiTotalRows').textContent = formatInt(data.totalRows);
      $('kpiTableCount').textContent = `${data.tables.length} tables in public schema`;

      const stu = data.tableCounts.student ?? 0;
      const ins = data.tableCounts.instructor ?? 0;
      const crs = data.tableCounts.course ?? 0;
      const enr = data.tableCounts.enrollment ?? 0;
      $('kpiPeople').textContent = `${formatInt(stu)} / ${formatInt(ins)}`;
      $('kpiCourses').textContent = `${formatInt(crs)} courses · ${formatInt(enr)} enrollments`;

      $('kpiPaid').textContent = data.kpis.totalPaymentsPaid != null ? formatMoney(data.kpis.totalPaymentsPaid) : '—';
      $('kpiPending').textContent = data.kpis.totalPaymentsPending != null
        ? `Pending balance: ${formatMoney(data.kpis.totalPaymentsPending)}`
        : 'No payments table';

      $('kpiAvgSalary').textContent = data.kpis.avgSalary != null ? formatMoney(data.kpis.avgSalary) : '—';
      $('kpiEngine').textContent = `${data.meta.driver === 'pglite' ? 'Embedded PG' : (data.meta.driver || '').toUpperCase()} · ${data.meta.latencyMs ?? 0} ms`;

      // Quick Table Index Strip
      const quickEl = $('overviewQuickTables');
      quickEl.innerHTML = data.tables.slice(0, 6).map((t) => `
        <button class="quick-table-card" data-jump-table="${escapeHtml(t.name)}">
          <div class="quick-table-top">
            <span class="quick-table-name">${escapeHtml(t.name)}</span>
            <span class="quick-table-count">${formatInt(t.rowCount)}</span>
          </div>
          <span class="quick-table-sub">${escapeHtml(TABLE_SUBTITLE[t.name.toLowerCase()] || 'Public table')}</span>
        </button>
      `).join('');

      // Integrity Strip
      $('intFkText').textContent = `${data.kpis.fkConstraintCount || 0} foreign key constraints active`;
      const unenr = data.kpis.unenrolledStudents || 0;
      $('intUnenrolledDot').className = 'status-dot ' + (unenr > 0 ? 'warn' : 'ok');
      $('intUnenrolledText').textContent = unenr > 0 ? `${unenr} student(s) without active enrollments` : 'All students enrolled in courses';

      const pendCnt = data.kpis.pendingPaymentsCount || 0;
      $('intPendingDot').className = 'status-dot ' + (pendCnt > 0 ? 'warn' : 'ok');
      $('intPendingText').textContent = pendCnt > 0 ? `${pendCnt} pending payment transaction(s)` : 'No pending tuition payments';

      const deptBody = $('overviewDeptBody');
      const depts = data.kpis.departmentBreakdown || [];
      if (!depts.length) {
        deptBody.innerHTML = '<tr><td colspan="5" class="muted" style="text-align:center; padding:18px;">No department data available</td></tr>';
      } else {
        const maxStu = Math.max(1, ...depts.map((d) => Number(d.students) || 0));
        deptBody.innerHTML = depts.map((d) => {
          const pct = Math.round(((Number(d.students) || 0) / maxStu) * 100);
          return `
            <tr>
              <td class="cell-num">${escapeHtml(d.department_no)}</td>
              <td>${escapeHtml(d.department_name)}</td>
              <td class="cell-num">
                <span class="bar-track"><span class="bar-fill" style="width:${pct}%"></span></span>
                ${escapeHtml(d.students)}
              </td>
              <td class="cell-num">${escapeHtml(d.courses)}</td>
              <td class="cell-num">${escapeHtml(d.instructors)}</td>
            </tr>
          `;
        }).join('');
      }

      const payBody = $('overviewPayBody');
      const pays = data.kpis.recentPayments || [];
      if (!pays.length) {
        payBody.innerHTML = '<tr><td colspan="5" class="muted" style="text-align:center; padding:18px;">No payment records yet</td></tr>';
      } else {
        payBody.innerHTML = pays.map((p) => {
          const fullName = [p.s_name, p.s_surname].filter(Boolean).join(' ') || '—';
          return `
            <tr>
              <td class="cell-num">${escapeHtml(p.payment_id)}</td>
              <td>${escapeHtml(fullName)}</td>
              <td>${formatCellHtml('payment_status', p.payment_status)}</td>
              <td class="cell-num">${escapeHtml(formatDateCell(p.payment_date) || '—')}</td>
              <td class="cell-num" style="text-align:right;">${escapeHtml(formatMoney(p.payment_amount))}</td>
            </tr>
          `;
        }).join('');
      }
    } catch (err) {
      toast('Could not load database overview: ' + err.message, 'err');
    }
  }

  // =========================================================================
  // VIEW: TABLE EXPLORER
  // =========================================================================
  async function loadTableView(tableName, resetPaging = false) {
    state.activeTable = tableName;
    $('tableViewName').textContent = tableName;
    if (resetPaging) {
      state.grid.offset = 0;
      state.grid.search = '';
      state.grid.sortBy = '';
      state.grid.sortDir = 'ASC';
      state.grid.selectedKeys.clear();
      state.grid.focusedCell = null;
      $('tableSearchInput').value = '';
    }

    const isCore = Boolean(TABLE_TO_ENTITY[tableName.toLowerCase()]);
    $('insertRowBtn').disabled = Boolean(state.meta?.readOnly) || !isCore;
    $('importCsvBtn').disabled = Boolean(state.meta?.readOnly);

    setTableTab(state.tableTab);
    if (state.tableTab === 'data') {
      await fetchTableRows();
    } else {
      await loadTableStructure(tableName);
    }
  }

  function setTableTab(tab) {
    state.tableTab = tab;
    $('tabDataBtn').classList.toggle('active', tab === 'data');
    $('tabStructureBtn').classList.toggle('active', tab === 'structure');
    $('tableDataSubpane').classList.toggle('hidden', tab !== 'data');
    $('tableDataTools').classList.toggle('hidden', tab !== 'data');
    $('tableStructureSubpane').classList.toggle('hidden', tab !== 'structure');
    updateContextBreadcrumb();
    updateBatchBar();
  }

  async function fetchTableRows() {
    if (!state.activeTable) return;
    try {
      const res = await api.db.browse(state.activeTable, {
        search: state.grid.search,
        sortBy: state.grid.sortBy,
        sortDir: state.grid.sortDir,
        limit: state.grid.limit,
        offset: state.grid.offset
      });
      state.grid.columns = res.columns || [];
      state.grid.primaryKeys = res.primaryKeys || [];
      state.grid.rows = res.rows || [];
      state.grid.total = res.total || 0;
      state.grid.durationMs = res.durationMs || 0;
      if (!state.grid.sortBy && state.grid.primaryKeys[0]) state.grid.sortBy = state.grid.primaryKeys[0];
      renderMainDataGrid();
      refreshQueryLogIfOpen();
    } catch (err) {
      toast('Error loading table: ' + err.message, 'err');
    }
  }

  function getRowPkValue(row) {
    const pkCol = state.grid.primaryKeys[0];
    return pkCol ? row[pkCol] : null;
  }

  function renderMainDataGrid() {
    const head = $('mainDataHead');
    const body = $('mainDataBody');
    const cols = state.grid.columns;
    const rows = state.grid.rows;
    const isCore = Boolean(TABLE_TO_ENTITY[state.activeTable?.toLowerCase()]);
    const canModify = isCore && !state.meta?.readOnly;
    const allChecked = rows.length > 0 && rows.every((r) => state.grid.selectedKeys.has(String(getRowPkValue(r))));

    head.innerHTML = `
      <tr>
        <th class="col-check">
          <input type="checkbox" id="selectAllRowsChk" ${allChecked ? 'checked' : ''} ${rows.length === 0 ? 'disabled' : ''}>
        </th>
        <th class="col-rownum">#</th>
        ${cols.map((c) => {
          const isSorted = state.grid.sortBy === c.name;
          const arrow = isSorted ? (state.grid.sortDir === 'ASC' ? '▲' : '▼') : '';
          const keyBadge = c.isPrimaryKey
            ? '<span class="key-badge pk">PK</span>'
            : c.foreignKey ? '<span class="key-badge fk">FK</span>' : '';
          return `
            <th class="sortable ${isSorted ? 'sorted' : ''}" data-sort-col="${escapeHtml(c.name)}">
              <div class="th-inner">
                <span class="th-left">${keyBadge}<span class="mono">${escapeHtml(c.name)}</span></span>
                <span class="th-type">${arrow || escapeHtml(c.typeLabel)}</span>
              </div>
            </th>
          `;
        }).join('')}
        <th class="col-actions"></th>
      </tr>
    `;

    if (rows.length === 0) {
      body.innerHTML = `
        <tr>
          <td colspan="${cols.length + 3}">
            <div class="empty-state">
              <h4>No rows matched</h4>
              <div>${state.grid.search ? 'Try clearing the filter text.' : 'This table currently contains zero records.'}</div>
            </div>
          </td>
        </tr>
      `;
    } else {
      body.innerHTML = rows.map((row, idx) => {
        const pkVal = getRowPkValue(row);
        const pkStr = String(pkVal ?? idx);
        const checked = state.grid.selectedKeys.has(pkStr);
        const isInspected = state.inspector.open && state.inspector.mode === 'edit' &&
          state.inspector.tableName === state.activeTable && String(getRowPkValue(state.inspector.row || {})) === pkStr;
        const rowNumber = state.grid.offset + idx + 1;

        return `
          <tr data-row-idx="${idx}" class="${(checked || isInspected) ? 'selected' : ''}">
            <td class="col-check">
              <input type="checkbox" class="row-select-chk" data-pk="${escapeHtml(pkStr)}" ${checked ? 'checked' : ''}>
            </td>
            <td class="col-rownum">${rowNumber}</td>
            ${cols.map((c) => {
              const focused = state.grid.focusedCell && state.grid.focusedCell.rowIdx === idx && state.grid.focusedCell.colName === c.name;
              return `<td data-col="${escapeHtml(c.name)}" class="${focused ? 'cell-focused' : ''}">${formatCellHtml(c.name, row[c.name], c)}</td>`;
            }).join('')}
            <td class="col-actions">
              <div class="row-actions">
                ${canModify ? `
                  <button class="row-icon-btn" data-row-action="edit" data-row-idx="${idx}" title="Edit record">
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
                      <path d="M11.3 2.7a1.5 1.5 0 0 1 2.1 2.1L5.8 12.4 2.5 13.5l1.1-3.3 7.7-7.5Z"/>
                    </svg>
                  </button>
                  <button class="row-icon-btn danger" data-row-action="delete" data-row-idx="${idx}" title="Delete record">
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
                      <path d="M2.5 4.5h11M6 4.5V3h4v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/>
                    </svg>
                  </button>
                ` : `
                  <button class="row-icon-btn" data-row-action="inspect" data-row-idx="${idx}" title="Inspect record">
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
                      <circle cx="8" cy="8" r="2.2"/><path d="M1.8 8s2.2-4 6.2-4 6.2 4 6.2 4-2.2 4-6.2 4-6.2-4-6.2-4Z"/>
                    </svg>
                  </button>
                `}
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }

    const startRow = state.grid.total === 0 ? 0 : state.grid.offset + 1;
    const endRow = Math.min(state.grid.offset + rows.length, state.grid.total);
    const totalPages = Math.max(1, Math.ceil(state.grid.total / state.grid.limit));
    const currentPage = Math.floor(state.grid.offset / state.grid.limit) + 1;

    $('gridSummaryText').textContent = `Showing ${formatInt(startRow)}–${formatInt(endRow)} of ${formatInt(state.grid.total)} rows · ${state.grid.durationMs} ms`;
    $('pageIndicator').textContent = `Page ${currentPage} / ${totalPages}`;
    $('prevPageBtn').disabled = currentPage <= 1;
    $('nextPageBtn').disabled = currentPage >= totalPages;

    updateFocusedCellHint();
    updateBatchBar();
  }

  function updateFocusedCellHint() {
    const el = $('gridFocusHint');
    const fc = state.grid.focusedCell;
    if (!fc) {
      el.classList.add('hidden');
      return;
    }
    const valStr = fc.value === null || fc.value === undefined ? 'NULL' : String(fc.value);
    const shortVal = valStr.length > 32 ? valStr.slice(0, 32) + '…' : valStr;
    el.textContent = `${fc.colName} = ${shortVal} · Ctrl+C to copy`;
    el.classList.remove('hidden');
  }

  function updateBatchBar() {
    const bar = $('batchActionBar');
    const count = state.grid.selectedKeys.size;
    if (state.tableTab !== 'data' || count === 0) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    $('batchCountLabel').textContent = `${count} row${count === 1 ? '' : 's'} selected`;
    const isCore = Boolean(TABLE_TO_ENTITY[state.activeTable?.toLowerCase()]);
    $('batchDeleteBtn').disabled = !isCore || Boolean(state.meta?.readOnly);
  }

  async function loadTableStructure(tableName) {
    try {
      const struct = await api.db.structure(tableName);
      state.structureCache = struct;
      $('structureColCount').textContent = `${struct.columns.length} columns · ${struct.constraints.length} constraints`;
      $('structureColsBody').innerHTML = struct.columns.map((c, idx) => {
        const keyHtml = c.isPrimaryKey
          ? '<span class="key-badge pk">PK</span>'
          : c.foreignKey ? '<span class="key-badge fk">FK</span>' : '<span class="muted">—</span>';
        const fkRef = c.foreignKey
          ? `<a class="cell-fk-link" data-jump-table="${escapeHtml(c.foreignKey.table)}">${escapeHtml(c.foreignKey.table)}.${escapeHtml(c.foreignKey.column)}</a>`
          : '<span class="muted">—</span>';
        return `
          <tr>
            <td class="cell-num muted">${idx + 1}</td>
            <td class="mono" style="font-weight:600;">${escapeHtml(c.name)}</td>
            <td>${keyHtml}</td>
            <td class="mono">${escapeHtml(c.typeLabel)}</td>
            <td>${c.nullable ? '<span class="muted">YES</span>' : '<span class="badge">NOT NULL</span>'}</td>
            <td class="mono muted">${c.defaultValue ? escapeHtml(c.defaultValue) : '—'}</td>
            <td>${fkRef}</td>
          </tr>
        `;
      }).join('');
      $('structureDdlPre').innerHTML = highlightSql(struct.ddl);
    } catch (err) {
      toast('Could not inspect table structure: ' + err.message, 'err');
    }
  }

  // =========================================================================
  // RECORD INSPECTOR DRAWER
  // =========================================================================
  async function loadLookupsForEntity(tableName) {
    const schema = ENTITY_SCHEMAS[tableName.toLowerCase()];
    if (!schema) return;
    const refsNeeded = new Set(schema.fields.filter((f) => f.type === 'fk').map((f) => f.ref));
    for (const ref of refsNeeded) {
      const entity = TABLE_TO_ENTITY[ref];
      if (!entity) continue;
      const res = await api.entity.getAll(entity);
      const items = (res.statusCode === 200 && Array.isArray(res.data?.data)) ? res.data.data : [];
      state.lookups[ref] = items;
      const map = new Map();
      items.forEach((it) => { const o = formatLookupOption(ref, it); map.set(String(o.value), o.short); });
      state.lookupIndex[ref] = map;
    }
  }

  async function openInspector(mode, tableName, row = null) {
    const lower = tableName.toLowerCase();
    const schema = ENTITY_SCHEMAS[lower];
    state.inspector = { open: true, mode, tableName: lower, row };
    $('recordInspector').classList.remove('hidden');

    const isReadOnly = Boolean(state.meta?.readOnly) || !schema;
    const pkVal = row && schema ? row[schema.pk] : '';

    $('inspectorTitle').textContent = mode === 'create'
      ? `New ${lower} record`
      : (isReadOnly ? `Inspect ${lower} #${pkVal}` : `Edit ${lower} #${pkVal}`);
    $('inspectorSubtitle').textContent = `public.${lower}`;
    $('inspectorDeleteBtn').classList.toggle('hidden', mode !== 'edit' || isReadOnly);
    $('inspectorSaveBtn').classList.toggle('hidden', isReadOnly);
    $('inspectorSaveBtn').textContent = mode === 'create' ? 'Insert Record' : 'Save Changes';

    const body = $('inspectorBody');
    body.innerHTML = '<div class="muted" style="padding:12px;">Loading fields...</div>';

    if (!schema) {
      body.innerHTML = Object.entries(row || {}).map(([k, v]) => `
        <div class="field">
          <label class="mono">${escapeHtml(k)}</label>
          <input class="input mono" type="text" readonly value="${escapeHtml(v ?? '')}">
        </div>
      `).join('');
      return;
    }

    await loadLookupsForEntity(lower);

    const fieldsHtml = schema.fields.map((f) => {
      let currentVal = row ? row[f.col] : '';
      if (f.type === 'date' && currentVal) currentVal = formatDateCell(currentVal);
      if (currentVal === null || currentVal === undefined) currentVal = '';

      if (mode === 'create' && f.auto) {
        return `
          <div class="field">
            <label><span>${escapeHtml(f.label)}</span><span class="field-hint">SERIAL</span></label>
            <input class="input mono" type="text" disabled value="Auto-generated by PostgreSQL">
          </div>
        `;
      }

      const disabledAttr = (mode === 'edit' && f.pk) || isReadOnly ? 'disabled' : '';
      const reqAttr = f.required ? 'required' : '';
      const hint = f.pk ? 'PRIMARY KEY' : f.type === 'fk' ? `FK → ${f.ref}` : (f.required ? 'REQUIRED' : 'OPTIONAL');

      if (f.type === 'fk') {
        const items = state.lookups[f.ref] || [];
        const optionsHtml = [
          `<option value="">${f.nullable ? '— None (NULL) —' : '— Select —'}</option>`,
          ...items.map((item) => {
            const opt = formatLookupOption(f.ref, item);
            const selected = String(opt.value) === String(currentVal) ? 'selected' : '';
            return `<option value="${escapeHtml(opt.value)}" ${selected}>${escapeHtml(opt.label)}</option>`;
          })
        ].join('');
        return `
          <div class="field">
            <label for="fld_${f.col}"><span>${escapeHtml(f.label)}</span><span class="field-hint">${escapeHtml(hint)}</span></label>
            <select id="fld_${f.col}" name="${f.col}" class="select" ${reqAttr} ${disabledAttr}>${optionsHtml}</select>
          </div>
        `;
      }

      if (f.type === 'select') {
        const optionsHtml = f.options.map((opt) => {
          const selected = String(opt) === String(currentVal) ? 'selected' : '';
          return `<option value="${escapeHtml(opt)}" ${selected}>${opt === '' ? '— None —' : escapeHtml(opt)}</option>`;
        }).join('');
        return `
          <div class="field">
            <label for="fld_${f.col}"><span>${escapeHtml(f.label)}</span><span class="field-hint">${escapeHtml(hint)}</span></label>
            <select id="fld_${f.col}" name="${f.col}" class="select" ${reqAttr} ${disabledAttr}>${optionsHtml}</select>
          </div>
        `;
      }

      const inputType = f.type === 'decimal' ? 'number' : f.type;
      const stepAttr = f.step ? `step="${f.step}"` : '';
      const phAttr = f.placeholder ? `placeholder="${escapeHtml(f.placeholder)}"` : '';
      const monoCls = (f.type === 'number' || f.type === 'decimal' || f.type === 'date') ? 'mono' : '';

      return `
        <div class="field">
          <label for="fld_${f.col}"><span>${escapeHtml(f.label)}</span><span class="field-hint">${escapeHtml(hint)}</span></label>
          <input id="fld_${f.col}" name="${f.col}" class="input ${monoCls}" type="${inputType}" ${stepAttr} ${phAttr} value="${escapeHtml(currentVal)}" ${reqAttr} ${disabledAttr}>
        </div>
      `;
    }).join('');

    body.innerHTML = `<div id="inspectorError" class="inspector-error hidden"></div>${fieldsHtml}`;
    renderMainDataGrid();
  }

  function closeInspector() {
    state.inspector.open = false;
    state.inspector.row = null;
    $('recordInspector').classList.add('hidden');
    if (state.activeView === 'table') renderMainDataGrid();
  }

  async function handleInspectorSubmit(e) {
    e.preventDefault();
    const { mode, tableName, row } = state.inspector;
    const schema = ENTITY_SCHEMAS[tableName];
    const entity = TABLE_TO_ENTITY[tableName];
    if (!schema || !entity) return;

    const payload = {};
    for (const f of schema.fields) {
      if (mode === 'create' && f.auto) continue;
      if (mode === 'edit' && f.pk) continue;
      const el = $(`fld_${f.col}`);
      if (!el) continue;
      const raw = el.value.trim();

      if (raw === '') payload[f.payload] = null;
      else if (f.type === 'number' || f.type === 'fk') payload[f.payload] = parseInt(raw, 10);
      else if (f.type === 'decimal') payload[f.payload] = parseFloat(raw);
      else payload[f.payload] = raw;
    }

    const errBox = $('inspectorError');
    errBox.classList.add('hidden');

    try {
      const res = mode === 'create'
        ? await api.entity.create(entity, payload)
        : await api.entity.update(entity, row[schema.pk], payload);

      if (res.statusCode === 200 || res.statusCode === 201) {
        toast(mode === 'create' ? `Inserted row into ${tableName}` : `Updated ${tableName} record`, 'ok');
        closeInspector();
        await Promise.all([fetchTableRows(), refreshTableCatalog(), refreshAllLookups()]);
      } else {
        errBox.textContent = res.data?.details || res.data?.error || res.data?.message || 'Operation failed';
        errBox.classList.remove('hidden');
      }
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
    }
  }

  async function deleteSingleRow(tableName, row) {
    const lower = tableName.toLowerCase();
    const schema = ENTITY_SCHEMAS[lower];
    const entity = TABLE_TO_ENTITY[lower];
    if (!schema || !entity) return;

    const id = row[schema.pk];
    const ok = await confirmDialog({
      title: `Delete ${lower} record`,
      message: `Permanently delete record ${schema.pk} = ${id} from public.${lower}? This may fail if referenced by foreign keys.`,
      okLabel: 'Delete Row',
      danger: true
    });
    if (!ok) return;

    const res = await api.entity.delete(entity, id);
    if (res.statusCode === 200) {
      state.grid.selectedKeys.delete(String(id));
      toast(`Deleted ${lower} #${id}`, 'ok');
      if (state.inspector.open && String(state.inspector.row?.[schema.pk]) === String(id)) closeInspector();
      await Promise.all([fetchTableRows(), refreshTableCatalog(), refreshAllLookups()]);
    } else {
      toast(res.data?.details || res.data?.error || 'Delete failed', 'err');
    }
  }

  async function deleteBatchSelected() {
    const lower = state.activeTable?.toLowerCase();
    const entity = TABLE_TO_ENTITY[lower];
    if (!entity || state.grid.selectedKeys.size === 0) return;

    const ids = Array.from(state.grid.selectedKeys);
    const ok = await confirmDialog({
      title: `Delete ${ids.length} selected rows`,
      message: `Permanently delete ${ids.length} selected record(s) from public.${lower}?`,
      okLabel: `Delete ${ids.length} Rows`,
      danger: true
    });
    if (!ok) return;

    let deleted = 0;
    let failed = 0;
    for (const id of ids) {
      const res = await api.entity.delete(entity, id);
      if (res.statusCode === 200) {
        deleted++;
        state.grid.selectedKeys.delete(id);
      } else {
        failed++;
      }
    }
    toast(`Deleted ${deleted} row(s)${failed ? `, ${failed} blocked by FK constraint` : ''}`, failed ? 'warn' : 'ok');
    await Promise.all([fetchTableRows(), refreshTableCatalog(), refreshAllLookups()]);
  }

  // CONTEXT MENU
  function showContextMenu(x, y, rowIdx, colName) {
    const row = state.grid.rows[rowIdx];
    if (!row) return;
    const menu = $('gridContextMenu');
    const isCore = Boolean(TABLE_TO_ENTITY[state.activeTable?.toLowerCase()]);
    const canModify = isCore && !state.meta?.readOnly;

    menu.innerHTML = `
      <button class="dropdown-item" data-ctx="edit">${canModify ? 'Edit Record' : 'Inspect Record'}</button>
      <button class="dropdown-item" data-ctx="copy-cell">Copy Cell Value</button>
      <button class="dropdown-item" data-ctx="copy-json">Copy Row as JSON</button>
      <button class="dropdown-item" data-ctx="copy-sql">Copy Row as SQL INSERT</button>
      ${canModify ? '<div class="dropdown-sep"></div><button class="dropdown-item danger" data-ctx="delete">Delete Record</button>' : ''}
    `;

    menu.style.left = `${Math.min(x, window.innerWidth - 200)}px`;
    menu.style.top = `${Math.min(y, window.innerHeight - 190)}px`;
    menu.classList.remove('hidden');

    menu.onclick = async (e) => {
      const action = e.target.closest('[data-ctx]')?.dataset.ctx;
      menu.classList.add('hidden');
      if (!action) return;

      if (action === 'edit') openInspector('edit', state.activeTable, row);
      else if (action === 'copy-cell') {
        const val = colName ? row[colName] : '';
        await api.io.copyText(val === null || val === undefined ? 'NULL' : String(val));
        toast('Cell value copied', 'ok');
      } else if (action === 'copy-json') {
        await api.io.copyText(JSON.stringify(row, null, 2));
        toast('Row JSON copied', 'ok');
      } else if (action === 'copy-sql') {
        const cols = Object.keys(row).map((c) => `"${c}"`).join(', ');
        const vals = Object.values(row).map((v) => {
          if (v === null || v === undefined) return 'NULL';
          if (typeof v === 'number') return String(v);
          return `'${String(v).replace(/'/g, "''")}'`;
        }).join(', ');
        await api.io.copyText(`INSERT INTO "${state.activeTable}" (${cols}) VALUES (${vals});`);
        toast('SQL INSERT statement copied', 'ok');
      } else if (action === 'delete') deleteSingleRow(state.activeTable, row);
    };
  }

  // =========================================================================
  // SQL CONSOLE (LIVE HIGHLIGHT + RESIZER)
  // =========================================================================
  function syncSqlEditorHighlight() {
    const editor = $('sqlEditor');
    const layer = $('sqlHighlightLayer');
    const gutter = $('sqlGutter');
    const val = editor.value;

    layer.innerHTML = highlightSql(val);

    const lines = Math.max(1, val.split('\n').length);
    let out = '';
    for (let i = 1; i <= lines; i++) out += i + '\n';
    gutter.textContent = out;

    layer.scrollTop = editor.scrollTop;
    layer.scrollLeft = editor.scrollLeft;
    gutter.scrollTop = editor.scrollTop;
  }

  function renderConsoleHistory() {
    const list = $('consoleHistoryList');
    if (!state.console.history.length) {
      list.innerHTML = '<div class="muted" style="padding:12px; font-size:12px;">Executed queries will appear here.</div>';
      return;
    }
    list.innerHTML = state.console.history.map((h, i) => `
      <button class="history-item" data-hist-idx="${i}">
        <div class="history-sql">${escapeHtml(h.sql)}</div>
        <div class="history-meta">
          <span>${h.ok ? `${h.rows} rows` : 'ERROR'}</span>
          <span>${h.durationMs} ms</span>
        </div>
      </button>
    `).join('');
  }

  function renderGenericResultTable(headEl, bodyEl, rows) {
    if (!rows || rows.length === 0) {
      headEl.innerHTML = '';
      bodyEl.innerHTML = '<tr><td style="padding:24px; text-align:center;" class="muted">Query returned 0 rows.</td></tr>';
      return;
    }
    const keys = Object.keys(rows[0]);
    headEl.innerHTML = `<tr><th class="col-rownum">#</th>${keys.map((k) => `<th class="mono">${escapeHtml(k)}</th>`).join('')}</tr>`;
    bodyEl.innerHTML = rows.map((row, idx) => `
      <tr><td class="col-rownum">${idx + 1}</td>${keys.map((k) => `<td>${formatCellHtml(k, row[k])}</td>`).join('')}</tr>
    `).join('');
  }

  async function runConsoleSql() {
    const sqlText = $('sqlEditor').value.trim();
    if (!sqlText) return toast('Enter a SQL statement first', 'warn');

    if (/\b(DROP\s+TABLE|DROP\s+DATABASE|TRUNCATE\s+TABLE)\b/i.test(sqlText) ||
        (/\bDELETE\s+FROM\b/i.test(sqlText) && !/\bWHERE\b/i.test(sqlText))) {
      const confirmed = await confirmDialog({
        title: 'Destructive SQL Detected',
        message: 'This query contains DROP, TRUNCATE, or a DELETE statement without a WHERE clause. Proceed with execution?',
        okLabel: 'Execute SQL',
        danger: true
      });
      if (!confirmed) return;
    }

    const errBox = $('consoleErrorBox');
    errBox.classList.add('hidden');
    $('consoleStatusText').textContent = 'Executing...';

    try {
      const res = await api.db.executeSql(sqlText);
      state.console.lastRows = res.rows || [];
      $('consoleExportCsvBtn').disabled = state.console.lastRows.length === 0;
      $('consoleExportJsonBtn').disabled = state.console.lastRows.length === 0;

      $('consoleStatusText').textContent = `${res.command || 'OK'} · ${res.rowCount} row(s) · ${res.statementsExecuted} statement(s)`;
      $('consoleTimingText').textContent = `${res.durationMs} ms`;
      renderGenericResultTable($('consoleResultHead'), $('consoleResultBody'), state.console.lastRows);

      state.console.history.unshift({ sql: sqlText, ok: true, rows: res.rowCount, durationMs: res.durationMs, at: new Date().toISOString() });
      saveHistory();
      renderConsoleHistory();

      if (/\b(CREATE|DROP|ALTER|INSERT|UPDATE|DELETE|TRUNCATE)\b/i.test(sqlText)) {
        refreshTableCatalog();
        refreshAllLookups();
      }
      refreshQueryLogIfOpen();
    } catch (err) {
      state.console.lastRows = [];
      $('consoleExportCsvBtn').disabled = true;
      $('consoleExportJsonBtn').disabled = true;
      $('consoleStatusText').textContent = 'Query Error';
      $('consoleTimingText').textContent = '';
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
      $('consoleResultHead').innerHTML = '';
      $('consoleResultBody').innerHTML = '';

      state.console.history.unshift({ sql: sqlText, ok: false, rows: 0, durationMs: 0, at: new Date().toISOString() });
      saveHistory();
      renderConsoleHistory();
      refreshQueryLogIfOpen();
    }
  }

  // =========================================================================
  // SAVED REPORTS
  // =========================================================================
  function renderReportsView() {
    const cat = state.reportView.category;
    const filtered = state.reports.filter((r) => cat === 'All' || r.category === cat);

    $('reportCatalogList').innerHTML = filtered.map((r) => `
      <button class="report-item ${r.id === state.reportView.selectedId ? 'active' : ''}" data-report-id="${escapeHtml(r.id)}">
        <div class="report-item-top">
          <span class="report-code">${escapeHtml(r.code)}</span>
          <span class="report-cat">${escapeHtml(r.category)}</span>
        </div>
        <div class="report-title">${escapeHtml(r.title)}</div>
      </button>
    `).join('');

    const current = state.reports.find((r) => r.id === state.reportView.selectedId) || filtered[0];
    if (current) selectReport(current.id, true);
  }

  async function selectReport(reportId, autoRun = true) {
    const report = state.reports.find((r) => r.id === reportId);
    if (!report) return;
    state.reportView.selectedId = reportId;
    updateContextBreadcrumb();

    document.querySelectorAll('.report-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.reportId === reportId);
    });

    $('reportDetailCode').textContent = report.code;
    $('reportDetailCat').textContent = report.category;
    $('reportDetailTitle').textContent = report.title;
    $('reportDetailDesc').textContent = report.description;
    $('reportSqlPreview').innerHTML = highlightSql(report.sql);

    if (autoRun) await executeSelectedReport();
  }

  async function executeSelectedReport() {
    const reportId = state.reportView.selectedId;
    if (!reportId) return;
    $('reportMetaStat').textContent = 'Running...';
    const res = await api.reports.run(reportId);
    if (res.statusCode === 200 && Array.isArray(res.data?.data)) {
      const rows = res.data.data;
      state.reportView.lastRows = rows;
      $('reportExportCsvBtn').disabled = rows.length === 0;
      $('reportMetaStat').textContent = `${rows.length} rows · ${res.durationMs} ms`;
      renderGenericResultTable($('reportResultHead'), $('reportResultBody'), rows);
    } else {
      state.reportView.lastRows = [];
      $('reportExportCsvBtn').disabled = true;
      $('reportMetaStat').textContent = 'Error';
      $('reportResultHead').innerHTML = '';
      $('reportResultBody').innerHTML = `<tr><td class="muted" style="padding:18px;">${escapeHtml(res.data?.details || res.data?.error || 'No rows found')}</td></tr>`;
    }
    refreshQueryLogIfOpen();
  }

  // =========================================================================
  // INTERACTIVE ER SCHEMA DIAGRAM (CROW'S FOOT + PAN + SVG EXPORT)
  // =========================================================================
  function computeDefaultErPositions(nodes) {
    const preset = {
      department: { x: 48, y: 46 },
      instructor: { x: 400, y: 46 },
      student: { x: 770, y: 46 },
      course: { x: 48, y: 360 },
      enrollment: { x: 408, y: 382 },
      payments: { x: 776, y: 416 }
    };
    const positions = {};
    let extraIdx = 0;
    nodes.forEach((n) => {
      const key = n.name.toLowerCase();
      if (preset[key]) positions[n.name] = { ...preset[key] };
      else {
        positions[n.name] = { x: 1120 + (extraIdx % 2) * 320, y: 46 + Math.floor(extraIdx / 2) * 310 };
        extraIdx++;
      }
    });
    return positions;
  }

  async function loadSchemaGraph() {
    try {
      const graph = await api.db.schemaGraph();
      state.er.graph = graph;
      if (!Object.keys(state.er.positions).length) {
        state.er.positions = computeDefaultErPositions(graph.nodes);
      } else {
        const defaults = computeDefaultErPositions(graph.nodes);
        graph.nodes.forEach((n) => {
          if (!state.er.positions[n.name]) state.er.positions[n.name] = defaults[n.name];
        });
      }
      $('erSummaryBadge').textContent = `${graph.nodes.length} tables · ${graph.edges.length} foreign keys`;
      renderErDiagram();
    } catch (err) {
      toast('Could not load schema graph: ' + err.message, 'err');
    }
  }

  function renderErDiagram() {
    const graph = state.er.graph;
    if (!graph) return;
    const nodesLayer = $('erNodesLayer');
    $('erStage').style.transform = `scale(${state.er.zoom})`;
    $('erZoomLabel').textContent = `${Math.round(state.er.zoom * 100)}%`;

    nodesLayer.innerHTML = graph.nodes.map((n) => {
      const pos = state.er.positions[n.name] || { x: 48, y: 46 };
      const domain = TABLE_DOMAIN[n.name.toLowerCase()] || 'academic';
      return `
        <div class="er-node" data-er-table="${escapeHtml(n.name)}" data-domain="${domain}" style="left:${pos.x}px; top:${pos.y}px;">
          <div class="er-node-head" data-er-drag="${escapeHtml(n.name)}">
            <span class="er-node-title">${escapeHtml(n.name)}</span>
            <div style="display:flex; align-items:center; gap:6px;">
              <span class="nav-item-count">${formatInt(n.rowCount)}</span>
              <button class="btn btn-ghost btn-sm" data-jump-table="${escapeHtml(n.name)}" style="height:20px; padding:0 5px; font-size:11px;">Open</button>
            </div>
          </div>
          <div>
            ${n.columns.map((c) => {
              const badge = c.isPrimaryKey
                ? '<span class="key-badge pk">PK</span>'
                : c.foreignKey ? '<span class="key-badge fk">FK</span>' : '';
              return `
                <div class="er-node-col" data-er-col="${escapeHtml(c.name)}">
                  <span class="er-col-name">${badge}<span>${escapeHtml(c.name)}</span></span>
                  <span class="er-col-type">${escapeHtml(c.typeLabel)}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }).join('');

    drawErEdges();
  }

  function getColumnAnchorY(nodeEl, baseY, colName) {
    const colEl = nodeEl.querySelector(`[data-er-col="${CSS.escape(colName)}"]`);
    if (colEl) return baseY + colEl.offsetTop + colEl.offsetHeight / 2;
    return baseY + (nodeEl.offsetHeight || 140) / 2;
  }

  function computeEdgeGeometry(edge, nodeEls) {
    const fromEl = nodeEls.get(edge.fromTable);
    const toEl = nodeEls.get(edge.toTable);
    if (!fromEl || !toEl) return null;

    const p1 = state.er.positions[edge.fromTable];
    const p2 = state.er.positions[edge.toTable];
    const w1 = fromEl.offsetWidth || 272;
    const w2 = toEl.offsetWidth || 272;
    const y1 = getColumnAnchorY(fromEl, p1.y, edge.fromColumn);
    const y2 = getColumnAnchorY(toEl, p2.y, edge.toColumn);
    const c1x = p1.x + w1 / 2;
    const c2x = p2.x + w2 / 2;
    const sameCol = Math.abs(c1x - c2x) < 120;

    let x1, x2, cx1, cx2, dir1, dir2;
    if (sameCol) {
      x1 = p1.x + w1; x2 = p2.x + w2;
      cx1 = x1 + 60; cx2 = x2 + 60;
      dir1 = 1; dir2 = 1;
    } else if (c1x < c2x) {
      x1 = p1.x + w1; x2 = p2.x;
      const dx = Math.max(48, Math.abs(x2 - x1) * 0.42);
      cx1 = x1 + dx; cx2 = x2 - dx;
      dir1 = 1; dir2 = -1;
    } else {
      x1 = p1.x; x2 = p2.x + w2;
      const dx = Math.max(48, Math.abs(x2 - x1) * 0.42);
      cx1 = x1 - dx; cx2 = x2 + dx;
      dir1 = -1; dir2 = 1;
    }

    return { x1, y1, x2, y2, cx1, cx2, dir1, dir2 };
  }

  function drawErEdges(highlightTable = null) {
    const graph = state.er.graph;
    if (!graph) return;
    const svg = $('erSvg');
    const nodeEls = new Map();
    document.querySelectorAll('.er-node').forEach((el) => nodeEls.set(el.dataset.erTable, el));

    svg.innerHTML = graph.edges.map((edge) => {
      const g = computeEdgeGeometry(edge, nodeEls);
      if (!g) return '';
      const isHi = highlightTable && (edge.fromTable === highlightTable || edge.toTable === highlightTable);
      const stroke = isHi ? 'var(--accent)' : 'var(--border-strong)';
      // Crow's-foot prongs on FK side (many) + perpendicular '1' bar on PK side (one)
      const cfX = g.x1 + g.dir1 * 10;
      const oneX = g.x2 + g.dir2 * 8;
      const midX = (g.x1 + g.cx1 + g.cx2 + g.x2) / 4;
      const midY = (g.y1 + g.y2) / 2;

      return `
        <path class="er-edge ${isHi ? 'highlight' : ''}" d="M ${g.x1} ${g.y1} C ${g.cx1} ${g.y1}, ${g.cx2} ${g.y2}, ${g.x2} ${g.y2}" />
        <path d="M ${cfX} ${g.y1} L ${g.x1} ${g.y1 - 5} M ${cfX} ${g.y1} L ${g.x1} ${g.y1 + 5}" stroke="${stroke}" stroke-width="${isHi ? 2 : 1.4}" fill="none" />
        <line x1="${oneX}" y1="${g.y2 - 5}" x2="${oneX}" y2="${g.y2 + 5}" stroke="${stroke}" stroke-width="${isHi ? 2 : 1.5}" />
        ${isHi ? `<text class="er-edge-label" x="${midX}" y="${midY - 6}" text-anchor="middle">${escapeHtml(edge.fromColumn)} → ${escapeHtml(edge.toTable)}</text>` : ''}
      `;
    }).join('');
  }

  function buildStandaloneErSvg() {
    const graph = state.er.graph;
    if (!graph) return '';
    const nodeEls = new Map();
    document.querySelectorAll('.er-node').forEach((el) => nodeEls.set(el.dataset.erTable, el));

    let maxX = 1120;
    let maxY = 740;
    for (const n of graph.nodes) {
      const p = state.er.positions[n.name] || { x: 40, y: 40 };
      const el = nodeEls.get(n.name);
      maxX = Math.max(maxX, p.x + (el?.offsetWidth || 272) + 80);
      maxY = Math.max(maxY, p.y + (el?.offsetHeight || 220) + 80);
    }

    const edgeSvg = graph.edges.map((edge) => {
      const g = computeEdgeGeometry(edge, nodeEls);
      if (!g) return '';
      const cfX = g.x1 + g.dir1 * 10;
      const oneX = g.x2 + g.dir2 * 8;
      return `
        <path d="M ${g.x1} ${g.y1} C ${g.cx1} ${g.y1}, ${g.cx2} ${g.y2}, ${g.x2} ${g.y2}" fill="none" stroke="#9AA4B1" stroke-width="1.5"/>
        <path d="M ${cfX} ${g.y1} L ${g.x1} ${g.y1 - 5} M ${cfX} ${g.y1} L ${g.x1} ${g.y1 + 5}" stroke="#9AA4B1" stroke-width="1.4" fill="none"/>
        <line x1="${oneX}" y1="${g.y2 - 5}" x2="${oneX}" y2="${g.y2 + 5}" stroke="#9AA4B1" stroke-width="1.5"/>
      `;
    }).join('\n');

    const nodesSvg = graph.nodes.map((n) => {
      const p = state.er.positions[n.name] || { x: 40, y: 40 };
      const w = 272;
      const rowH = 24;
      const headH = 34;
      const h = headH + n.columns.length * rowH + 6;
      const domainColor = TABLE_DOMAIN[n.name.toLowerCase()] === 'finance' ? '#A66517'
        : TABLE_DOMAIN[n.name.toLowerCase()] === 'junction' ? '#1F7A7D' : '#184F86';

      const colsSvg = n.columns.map((c, i) => {
        const y = p.y + headH + 17 + i * rowH;
        const badge = c.isPrimaryKey ? 'PK ' : c.foreignKey ? 'FK ' : '';
        const bCol = c.isPrimaryKey ? '#875207' : c.foreignKey ? '#184F86' : '#14171C';
        return `
          <text x="${p.x + 12}" y="${y}" font-family="Consolas, monospace" font-size="11.5" fill="${bCol}" font-weight="${badge ? '700' : '400'}">${escapeHtml(badge + c.name)}</text>
          <text x="${p.x + w - 12}" y="${y}" font-family="Consolas, monospace" font-size="10.5" fill="#7F8895" text-anchor="end">${escapeHtml(c.typeLabel)}</text>
        `;
      }).join('\n');

      return `
        <g>
          <rect x="${p.x}" y="${p.y}" width="${w}" height="${h}" rx="6" fill="#FFFFFF" stroke="#C9CDD3" stroke-width="1"/>
          <rect x="${p.x}" y="${p.y}" width="${w}" height="3" rx="1.5" fill="${domainColor}"/>
          <rect x="${p.x + 1}" y="${p.y + 3}" width="${w - 2}" height="${headH - 3}" fill="#FAFAF9"/>
          <line x1="${p.x}" y1="${p.y + headH}" x2="${p.x + w}" y2="${p.y + headH}" stroke="#E2E4E7" stroke-width="1"/>
          <text x="${p.x + 12}" y="${p.y + 22}" font-family="Consolas, monospace" font-size="12.5" font-weight="700" fill="#14171C">${escapeHtml(n.name)}</text>
          <text x="${p.x + w - 12}" y="${p.y + 22}" font-family="Consolas, monospace" font-size="11" fill="#7F8895" text-anchor="end">${n.rowCount} rows</text>
          ${colsSvg}
        </g>
      `;
    }).join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${maxX}" height="${maxY}" viewBox="0 0 ${maxX} ${maxY}">\n<rect width="100%" height="100%" fill="#F5F5F3"/>\n${edgeSvg}\n${nodesSvg}\n</svg>`;
  }

  // =========================================================================
  // REST API GATEWAY
  // =========================================================================
  async function loadApiStatus() {
    state.api.status = await api.api.status();
    renderApiView();
  }

  function renderApiView() {
    const st = state.api.status;
    if (!st) return;

    const badge = $('apiStatusBadge');
    badge.innerHTML = st.running ? `<span class="badge-dot"></span>Running on :${st.port}` : 'Stopped';
    badge.className = st.running ? 'badge badge-ok' : 'badge';

    $('sidebarApiBadge').textContent = st.running ? 'ON' : 'OFF';
    $('statusApiDot').className = 'status-dot ' + (st.running ? 'ok' : '');
    $('statusApiLabel').textContent = st.running ? `API :${st.port}` : 'API: Off';

    $('apiToggleBtn').textContent = st.running ? 'Stop API Server' : 'Start API Server';
    $('apiToggleBtn').className = st.running ? 'btn btn-danger' : 'btn btn-primary';
    $('apiPortInput').value = st.port;
    $('apiPortInput').disabled = st.running;
    $('apiRequireAuthChk').checked = st.requireAuth;
    $('apiRequireAuthChk').disabled = st.running;
    $('apiBaseUrlInput').value = st.baseUrl;
    $('apiKeyInput').value = st.apiKey;

    renderApiSnippets();

    const tbody = $('apiRequestLogBody');
    const reqs = st.recentRequests || [];
    if (!reqs.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="muted" style="text-align:center; padding:18px;">No HTTP requests logged yet.</td></tr>';
    } else {
      tbody.innerHTML = reqs.map((r) => {
        const cls = r.statusCode < 300 ? 'badge-ok' : r.statusCode < 500 ? 'badge-warn' : 'badge-danger';
        return `
          <tr>
            <td class="mono muted">${escapeHtml(r.timestamp.slice(11, 19))}</td>
            <td class="mono" style="font-weight:600;">${escapeHtml(r.method)}</td>
            <td class="mono">${escapeHtml(r.path)}</td>
            <td><span class="badge ${cls} mono">${r.statusCode}</span></td>
            <td class="cell-num">${r.durationMs} ms</td>
          </tr>
        `;
      }).join('');
    }
  }

  function renderApiSnippets() {
    const st = state.api.status;
    if (!st) return;
    const lang = state.api.snippetLang;
    const url = `${st.baseUrl}/students`;
    const key = st.apiKey;

    let code = '';
    if (lang === 'curl') {
      code = `# Fetch all students\ncurl -s "${url}" \\\n  -H "X-API-Key: ${key}"\n\n# Execute analytical report RPT-03\ncurl -s "${st.baseUrl}/reports/q3" \\\n  -H "X-API-Key: ${key}"`;
    } else if (lang === 'js') {
      code = `const res = await fetch("${url}", {\n  headers: {\n    "X-API-Key": "${key}",\n    "Content-Type": "application/json"\n  }\n});\nconst { data } = await res.json();\nconsole.log(data);`;
    } else {
      code = `import requests\n\nresp = requests.get(\n    "${url}",\n    headers={"X-API-Key": "${key}"}\n)\nstudents = resp.json()["data"]\nprint(f"Loaded {len(students)} students")`;
    }
    $('apiSnippetPre').innerHTML = highlightCodeSnippet(code, lang);
  }

  // =========================================================================
  // CONNECTION MANAGER MODAL
  // =========================================================================
  async function openConnectionModal() {
    state.connections = await api.connections.list();
    $('connectionModal').classList.remove('hidden');
    const initialId = state.connections.activeId || state.connections.profiles[0]?.id;
    renderConnProfilesList(initialId);
    loadProfileIntoForm(initialId);
  }

  function renderConnProfilesList(selectedId) {
    $('connProfilesList').innerHTML = state.connections.profiles.map((p) => {
      const isSelected = p.id === selectedId;
      const isActive = p.id === state.connections.activeId;
      return `
        <button type="button" class="conn-list-item ${isSelected ? 'active' : ''}" data-profile-id="${escapeHtml(p.id)}">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
            <span style="font-weight:600; font-size:12.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(p.name)}</span>
            ${isActive ? '<span class="badge badge-ok" style="font-size:10px;">Active</span>' : ''}
          </div>
          <div class="mono muted" style="font-size:10.5px; margin-top:3px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
            ${escapeHtml(p.displayTarget)}
          </div>
        </button>
      `;
    }).join('');
  }

  function updateConnDriverVisibility() {
    const drv = $('connFieldDriver').value;
    $('connRemoteFields').classList.toggle('hidden', drv === 'pglite');
    $('connHostFields').classList.toggle('hidden', drv !== 'postgres');
    $('connLocalNote').classList.toggle('hidden', drv !== 'pglite');
    $('connFieldSsl').disabled = drv === 'pglite';
  }

  function loadProfileIntoForm(id) {
    state.connModal.editingId = id || null;
    $('connTestBanner').classList.add('hidden');
    const p = state.connections.profiles.find((x) => x.id === id);

    if (!p) {
      $('connFieldId').value = '';
      $('connFieldName').value = '';
      $('connFieldEnv').value = 'development';
      $('connFieldDriver').value = 'postgres';
      $('connFieldSsl').value = 'prefer';
      $('connFieldUri').value = '';
      $('connFieldHost').value = 'localhost';
      $('connFieldPort').value = 5432;
      $('connFieldDatabase').value = 'university_db';
      $('connFieldUser').value = 'postgres';
      $('connFieldPassword').value = '';
      $('connPassHint').textContent = '';
      $('connFieldReadOnly').checked = false;
      $('connDeleteProfileBtn').classList.add('hidden');
    } else {
      $('connFieldId').value = p.id;
      $('connFieldName').value = p.name;
      $('connFieldEnv').value = p.environment || 'development';
      $('connFieldDriver').value = p.driver || 'postgres';
      $('connFieldSsl').value = p.sslMode || 'prefer';
      $('connFieldUri').value = '';
      $('connFieldUri').placeholder = p.hasConnectionString ? '(Saved securely — enter new URI to replace)' : 'postgres://...';
      $('connFieldHost').value = p.host || '';
      $('connFieldPort').value = p.port || 5432;
      $('connFieldDatabase').value = p.database || '';
      $('connFieldUser').value = p.user || '';
      $('connFieldPassword').value = '';
      $('connPassHint').textContent = p.hasPassword ? '(Stored securely)' : '';
      $('connFieldReadOnly').checked = Boolean(p.readOnly);
      $('connDeleteProfileBtn').classList.toggle('hidden', Boolean(p.isBuiltin));
    }

    updateConnDriverVisibility();
    renderConnProfilesList(id);
  }

  function readConnForm() {
    return {
      id: $('connFieldId').value || undefined,
      name: $('connFieldName').value.trim(),
      environment: $('connFieldEnv').value,
      driver: $('connFieldDriver').value,
      sslMode: $('connFieldSsl').value,
      connectionString: $('connFieldUri').value.trim(),
      host: $('connFieldHost').value.trim(),
      port: Number($('connFieldPort').value) || 5432,
      database: $('connFieldDatabase').value.trim(),
      user: $('connFieldUser').value.trim(),
      password: $('connFieldPassword').value,
      readOnly: $('connFieldReadOnly').checked
    };
  }

  // CSV IMPORT MODAL
  function openImportModal(tableName) {
    state.importState = { tableName, picked: null };
    $('importModalTitle').textContent = `Import CSV into public.${tableName}`;
    $('importFileInfo').textContent = 'Choose a UTF-8 CSV file whose header row matches table column names.';
    $('importPreviewWrap').classList.add('hidden');
    $('importResultBox').classList.add('hidden');
    $('importExecuteBtn').disabled = true;
    $('importModal').classList.remove('hidden');
  }

  // SQL AUDIT LOG DRAWER
  async function refreshQueryLog() {
    const entries = await api.db.queryLog();
    $('logEntryCount').textContent = `${entries.length} entries`;
    const body = $('queryLogBody');
    if (!entries.length) {
      body.innerHTML = '<tr><td colspan="6" class="muted" style="text-align:center; padding:16px;">No SQL statements logged yet.</td></tr>';
      return;
    }
    body.innerHTML = entries.map((e) => `
      <tr data-log-sql="${escapeHtml(e.sql)}" style="cursor:pointer;" title="Click to open in SQL Console">
        <td class="mono muted">${escapeHtml(e.timestamp.slice(11, 19))}</td>
        <td class="mono">${escapeHtml(e.source || 'query')}</td>
        <td class="mono">${highlightSql(e.sql)}</td>
        <td class="cell-num">${e.rowCount}</td>
        <td class="cell-num">${e.durationMs} ms</td>
        <td><span class="badge ${e.status === 'ok' ? 'badge-ok' : 'badge-danger'} mono">${e.status === 'ok' ? 'OK' : 'ERR'}</span></td>
      </tr>
    `).join('');
  }

  function refreshQueryLogIfOpen() {
    if (state.logOpen) refreshQueryLog();
  }

  function toggleQueryLog(force = null) {
    state.logOpen = force !== null ? force : !state.logOpen;
    $('queryLogDrawer').classList.toggle('hidden', !state.logOpen);
    $('logSplitResizer').classList.toggle('hidden', !state.logOpen);
    $('statusLogToggleBtn').classList.toggle('active', state.logOpen);
    if (state.logOpen) refreshQueryLog();
  }

  // QUICK SWITCHER PALETTE
  function buildPaletteItems(query) {
    const q = query.trim().toLowerCase();
    const items = [
      ...state.tables.map((t) => ({
        label: `public.${t.name}`,
        tag: `Table · ${t.rowCount} rows`,
        action: () => switchView('table', t.name)
      })),
      { label: 'Overview Dashboard', tag: 'Workspace', action: () => switchView('overview') },
      { label: 'SQL Console', tag: 'Workspace', action: () => switchView('console') },
      { label: 'Saved Analytical Reports', tag: 'Workspace', action: () => switchView('reports') },
      { label: 'Interactive ER Schema', tag: 'Workspace', action: () => switchView('schema') },
      { label: 'REST API Gateway', tag: 'Integration', action: () => switchView('api') },
      { label: 'Manage Database Connections', tag: 'Settings', action: () => openConnectionModal() },
      { label: 'Toggle Light / Dark Theme', tag: 'View', action: () => toggleTheme() },
      { label: 'Toggle Explorer Sidebar', tag: 'View', action: () => document.body.classList.toggle('sidebar-collapsed') },
      { label: 'Toggle SQL Activity Log', tag: 'Debug', action: () => toggleQueryLog() },
      ...state.reports.map((r) => ({
        label: `${r.code}: ${r.title}`,
        tag: `Report · ${r.category}`,
        action: () => {
          state.reportView.selectedId = r.id;
          state.reportView.category = 'All';
          switchView('reports');
        }
      }))
    ];
    return q ? items.filter((it) => it.label.toLowerCase().includes(q) || it.tag.toLowerCase().includes(q)) : items.slice(0, 14);
  }

  function openQuickPalette() {
    $('quickPalette').classList.remove('hidden');
    const inp = $('paletteInput');
    inp.value = '';
    state.paletteIndex = 0;
    renderPaletteList('');
    inp.focus();
  }

  function closeQuickPalette() {
    $('quickPalette').classList.add('hidden');
  }

  function renderPaletteList(q) {
    state.paletteItems = buildPaletteItems(q);
    state.paletteIndex = Math.min(state.paletteIndex, Math.max(0, state.paletteItems.length - 1));
    const list = $('paletteList');
    if (!state.paletteItems.length) {
      list.innerHTML = '<div class="muted" style="padding:14px; text-align:center;">No matching tables or commands</div>';
      return;
    }
    list.innerHTML = state.paletteItems.map((it, idx) => `
      <button class="palette-item ${idx === state.paletteIndex ? 'active' : ''}" data-pal-idx="${idx}">
        <span style="font-weight:500;">${escapeHtml(it.label)}</span>
        <span class="mono muted" style="font-size:11px;">${escapeHtml(it.tag)}</span>
      </button>
    `).join('');
  }

  // SCHEMA MAINTENANCE
  async function handleInitSchema() {
    if (state.meta?.readOnly) return toast('Connection is Read-Only.', 'warn');
    const ok = await confirmDialog({
      title: 'Initialize University Schema (001_init.sql)',
      message: 'This will drop and recreate the 6 core tables (Department, Instructor, Student, Course, Enrollment, Payments) and seed sample data on the active connection.',
      okLabel: 'Initialize & Seed',
      danger: true
    });
    if (!ok) return;

    try {
      await api.db.initSchema(true);
      toast('University schema initialized and seeded', 'ok');
      await Promise.all([refreshTableCatalog(), refreshAllLookups()]);
      if (state.activeView === 'overview') await loadOverview();
      else if (state.activeView === 'table' && state.activeTable) await loadTableView(state.activeTable, true);
      else if (state.activeView === 'schema') await loadSchemaGraph();
    } catch (err) {
      toast('Schema initialization failed: ' + err.message, 'err');
    }
  }

  async function handleSeedOnly() {
    if (state.meta?.readOnly) return toast('Connection is Read-Only.', 'warn');
    try {
      await api.db.seedData();
      toast('Sample university dataset seeded', 'ok');
      await Promise.all([refreshTableCatalog(), refreshAllLookups()]);
      if (state.activeView === 'overview') await loadOverview();
      else if (state.activeView === 'table' && state.activeTable) await loadTableView(state.activeTable, false);
    } catch (err) {
      toast('Seed failed: ' + err.message, 'err');
    }
  }

  // =========================================================================
  // RESIZABLE SPLIT HANDLES
  // =========================================================================
  function bindSplitResizer(handleEl, targetEl, { invert = false, minH = 110, maxH = 520 }) {
    if (!handleEl || !targetEl) return;
    handleEl.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const startY = e.clientY;
      const startH = targetEl.getBoundingClientRect().height;
      handleEl.classList.add('dragging');
      document.body.style.cursor = 'row-resize';

      const onMove = (ev) => {
        const delta = invert ? (startY - ev.clientY) : (ev.clientY - startY);
        const nextH = Math.max(minH, Math.min(maxH, Math.round(startH + delta)));
        targetEl.style.height = `${nextH}px`;
      };

      const onUp = () => {
        handleEl.classList.remove('dragging');
        document.body.style.cursor = '';
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }

  // =========================================================================
  // EVENTS
  // =========================================================================
  function bindEvents() {
    $('toggleSidebarBtn').addEventListener('click', () => document.body.classList.toggle('sidebar-collapsed'));
    $('activeConnBtn').addEventListener('click', openConnectionModal);
    $('topConnectionsBtn').addEventListener('click', openConnectionModal);
    $('quickSwitchTrigger').addEventListener('click', openQuickPalette);
    $('topConsoleBtn').addEventListener('click', () => switchView('console'));
    $('themeToggleBtn').addEventListener('click', toggleTheme);
    $('topRefreshBtn').addEventListener('click', async () => {
      await Promise.all([refreshTableCatalog(), refreshAllLookups()]);
      if (state.activeView === 'overview') await loadOverview();
      else if (state.activeView === 'table' && state.activeTable) await loadTableView(state.activeTable, false);
      else if (state.activeView === 'schema') await loadSchemaGraph();
      else if (state.activeView === 'api') await loadApiStatus();
      else if (state.activeView === 'reports') await executeSelectedReport();
      toast('Workspace refreshed', 'ok');
    });

    // Workspace tabs bar
    $('workspaceTabsBar').addEventListener('click', (e) => {
      const closeEl = e.target.closest('[data-tab-close]');
      if (closeEl) {
        e.stopPropagation();
        closeTab(closeEl.dataset.tabClose);
        return;
      }
      const tabEl = e.target.closest('[data-tab-key]');
      if (!tabEl) return;
      const found = state.openTabs.find((t) => t.key === tabEl.dataset.tabKey);
      if (found) switchView(found.view, found.table);
    });
    $('workspaceTabsBar').addEventListener('auxclick', (e) => {
      if (e.button !== 1) return;
      const tabEl = e.target.closest('[data-tab-key]');
      if (tabEl) closeTab(tabEl.dataset.tabKey);
    });

    // Sidebar navigation & table filter
    document.querySelectorAll('.sidebar .nav-item[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    $('sidebarTableFilter').addEventListener('input', (e) => {
      state.sidebarFilter = e.target.value;
      renderTableNav();
    });
    $('tableNavList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-table]');
      if (btn) switchView('table', btn.dataset.table);
    });
    $('refreshTablesBtn').addEventListener('click', refreshTableCatalog);
    $('sidebarSchemaBtn').addEventListener('click', handleInitSchema);
    $('sidebarSeedBtn').addEventListener('click', handleSeedOnly);

    // Overview buttons
    $('overviewNewSqlBtn').addEventListener('click', () => switchView('console'));
    $('overviewSchemaBtn').addEventListener('click', () => switchView('schema'));
    $('maintInitSchemaBtn').addEventListener('click', handleInitSchema);
    $('maintSeedBtn').addEventListener('click', handleSeedOnly);
    $('maintConnBtn').addEventListener('click', openConnectionModal);

    // Delegated table jumps & FK links
    document.addEventListener('click', (e) => {
      const jump = e.target.closest('[data-jump-table]');
      if (jump) {
        e.preventDefault();
        switchView('table', jump.dataset.jumpTable);
        return;
      }
      const fkLink = e.target.closest('[data-fk-table]');
      if (fkLink) {
        e.preventDefault();
        const tbl = fkLink.dataset.fkTable;
        const val = fkLink.dataset.fkVal;
        state.tableTab = 'data';
        switchView('table', tbl);
        state.grid.search = val;
        $('tableSearchInput').value = val;
        fetchTableRows();
      }
    });

    // Table Explorer tabs & controls
    $('tabDataBtn').addEventListener('click', () => { setTableTab('data'); fetchTableRows(); });
    $('tabStructureBtn').addEventListener('click', () => { setTableTab('structure'); loadTableStructure(state.activeTable); });
    $('densityComfortBtn').addEventListener('click', () => applyDensity('normal'));
    $('densityCompactBtn').addEventListener('click', () => applyDensity('compact'));

    let searchDebounce = null;
    $('tableSearchInput').addEventListener('input', (e) => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        state.grid.search = e.target.value;
        state.grid.offset = 0;
        fetchTableRows();
      }, 180);
    });

    $('tablePageSize').addEventListener('change', (e) => {
      state.grid.limit = Number(e.target.value) || 50;
      state.grid.offset = 0;
      fetchTableRows();
    });

    $('prevPageBtn').addEventListener('click', () => {
      state.grid.offset = Math.max(0, state.grid.offset - state.grid.limit);
      fetchTableRows();
    });
    $('nextPageBtn').addEventListener('click', () => {
      if (state.grid.offset + state.grid.limit < state.grid.total) {
        state.grid.offset += state.grid.limit;
        fetchTableRows();
      }
    });

    $('insertRowBtn').addEventListener('click', () => {
      if (state.activeTable) openInspector('create', state.activeTable, null);
    });

    $('exportDropdownBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      $('exportDropdownMenu').classList.toggle('hidden');
    });
    $('exportDropdownMenu').addEventListener('click', async (e) => {
      const fmt = e.target.closest('[data-export-fmt]')?.dataset.exportFmt;
      $('exportDropdownMenu').classList.add('hidden');
      if (!fmt || !state.activeTable) return;
      const res = await api.io.export(state.activeTable, state.grid.rows, fmt);
      if (!res.canceled) toast(`Exported ${res.rowCount} rows to ${res.filePath}`, 'ok');
    });

    $('mainDataHead').addEventListener('click', (e) => {
      if (e.target.id === 'selectAllRowsChk') {
        const checked = e.target.checked;
        state.grid.rows.forEach((r) => {
          const pk = String(getRowPkValue(r));
          if (checked) state.grid.selectedKeys.add(pk);
          else state.grid.selectedKeys.delete(pk);
        });
        renderMainDataGrid();
        return;
      }
      const th = e.target.closest('th[data-sort-col]');
      if (!th) return;
      const col = th.dataset.sortCol;
      if (state.grid.sortBy === col) state.grid.sortDir = state.grid.sortDir === 'ASC' ? 'DESC' : 'ASC';
      else { state.grid.sortBy = col; state.grid.sortDir = 'ASC'; }
      fetchTableRows();
    });

    $('mainDataBody').addEventListener('click', (e) => {
      const chk = e.target.closest('.row-select-chk');
      if (chk) {
        const pk = chk.dataset.pk;
        if (chk.checked) state.grid.selectedKeys.add(pk);
        else state.grid.selectedKeys.delete(pk);
        renderMainDataGrid();
        return;
      }
      const actBtn = e.target.closest('[data-row-action]');
      if (actBtn) {
        const row = state.grid.rows[Number(actBtn.dataset.rowIdx)];
        if (!row) return;
        if (actBtn.dataset.rowAction === 'delete') deleteSingleRow(state.activeTable, row);
        else openInspector('edit', state.activeTable, row);
        return;
      }
      // Spreadsheet-like cell focus
      const td = e.target.closest('td[data-col]');
      const tr = e.target.closest('tr[data-row-idx]');
      if (td && tr && !e.target.closest('a, button, input')) {
        const rowIdx = Number(tr.dataset.rowIdx);
        const colName = td.dataset.col;
        const row = state.grid.rows[rowIdx];
        if (row) {
          state.grid.focusedCell = { rowIdx, colName, value: row[colName] };
          $('mainDataBody').querySelectorAll('td.cell-focused').forEach((c) => c.classList.remove('cell-focused'));
          td.classList.add('cell-focused');
          updateFocusedCellHint();
        }
      }
    });

    $('mainDataBody').addEventListener('dblclick', (e) => {
      const tr = e.target.closest('tr[data-row-idx]');
      if (!tr || e.target.closest('input, button, a')) return;
      const row = state.grid.rows[Number(tr.dataset.rowIdx)];
      if (row) openInspector('edit', state.activeTable, row);
    });

    $('mainDataBody').addEventListener('contextmenu', (e) => {
      const tr = e.target.closest('tr[data-row-idx]');
      if (!tr) return;
      e.preventDefault();
      const td = e.target.closest('td[data-col]');
      showContextMenu(e.clientX, e.clientY, Number(tr.dataset.rowIdx), td?.dataset.col || null);
    });

    $('batchClearBtn').addEventListener('click', () => { state.grid.selectedKeys.clear(); renderMainDataGrid(); });
    $('batchDeleteBtn').addEventListener('click', deleteBatchSelected);
    $('batchExportBtn').addEventListener('click', async () => {
      const selectedRows = state.grid.rows.filter((r) => state.grid.selectedKeys.has(String(getRowPkValue(r))));
      const res = await api.io.export(`${state.activeTable}_selected`, selectedRows, 'csv');
      if (!res.canceled) toast(`Exported ${res.rowCount} selected rows`, 'ok');
    });

    $('copyDdlBtn').addEventListener('click', async () => {
      await api.io.copyText(state.structureCache?.ddl || $('structureDdlPre').textContent);
      toast('DDL copied to clipboard', 'ok');
    });
    $('openDdlConsoleBtn').addEventListener('click', () => {
      $('sqlEditor').value = state.structureCache?.ddl || $('structureDdlPre').textContent;
      switchView('console');
    });

    // Inspector Drawer
    $('inspectorCloseBtn').addEventListener('click', closeInspector);
    $('inspectorCancelBtn').addEventListener('click', closeInspector);
    $('inspectorForm').addEventListener('submit', handleInspectorSubmit);
    $('inspectorDeleteBtn').addEventListener('click', () => {
      if (state.inspector.row) deleteSingleRow(state.inspector.tableName, state.inspector.row);
    });

    // SQL Console editor + resizers
    const editor = $('sqlEditor');
    editor.addEventListener('input', syncSqlEditorHighlight);
    editor.addEventListener('scroll', () => {
      $('sqlHighlightLayer').scrollTop = editor.scrollTop;
      $('sqlHighlightLayer').scrollLeft = editor.scrollLeft;
      $('sqlGutter').scrollTop = editor.scrollTop;
    });
    editor.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runConsoleSql();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const start = editor.selectionStart;
        const end = editor.selectionEnd;
        editor.value = editor.value.slice(0, start) + '  ' + editor.value.slice(end);
        editor.selectionStart = editor.selectionEnd = start + 2;
        syncSqlEditorHighlight();
      }
    });

    bindSplitResizer($('consoleSplitResizer'), $('sqlEditorWrap'), { invert: false, minH: 110, maxH: 560 });
    bindSplitResizer($('logSplitResizer'), $('queryLogDrawer'), { invert: true, minH: 110, maxH: 420 });

    $('sqlSnippetSelect').addEventListener('change', (e) => {
      const key = e.target.value;
      if (key && SQL_TEMPLATES[key]) {
        editor.value = SQL_TEMPLATES[key];
        syncSqlEditorHighlight();
        editor.focus();
      }
      e.target.value = '';
    });
    $('consoleRunBtn').addEventListener('click', runConsoleSql);
    $('consoleClearBtn').addEventListener('click', () => { editor.value = ''; syncSqlEditorHighlight(); editor.focus(); });
    $('consoleExportCsvBtn').addEventListener('click', async () => {
      const res = await api.io.export('query_result', state.console.lastRows, 'csv');
      if (!res.canceled) toast(`Exported ${res.rowCount} rows`, 'ok');
    });
    $('consoleExportJsonBtn').addEventListener('click', async () => {
      const res = await api.io.export('query_result', state.console.lastRows, 'json');
      if (!res.canceled) toast(`Exported ${res.rowCount} rows`, 'ok');
    });
    $('consoleHistoryList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hist-idx]');
      if (!btn) return;
      const item = state.console.history[Number(btn.dataset.histIdx)];
      if (item) { editor.value = item.sql; syncSqlEditorHighlight(); }
    });
    $('clearHistoryBtn').addEventListener('click', () => { state.console.history = []; saveHistory(); renderConsoleHistory(); });

    // Saved Reports
    $('reportCategoryTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      state.reportView.category = btn.dataset.cat;
      $('reportCategoryTabs').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
      renderReportsView();
    });
    $('reportCatalogList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-report-id]');
      if (btn) selectReport(btn.dataset.reportId, true);
    });
    $('reportRunBtn').addEventListener('click', executeSelectedReport);
    $('reportOpenConsoleBtn').addEventListener('click', () => {
      const r = state.reports.find((x) => x.id === state.reportView.selectedId);
      if (r) { $('sqlEditor').value = `-- ${r.code}: ${r.title}\n${r.sql}`; switchView('console'); }
    });
    $('reportExportCsvBtn').addEventListener('click', async () => {
      const r = state.reports.find((x) => x.id === state.reportView.selectedId);
      const res = await api.io.export(r ? r.code.toLowerCase() : 'report', state.reportView.lastRows, 'csv');
      if (!res.canceled) toast(`Exported ${res.rowCount} rows`, 'ok');
    });

    // ER Diagram controls, node drag, canvas pan & SVG export
    $('erZoomInBtn').addEventListener('click', () => {
      state.er.zoom = Math.min(1.4, +(state.er.zoom + 0.1).toFixed(2));
      $('erStage').style.transform = `scale(${state.er.zoom})`;
      $('erZoomLabel').textContent = `${Math.round(state.er.zoom * 100)}%`;
    });
    $('erZoomOutBtn').addEventListener('click', () => {
      state.er.zoom = Math.max(0.6, +(state.er.zoom - 0.1).toFixed(2));
      $('erStage').style.transform = `scale(${state.er.zoom})`;
      $('erZoomLabel').textContent = `${Math.round(state.er.zoom * 100)}%`;
    });
    $('erResetLayoutBtn').addEventListener('click', () => {
      if (!state.er.graph) return;
      state.er.zoom = 1;
      state.er.positions = computeDefaultErPositions(state.er.graph.nodes);
      renderErDiagram();
    });
    $('erExportSvgBtn').addEventListener('click', async () => {
      const svgContent = buildStandaloneErSvg();
      if (!svgContent) return;
      const res = await api.io.saveFile({
        defaultName: `university_er_schema_${new Date().toISOString().slice(0, 10)}.svg`,
        content: svgContent,
        ext: 'svg',
        filterName: 'SVG Vector Diagram'
      });
      if (!res.canceled) toast(`Saved ER diagram to ${res.filePath}`, 'ok');
    });

    $('erNodesLayer').addEventListener('mousedown', (e) => {
      const head = e.target.closest('[data-er-drag]');
      if (!head || e.target.closest('button')) return;
      e.stopPropagation();
      const tbl = head.dataset.erDrag;
      const pos = state.er.positions[tbl];
      state.er.dragging = { table: tbl, startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y };
    });

    $('erCanvasWrap').addEventListener('mousedown', (e) => {
      if (e.target.closest('.er-node')) return;
      const wrap = $('erCanvasWrap');
      wrap.classList.add('panning');
      state.er.panning = { startX: e.clientX, startY: e.clientY, sl: wrap.scrollLeft, st: wrap.scrollTop };
    });

    $('erNodesLayer').addEventListener('mouseover', (e) => {
      const node = e.target.closest('.er-node');
      if (!node || state.er.dragging) return;
      const tbl = node.dataset.erTable;
      document.querySelectorAll('.er-node').forEach((n) => n.classList.toggle('highlight', n.dataset.erTable === tbl));
      drawErEdges(tbl);
    });
    $('erNodesLayer').addEventListener('mouseleave', () => {
      if (state.er.dragging) return;
      document.querySelectorAll('.er-node').forEach((n) => n.classList.remove('highlight'));
      drawErEdges(null);
    });

    window.addEventListener('mousemove', (e) => {
      const d = state.er.dragging;
      if (d) {
        const nx = Math.max(12, Math.round(d.origX + (e.clientX - d.startX) / state.er.zoom));
        const ny = Math.max(12, Math.round(d.origY + (e.clientY - d.startY) / state.er.zoom));
        state.er.positions[d.table] = { x: nx, y: ny };
        const nodeEl = document.querySelector(`.er-node[data-er-table="${CSS.escape(d.table)}"]`);
        if (nodeEl) { nodeEl.style.left = `${nx}px`; nodeEl.style.top = `${ny}px`; }
        drawErEdges(d.table);
      }
      const p = state.er.panning;
      if (p) {
        const wrap = $('erCanvasWrap');
        wrap.scrollLeft = p.sl - (e.clientX - p.startX);
        wrap.scrollTop = p.st - (e.clientY - p.startY);
      }
    });
    window.addEventListener('mouseup', () => {
      state.er.dragging = null;
      if (state.er.panning) {
        state.er.panning = null;
        $('erCanvasWrap')?.classList.remove('panning');
      }
    });

    // REST API Gateway
    $('apiToggleBtn').addEventListener('click', async () => {
      try {
        if (state.api.status?.running) {
          state.api.status = await api.api.stop();
          toast('REST API gateway stopped', 'info');
        } else {
          state.api.status = await api.api.start({
            port: Number($('apiPortInput').value) || 3430,
            requireAuth: $('apiRequireAuthChk').checked
          });
          toast(`REST API listening on ${state.api.status.baseUrl}`, 'ok');
        }
        renderApiView();
      } catch (err) {
        toast('REST API error: ' + err.message, 'err');
      }
    });
    $('apiCopyUrlBtn').addEventListener('click', async () => { await api.io.copyText($('apiBaseUrlInput').value); toast('Base URL copied', 'ok'); });
    $('apiCopyKeyBtn').addEventListener('click', async () => { await api.io.copyText($('apiKeyInput').value); toast('API key copied', 'ok'); });
    $('apiCopyOpenApiBtn').addEventListener('click', async () => { await api.io.copyText(`${state.api.status?.baseUrl || 'http://127.0.0.1:3430/api/v1'}/openapi.json`); toast('OpenAPI 3.0 URL copied', 'ok'); });
    $('apiRegenKeyBtn').addEventListener('click', async () => { const res = await api.api.regenKey(); state.api.status = res.status; renderApiView(); toast('API key rotated', 'ok'); });
    $('apiRefreshLogBtn').addEventListener('click', loadApiStatus);
    document.querySelectorAll('[data-snippet-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.api.snippetLang = btn.dataset.snippetLang;
        document.querySelectorAll('[data-snippet-lang]').forEach((b) => b.classList.toggle('active', b === btn));
        renderApiSnippets();
      });
    });

    // Connection Manager Modal
    $('connModalCloseBtn').addEventListener('click', () => $('connectionModal').classList.add('hidden'));
    $('connNewProfileBtn').addEventListener('click', () => loadProfileIntoForm(null));
    $('connFieldDriver').addEventListener('change', updateConnDriverVisibility);
    $('connProfilesList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-profile-id]');
      if (btn) loadProfileIntoForm(btn.dataset.profileId);
    });
    $('connTestBtn').addEventListener('click', async () => {
      const banner = $('connTestBanner');
      banner.className = 'conn-test-result';
      banner.style.background = 'var(--bg-subtle)';
      banner.style.border = '1px solid var(--border)';
      banner.style.color = 'var(--text-secondary)';
      banner.textContent = 'Testing connection...';
      banner.classList.remove('hidden');

      const res = await api.connections.test(readConnForm());
      if (res.ok) {
        banner.style.background = 'var(--ok-bg)';
        banner.style.border = '1px solid var(--ok-border)';
        banner.style.color = 'var(--ok)';
        banner.textContent = `Connected (${res.latencyMs} ms) · ${res.version} · db=${res.database}`;
      } else {
        banner.style.background = 'var(--danger-bg)';
        banner.style.border = '1px solid var(--danger-border)';
        banner.style.color = 'var(--danger)';
        banner.textContent = `Connection failed: ${res.error}`;
      }
    });
    $('connSaveOnlyBtn').addEventListener('click', async () => {
      const data = readConnForm();
      if (!data.name) return toast('Profile name is required', 'warn');
      const res = await api.connections.save(data);
      state.connections = res.connections;
      loadProfileIntoForm(res.saved.id);
      toast(`Saved profile "${res.saved.name}"`, 'ok');
    });
    $('connProfileForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = readConnForm();
      if (!data.name) return toast('Profile name is required', 'warn');
      try {
        const savedRes = await api.connections.save(data);
        const actRes = await api.connections.activate(savedRes.saved.id);
        state.connections = actRes.connections;
        state.meta = actRes.meta;
        renderConnectionChrome();
        $('connectionModal').classList.add('hidden');
        toast(`Connected to ${actRes.meta.profileName}`, 'ok');
        await Promise.all([refreshTableCatalog(), refreshAllLookups()]);
        switchView('overview');
      } catch (err) {
        const banner = $('connTestBanner');
        banner.style.background = 'var(--danger-bg)';
        banner.style.border = '1px solid var(--danger-border)';
        banner.style.color = 'var(--danger)';
        banner.textContent = `Could not activate connection: ${err.message}`;
        banner.classList.remove('hidden');
      }
    });
    $('connDeleteProfileBtn').addEventListener('click', async () => {
      const id = $('connFieldId').value;
      if (!id) return;
      const ok = await confirmDialog({
        title: 'Delete Connection Profile',
        message: 'Remove this saved connection profile from University DBMS Studio?',
        okLabel: 'Delete Profile',
        danger: true
      });
      if (!ok) return;
      const res = await api.connections.delete(id);
      state.connections = res.connections;
      state.meta = res.meta;
      renderConnectionChrome();
      loadProfileIntoForm(state.connections.activeId);
      await Promise.all([refreshTableCatalog(), refreshAllLookups()]);
      toast('Connection profile removed', 'ok');
    });

    // CSV Import Modal
    $('importCsvBtn').addEventListener('click', () => { if (state.activeTable) openImportModal(state.activeTable); });
    $('importModalCloseBtn').addEventListener('click', () => $('importModal').classList.add('hidden'));
    $('importCancelBtn').addEventListener('click', () => $('importModal').classList.add('hidden'));
    $('importPickFileBtn').addEventListener('click', async () => {
      const picked = await api.io.pickCsv();
      if (picked.canceled) return;
      state.importState.picked = picked;

      const tableCols = new Set(state.grid.columns.map((c) => c.name.toLowerCase()));
      const matched = picked.headers.filter((h) => tableCols.has(h.toLowerCase()));

      $('importFileInfo').textContent = `${picked.fileName} · ${picked.rowCount} data rows detected`;
      $('importPreviewTitle').textContent = `Preview (first ${picked.preview.length} rows)`;
      $('importMatchedCols').textContent = `${matched.length} / ${picked.headers.length} headers match table columns`;
      $('importPreviewHead').innerHTML = `<tr>${picked.headers.map((h) => {
        const ok = tableCols.has(h.toLowerCase());
        return `<th class="mono">${escapeHtml(h)} ${ok ? '<span class="badge badge-ok" style="font-size:9px;">OK</span>' : '<span class="badge" style="font-size:9px;">skip</span>'}</th>`;
      }).join('')}</tr>`;
      $('importPreviewBody').innerHTML = picked.preview.map((row) => `
        <tr>${picked.headers.map((h) => `<td>${escapeHtml(row[h] ?? '')}</td>`).join('')}</tr>
      `).join('');

      $('importPreviewWrap').classList.remove('hidden');
      $('importResultBox').classList.add('hidden');
      $('importExecuteBtn').disabled = matched.length === 0 || picked.rowCount === 0;
    });
    $('importExecuteBtn').addEventListener('click', async () => {
      const { tableName, picked } = state.importState;
      if (!tableName || !picked) return;
      $('importExecuteBtn').disabled = true;
      try {
        const res = await api.io.importRows(tableName, picked.records);
        const box = $('importResultBox');
        box.classList.remove('hidden');
        box.style.background = res.failed ? 'var(--warn-bg)' : 'var(--ok-bg)';
        box.style.border = `1px solid ${res.failed ? 'var(--warn-border)' : 'var(--ok-border)'}`;
        box.style.color = res.failed ? 'var(--warn)' : 'var(--ok)';
        const errSnippet = res.errors?.length ? `\nFirst error (row ${res.errors[0].row}): ${res.errors[0].error}` : '';
        box.textContent = `Inserted ${res.inserted} row(s), ${res.failed} failed.${errSnippet}`;
        await Promise.all([fetchTableRows(), refreshTableCatalog(), refreshAllLookups()]);
      } catch (err) {
        toast('CSV Import failed: ' + err.message, 'err');
      } finally {
        $('importExecuteBtn').disabled = false;
      }
    });

    // Bottom Log Drawer & Status Bar
    $('statusLogToggleBtn').addEventListener('click', () => toggleQueryLog());
    $('statusApiBtn').addEventListener('click', () => switchView('api'));
    $('closeLogBtn').addEventListener('click', () => toggleQueryLog(false));
    $('refreshLogBtn').addEventListener('click', refreshQueryLog);
    $('clearLogBtn').addEventListener('click', async () => { await api.db.clearLog(); refreshQueryLog(); });
    $('queryLogBody').addEventListener('click', (e) => {
      const tr = e.target.closest('tr[data-log-sql]');
      if (!tr) return;
      $('sqlEditor').value = tr.dataset.logSql;
      switchView('console');
    });

    // Quick Palette (Ctrl+K)
    $('quickPalette').addEventListener('click', (e) => { if (e.target === $('quickPalette')) closeQuickPalette(); });
    $('paletteInput').addEventListener('input', (e) => { state.paletteIndex = 0; renderPaletteList(e.target.value); });
    $('paletteInput').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.paletteIndex = Math.min(state.paletteItems.length - 1, state.paletteIndex + 1);
        renderPaletteList(e.target.value);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.paletteIndex = Math.max(0, state.paletteIndex - 1);
        renderPaletteList(e.target.value);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const it = state.paletteItems[state.paletteIndex];
        closeQuickPalette();
        if (it) it.action();
      } else if (e.key === 'Escape') closeQuickPalette();
    });
    $('paletteList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pal-idx]');
      if (!btn) return;
      const it = state.paletteItems[Number(btn.dataset.palIdx)];
      closeQuickPalette();
      if (it) it.action();
    });

    document.addEventListener('click', () => {
      $('exportDropdownMenu').classList.add('hidden');
      $('gridContextMenu').classList.add('hidden');
    });

    document.addEventListener('keydown', async (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openQuickPalette();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        document.body.classList.toggle('sidebar-collapsed');
      } else if ((e.ctrlKey || e.metaKey) && e.key === '`') {
        e.preventDefault();
        toggleQueryLog();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        // Spreadsheet cell copy when no text is highlighted and not inside an input
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        const hasSelection = Boolean(window.getSelection()?.toString());
        if (!hasSelection && tag !== 'input' && tag !== 'textarea' && state.activeView === 'table' && state.grid.focusedCell) {
          e.preventDefault();
          const v = state.grid.focusedCell.value;
          await api.io.copyText(v === null || v === undefined ? 'NULL' : String(v));
          toast(`Copied ${state.grid.focusedCell.colName}`, 'ok');
        }
      } else if (e.key === 'Escape') {
        closeQuickPalette();
        $('connectionModal').classList.add('hidden');
        $('importModal').classList.add('hidden');
        $('gridContextMenu').classList.add('hidden');
        if (state.inspector.open) closeInspector();
      }
    });

    api.system.onCommand((cmd) => {
      if (cmd === 'open-connections') openConnectionModal();
      else if (cmd === 'refresh') $('topRefreshBtn').click();
      else if (cmd === 'nav-console') switchView('console');
      else if (cmd === 'nav-schema') switchView('schema');
      else if (cmd === 'nav-api') switchView('api');
      else if (cmd === 'toggle-log') toggleQueryLog();
      else if (cmd === 'quick-switch') openQuickPalette();
      else if (cmd === 'toggle-theme') toggleTheme();
      else if (cmd === 'import-csv' && state.activeTable) openImportModal(state.activeTable);
      else if (cmd === 'export-current' && state.activeView === 'table' && state.activeTable) {
        api.io.export(state.activeTable, state.grid.rows, 'csv').then((r) => {
          if (!r.canceled) toast(`Exported ${r.rowCount} rows`, 'ok');
        });
      }
    });
  }

  async function boot() {
    initTheme();
    bindEvents();
    renderWorkspaceTabs();
    syncSqlEditorHighlight();

    try {
      const init = await api.system.init();
      state.meta = init.meta;
      state.connections = init.connections;
      state.reports = init.reports || [];
      state.api.status = init.apiStatus;

      renderConnectionChrome();
      renderApiView();

      if (state.meta?.connected) {
        await Promise.all([loadOverview(), refreshAllLookups()]);
      } else {
        toast('Could not connect to active database profile. Open Connections to configure.', 'warn');
        openConnectionModal();
      }
    } catch (err) {
      toast('Startup error: ' + err.message, 'err');
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
