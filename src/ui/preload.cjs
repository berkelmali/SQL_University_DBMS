const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('workbench', {
  system: {
    init: () => ipcRenderer.invoke('system:init'),
    onCommand: (cb) => {
      const listener = (_event, cmd) => cb(cmd);
      ipcRenderer.on('app:command', listener);
      return () => ipcRenderer.removeListener('app:command', listener);
    }
  },

  connections: {
    list: () => ipcRenderer.invoke('connections:list'),
    save: (profile) => ipcRenderer.invoke('connections:save', profile),
    delete: (id) => ipcRenderer.invoke('connections:delete', id),
    test: (profile) => ipcRenderer.invoke('connections:test', profile),
    activate: (id) => ipcRenderer.invoke('connections:activate', id)
  },

  db: {
    meta: () => ipcRenderer.invoke('db:meta'),
    tables: () => ipcRenderer.invoke('db:tables'),
    overview: () => ipcRenderer.invoke('db:overview'),
    structure: (tableName) => ipcRenderer.invoke('db:structure', tableName),
    schemaGraph: () => ipcRenderer.invoke('db:schemaGraph'),
    browse: (tableName, options) => ipcRenderer.invoke('db:browse', { tableName, options }),
    executeSql: (sqlText) => ipcRenderer.invoke('db:executeSql', sqlText),
    queryLog: () => ipcRenderer.invoke('db:queryLog'),
    clearLog: () => ipcRenderer.invoke('db:clearLog'),
    initSchema: (seed = true) => ipcRenderer.invoke('db:initSchema', { seed }),
    seedData: () => ipcRenderer.invoke('db:seedData')
  },

  entity: {
    getAll: (entity) => ipcRenderer.invoke('entity:getAll', entity),
    create: (entity, data) => ipcRenderer.invoke('entity:create', { entity, data }),
    update: (entity, id, data) => ipcRenderer.invoke('entity:update', { entity, id, data }),
    delete: (entity, id) => ipcRenderer.invoke('entity:delete', { entity, id })
  },

  reports: {
    run: (reportId) => ipcRenderer.invoke('reports:run', reportId)
  },

  io: {
    export: (tableName, rows, format) => ipcRenderer.invoke('io:export', { tableName, rows, format }),
    pickCsv: () => ipcRenderer.invoke('io:pickCsv'),
    importRows: (tableName, records) => ipcRenderer.invoke('io:importRows', { tableName, records }),
    copyText: (text) => ipcRenderer.invoke('io:copyText', text),
    saveFile: (opts) => ipcRenderer.invoke('io:saveFile', opts)
  },

  api: {
    status: () => ipcRenderer.invoke('api:status'),
    start: (opts) => ipcRenderer.invoke('api:start', opts),
    stop: () => ipcRenderer.invoke('api:stop'),
    regenKey: () => ipcRenderer.invoke('api:regenKey')
  }
});
