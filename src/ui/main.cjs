const { app, BrowserWindow, ipcMain, dialog, Menu, safeStorage, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');

let bridge = null;
let connectionStore = null;
let mainWindow = null;

async function loadBridge() {
  return import('./controllersBridge.mjs');
}

function invokeExpressController(fn, req = {}) {
  return new Promise(async (resolve) => {
    let statusCode = 200;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        resolve({ statusCode, data });
        return this;
      }
    };
    try {
      await fn(req, res);
    } catch (error) {
      resolve({
        statusCode: 500,
        data: { error: 'Controller error', details: error.message }
      });
    }
  });
}

function invokeReportController(fn) {
  return new Promise(async (resolve) => {
    let statusCode = 200;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        resolve({ statusCode, data });
        return this;
      }
    };
    try {
      await fn(res);
    } catch (error) {
      resolve({
        statusCode: 500,
        data: { error: 'Query failed', details: error.message }
      });
    }
  });
}

function parseCsvText(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== '')) rows.push(row);

  if (rows.length < 2) return { headers: rows[0] || [], records: [] };
  const headers = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim());
  const records = rows.slice(1).map((vals) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? '';
    });
    return obj;
  });
  return { headers, records };
}

function buildApplicationMenu(win) {
  const sendCmd = (cmd) => {
    if (win && !win.isDestroyed()) {
      win.webContents.send('app:command', cmd);
    }
  };

  const template = [
    {
      label: 'File',
      submenu: [
        { label: 'New Connection...', accelerator: 'CmdOrCtrl+Shift+N', click: () => sendCmd('open-connections') },
        { label: 'Import CSV...', accelerator: 'CmdOrCtrl+I', click: () => sendCmd('import-csv') },
        { label: 'Export Current View...', accelerator: 'CmdOrCtrl+E', click: () => sendCmd('export-current') },
        { type: 'separator' },
        { role: 'quit', label: 'Exit' }
      ]
    },
    {
      label: 'Database',
      submenu: [
        { label: 'Refresh Workspace', accelerator: 'CmdOrCtrl+R', click: () => sendCmd('refresh') },
        { label: 'Open SQL Console', accelerator: 'CmdOrCtrl+Shift+Q', click: () => sendCmd('nav-console') },
        { label: 'Schema & ER Diagram', accelerator: 'CmdOrCtrl+Shift+E', click: () => sendCmd('nav-schema') },
        { label: 'REST API Integration', accelerator: 'CmdOrCtrl+Shift+A', click: () => sendCmd('nav-api') },
        { type: 'separator' },
        { label: 'Toggle Query Log', accelerator: 'CmdOrCtrl+`', click: () => sendCmd('toggle-log') }
      ]
    },
    {
      label: 'View',
      submenu: [
        { label: 'Quick Switcher', accelerator: 'CmdOrCtrl+K', click: () => sendCmd('quick-switch') },
        { label: 'Toggle Light / Dark Theme', accelerator: 'CmdOrCtrl+Shift+T', click: () => sendCmd('toggle-theme') },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'toggleDevTools' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About University DBMS Studio',
          click: () => {
            dialog.showMessageBox(win, {
              type: 'info',
              title: 'About University DBMS Studio',
              message: 'University DBMS Studio v2.0.0',
              detail: 'Desktop PostgreSQL Workbench & Integration Suite.\nSupports Embedded PostgreSQL 16, Standard PostgreSQL (pg), Neon Serverless, Live Schema Introspection, SQL Console, and Local REST API Gateway.'
            });
          }
        }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const iconPath = path.join(__dirname, '..', '..', 'assets', 'icon.png');
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1080,
    minHeight: 680,
    backgroundColor: '#F6F7F8',
    title: 'University DBMS Studio',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow = win;
  buildApplicationMenu(win);
  win.loadFile(path.join(__dirname, 'index.html'));

  if (process.argv.includes('--dev')) {
    win.webContents.openDevTools({ mode: 'detach' });
  }
}

function registerIpcHandlers() {
  // ========== CONNECTION PROFILES & SYSTEM ==========
  ipcMain.handle('system:init', async () => {
    const activeProfile = connectionStore.getActiveProfile();
    let meta = null;
    try {
      meta = await bridge.dbManager.connect(activeProfile);
    } catch (err) {
      // If active external profile fails on startup, fallback gracefully to local embedded PG
      meta = {
        connected: false,
        profileId: activeProfile?.id,
        profileName: activeProfile?.name,
        driver: activeProfile?.driver,
        error: err.message
      };
    }
    return {
      meta,
      connections: connectionStore.listProfiles(),
      reports: bridge.REPORT_CATALOG,
      apiStatus: bridge.apiServer.getStatus()
    };
  });

  ipcMain.handle('connections:list', async () => {
    return connectionStore.listProfiles();
  });

  ipcMain.handle('connections:save', async (_e, profileInput) => {
    const saved = connectionStore.upsertProfile(profileInput);
    return { saved, connections: connectionStore.listProfiles() };
  });

  ipcMain.handle('connections:delete', async (_e, id) => {
    const wasActive = connectionStore.state.activeId === id;
    const connections = connectionStore.deleteProfile(id);
    if (wasActive) {
      const next = connectionStore.getActiveProfile();
      await bridge.dbManager.connect(next);
    }
    return { connections, meta: await bridge.dbManager.getDatabaseMeta() };
  });

  ipcMain.handle('connections:test', async (_e, profileInput) => {
    // If editing an existing profile and secrets weren't retyped, merge stored secrets
    let merged = { ...profileInput };
    if (profileInput.id) {
      const stored = connectionStore.getProfileById(profileInput.id);
      if (stored) {
        if (!merged.password) merged.password = stored.password;
        if (!merged.connectionString) merged.connectionString = stored.connectionString;
      }
    }
    return bridge.dbManager.testConnection(merged);
  });

  ipcMain.handle('connections:activate', async (_e, id) => {
    const profile = connectionStore.setActiveProfile(id);
    const meta = await bridge.dbManager.connect(profile);
    return { meta, connections: connectionStore.listProfiles() };
  });

  // ========== DATABASE INTROSPECTION & WORKBENCH ==========
  ipcMain.handle('db:meta', async () => bridge.dbManager.getDatabaseMeta());
  ipcMain.handle('db:tables', async () => bridge.dbManager.listTables());
  ipcMain.handle('db:overview', async () => bridge.dbManager.getOverviewStats());
  ipcMain.handle('db:structure', async (_e, tableName) => bridge.dbManager.getTableStructure(tableName));
  ipcMain.handle('db:schemaGraph', async () => bridge.dbManager.getSchemaGraph());
  ipcMain.handle('db:browse', async (_e, { tableName, options }) => bridge.dbManager.browseTable(tableName, options));
  ipcMain.handle('db:executeSql', async (_e, sqlText) => bridge.dbManager.executeScript(sqlText, { source: 'console' }));
  ipcMain.handle('db:queryLog', async () => bridge.dbManager.getQueryLog());
  ipcMain.handle('db:clearLog', async () => {
    bridge.dbManager.clearQueryLog();
    return { ok: true };
  });

  ipcMain.handle('db:initSchema', async (_e, { seed }) => {
    return bridge.dbManager.initializeUniversitySchema({ seed: Boolean(seed) });
  });

  ipcMain.handle('db:seedData', async () => {
    return bridge.dbManager.seedUniversityData();
  });

  // ========== ENTITY CRUD (uses existing project controllers) ==========
  const entityMap = {
    department: bridge.departmentController,
    instructor: bridge.instructorController,
    student: bridge.studentController,
    course: bridge.courseController,
    enrollment: bridge.enrollmentController,
    payment: bridge.paymentsController
  };

  const methodNames = {
    department: ['getAllDepartments', 'createDepartment', 'updateDepartment', 'deleteDepartment'],
    instructor: ['getAllInstructors', 'createInstructor', 'updateInstructor', 'deleteInstructor'],
    student: ['getAllStudents', 'createStudent', 'updateStudent', 'deleteStudent'],
    course: ['getAllCourses', 'createCourse', 'updateCourse', 'deleteCourse'],
    enrollment: ['getAllEnrollments', 'createEnrollment', 'updateEnrollment', 'deleteEnrollment'],
    payment: ['getAllPayments', 'createPayment', 'updatePayment', 'deletePayment']
  };

  ipcMain.handle('entity:getAll', async (_e, entity) => {
    const ctrl = entityMap[entity];
    const fn = ctrl?.[methodNames[entity]?.[0]];
    if (!fn) return { statusCode: 400, data: { error: `Unknown entity: ${entity}` } };
    return invokeExpressController(fn, {});
  });

  ipcMain.handle('entity:create', async (_e, { entity, data }) => {
    const ctrl = entityMap[entity];
    const fn = ctrl?.[methodNames[entity]?.[1]];
    if (!fn) return { statusCode: 400, data: { error: `Unknown entity: ${entity}` } };
    return invokeExpressController(fn, { body: data });
  });

  ipcMain.handle('entity:update', async (_e, { entity, id, data }) => {
    const ctrl = entityMap[entity];
    const fn = ctrl?.[methodNames[entity]?.[2]];
    if (!fn) return { statusCode: 400, data: { error: `Unknown entity: ${entity}` } };
    return invokeExpressController(fn, { params: { id }, body: data });
  });

  ipcMain.handle('entity:delete', async (_e, { entity, id }) => {
    const ctrl = entityMap[entity];
    const fn = ctrl?.[methodNames[entity]?.[3]];
    if (!fn) return { statusCode: 400, data: { error: `Unknown entity: ${entity}` } };
    return invokeExpressController(fn, { params: { id } });
  });

  // ========== REPORTS (15 predefined SQL queries) ==========
  ipcMain.handle('reports:run', async (_e, reportId) => {
    const report = bridge.REPORT_CATALOG.find((r) => r.id === reportId);
    if (!report) {
      return { statusCode: 400, data: { error: 'Invalid report ID' } };
    }
    const fn = bridge.quariesController[report.handler];
    const start = Date.now();
    const result = await invokeReportController(fn);
    return { ...result, durationMs: Date.now() - start, report };
  });

  // ========== DATA EXPORT / IMPORT ==========
  ipcMain.handle('io:export', async (_e, { tableName, rows, format }) => {
    const fmt = String(format || 'csv').toLowerCase();
    const filtersMap = {
      csv: [{ name: 'CSV Spreadsheet', extensions: ['csv'] }],
      json: [{ name: 'JSON Data', extensions: ['json'] }],
      sql: [{ name: 'PostgreSQL SQL Script', extensions: ['sql'] }]
    };

    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: `Export ${tableName} as ${fmt.toUpperCase()}`,
      defaultPath: `${tableName}_${new Date().toISOString().slice(0, 10)}.${fmt}`,
      filters: filtersMap[fmt] || filtersMap.csv
    });

    if (canceled || !filePath) return { canceled: true };

    const content = await bridge.dbManager.exportRows(tableName, rows, fmt);
    fs.writeFileSync(filePath, content, 'utf8');
    return { canceled: false, filePath, rowCount: rows.length };
  });

  ipcMain.handle('io:pickCsv', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Select CSV File to Import',
      properties: ['openFile'],
      filters: [{ name: 'CSV Files', extensions: ['csv', 'txt'] }]
    });
    if (canceled || !filePaths || filePaths.length === 0) return { canceled: true };

    const raw = fs.readFileSync(filePaths[0], 'utf8');
    const parsed = parseCsvText(raw);
    return {
      canceled: false,
      filePath: filePaths[0],
      fileName: path.basename(filePaths[0]),
      headers: parsed.headers,
      rowCount: parsed.records.length,
      preview: parsed.records.slice(0, 8),
      records: parsed.records
    };
  });

  ipcMain.handle('io:importRows', async (_e, { tableName, records }) => {
    return bridge.dbManager.importRowsIntoTable(tableName, records);
  });

  ipcMain.handle('io:copyText', async (_e, text) => {
    clipboard.writeText(String(text ?? ''));
    return { ok: true };
  });

  ipcMain.handle('io:saveFile', async (_e, { defaultName, content, ext = 'svg', filterName = 'SVG Vector Image' }) => {
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: `Save ${defaultName || 'export'}`,
      defaultPath: defaultName || `export.${ext}`,
      filters: [{ name: filterName, extensions: [ext] }]
    });
    if (canceled || !filePath) return { canceled: true };
    fs.writeFileSync(filePath, String(content ?? ''), 'utf8');
    return { canceled: false, filePath };
  });

  // ========== LOCAL REST API INTEGRATION SERVER ==========
  ipcMain.handle('api:status', async () => bridge.apiServer.getStatus());
  ipcMain.handle('api:start', async (_e, opts) => bridge.apiServer.start(opts));
  ipcMain.handle('api:stop', async () => bridge.apiServer.stop());
  ipcMain.handle('api:regenKey', async () => ({
    apiKey: bridge.apiServer.regenerateApiKey(),
    status: bridge.apiServer.getStatus()
  }));
}

app.whenReady().then(async () => {
  bridge = await loadBridge();
  const userDataDir = app.getPath('userData');
  bridge.dbManager.setUserDataDir(userDataDir);
  connectionStore = new bridge.ConnectionStore(userDataDir, safeStorage);

  registerIpcHandlers();
  createWindow();
});

app.on('before-quit', async () => {
  try {
    if (bridge?.apiServer) await bridge.apiServer.stop();
    if (bridge?.dbManager) await bridge.dbManager.disconnect();
  } catch {
    // Ignore cleanup errors on shutdown
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
