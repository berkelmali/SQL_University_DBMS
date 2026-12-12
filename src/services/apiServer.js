import http from 'http';
import crypto from 'crypto';
import dbManager from './dbManager.js';
import { REPORT_CATALOG } from './reportCatalog.js';
import * as departmentController from '../controllers/tables/departmentController.js';
import * as instructorController from '../controllers/tables/instructorController.js';
import * as studentController from '../controllers/tables/studentController.js';
import * as courseController from '../controllers/tables/courseController.js';
import * as enrollmentController from '../controllers/tables/enrollmentController.js';
import * as paymentsController from '../controllers/tables/paymentsController.js';
import * as quariesController from '../controllers/quaries/quariesController.js';

const ENTITY_ROUTES = {
  departments: {
    list: departmentController.getAllDepartments,
    get: departmentController.getDepartmentById,
    create: departmentController.createDepartment,
    update: departmentController.updateDepartment,
    remove: departmentController.deleteDepartment
  },
  instructors: {
    list: instructorController.getAllInstructors,
    get: instructorController.getInstructorById,
    create: instructorController.createInstructor,
    update: instructorController.updateInstructor,
    remove: instructorController.deleteInstructor
  },
  students: {
    list: studentController.getAllStudents,
    get: studentController.getStudentById,
    create: studentController.createStudent,
    update: studentController.updateStudent,
    remove: studentController.deleteStudent
  },
  courses: {
    list: courseController.getAllCourses,
    get: courseController.getCourseById,
    create: courseController.createCourse,
    update: courseController.updateCourse,
    remove: courseController.deleteCourse
  },
  enrollments: {
    list: enrollmentController.getAllEnrollments,
    get: enrollmentController.getEnrollmentById,
    create: enrollmentController.createEnrollment,
    update: enrollmentController.updateEnrollment,
    remove: enrollmentController.deleteEnrollment
  },
  payments: {
    list: paymentsController.getAllPayments,
    get: paymentsController.getPaymentById,
    create: paymentsController.createPayment,
    update: paymentsController.updatePayment,
    remove: paymentsController.deletePayment
  }
};

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request payload exceeds 1MB limit'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function buildOpenApiSpec(port) {
  const paths = {
    '/api/v1/health': {
      get: { summary: 'Database and API health status', responses: { '200': { description: 'Healthy' } } }
    },
    '/api/v1/tables': {
      get: { summary: 'List public schema tables and row counts', responses: { '200': { description: 'Table list' } } }
    },
    '/api/v1/reports': {
      get: { summary: 'List available analytical reports', responses: { '200': { description: 'Report catalog' } } }
    },
    '/api/v1/reports/{id}': {
      get: {
        summary: 'Execute a predefined analytical report (q1-q15)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Report result rows' } }
      }
    }
  };

  for (const resource of Object.keys(ENTITY_ROUTES)) {
    paths[`/api/v1/${resource}`] = {
      get: { summary: `List all ${resource}`, responses: { '200': { description: 'OK' } } },
      post: { summary: `Create a record in ${resource}`, responses: { '201': { description: 'Created' } } }
    };
    paths[`/api/v1/${resource}/{id}`] = {
      get: { summary: `Get single record from ${resource}`, responses: { '200': { description: 'OK' } } },
      put: { summary: `Update a record in ${resource}`, responses: { '200': { description: 'Updated' } } },
      delete: { summary: `Delete a record from ${resource}`, responses: { '200': { description: 'Deleted' } } }
    };
  }

  return {
    openapi: '3.0.3',
    info: {
      title: 'University DBMS Studio — Integration REST API',
      version: '2.0.0',
      description: 'Local HTTP JSON gateway backed by the active PostgreSQL database connection.'
    },
    servers: [{ url: `http://127.0.0.1:${port}` }],
    components: {
      securitySchemes: {
        ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
        BearerAuth: { type: 'http', scheme: 'bearer' }
      }
    },
    paths
  };
}

class LocalApiServer {
  constructor() {
    this.server = null;
    this.port = 3430;
    this.host = '127.0.0.1';
    this.requireAuth = true;
    this.apiKey = 'udb_' + crypto.randomBytes(16).toString('hex');
    this.startedAt = null;
    this.requestLog = [];
    this.reqSeq = 0;
  }

  getStatus() {
    return {
      running: Boolean(this.server && this.server.listening),
      host: this.host,
      port: this.port,
      baseUrl: `http://${this.host}:${this.port}/api/v1`,
      requireAuth: this.requireAuth,
      apiKey: this.apiKey,
      startedAt: this.startedAt,
      requestCount: this.reqSeq,
      recentRequests: this.requestLog.slice(0, 40)
    };
  }

  regenerateApiKey() {
    this.apiKey = 'udb_' + crypto.randomBytes(16).toString('hex');
    return this.apiKey;
  }

  recordRequest(entry) {
    this.reqSeq += 1;
    this.requestLog.unshift({
      id: this.reqSeq,
      timestamp: new Date().toISOString(),
      ...entry
    });
    if (this.requestLog.length > 100) {
      this.requestLog.length = 100;
    }
  }

  async start({ port = 3430, requireAuth = true } = {}) {
    if (this.server && this.server.listening) {
      await this.stop();
    }

    this.port = Number(port) || 3430;
    this.requireAuth = Boolean(requireAuth);

    return new Promise((resolve, reject) => {
      const server = http.createServer((req, res) => {
        this.handleRequest(req, res).catch((err) => {
          this.sendJson(res, 500, { error: 'Internal API server error', details: err.message });
        });
      });

      server.on('error', (err) => {
        reject(err);
      });

      server.listen(this.port, this.host, () => {
        this.server = server;
        this.startedAt = new Date().toISOString();
        resolve(this.getStatus());
      });
    });
  }

  async stop() {
    if (!this.server) return this.getStatus();
    const srv = this.server;
    this.server = null;
    this.startedAt = null;
    return new Promise((resolve) => {
      srv.close(() => resolve(this.getStatus()));
    });
  }

  sendJson(res, statusCode, payload) {
    const body = JSON.stringify(payload);
    res.writeHead(statusCode, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key'
    });
    res.end(body);
  }

  async invokeController(fn, reqObj) {
    let statusCode = 200;
    let payload = null;
    const mockRes = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        payload = data;
        return this;
      }
    };
    await fn(reqObj, mockRes);
    return { statusCode, payload };
  }

  async handleRequest(req, res) {
    const start = Date.now();
    const method = (req.method || 'GET').toUpperCase();
    const urlObj = new URL(req.url || '/', `http://${this.host}:${this.port}`);
    const pathname = urlObj.pathname.replace(/\/+$/, '') || '/';

    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key'
      });
      res.end();
      return;
    }

    const finalize = (code, payload) => {
      this.recordRequest({
        method,
        path: pathname,
        statusCode: code,
        durationMs: Date.now() - start
      });
      this.sendJson(res, code, payload);
    };

    // Public endpoints (health + OpenAPI)
    if (pathname === '/api/v1/health' && method === 'GET') {
      const meta = await dbManager.getDatabaseMeta();
      return finalize(200, {
        status: meta.connected ? 'ok' : 'degraded',
        database: meta.database,
        driver: meta.driver,
        readOnly: meta.readOnly,
        timestamp: new Date().toISOString()
      });
    }

    if (pathname === '/api/v1/openapi.json' && method === 'GET') {
      return finalize(200, buildOpenApiSpec(this.port));
    }

    // Auth check
    if (this.requireAuth) {
      const headerKey = req.headers['x-api-key'];
      const authHeader = req.headers['authorization'] || '';
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const token = headerKey || bearer;
      if (token !== this.apiKey) {
        return finalize(401, {
          error: 'Unauthorized',
          hint: 'Provide X-API-Key or Authorization: Bearer <apiKey>'
        });
      }
    }

    if (pathname === '/api/v1/tables' && method === 'GET') {
      const tables = await dbManager.listTables();
      return finalize(200, { data: tables });
    }

    if (pathname === '/api/v1/reports' && method === 'GET') {
      return finalize(200, {
        data: REPORT_CATALOG.map(({ id, code, category, title, description }) => ({
          id, code, category, title, description
        }))
      });
    }

    const reportMatch = pathname.match(/^\/api\/v1\/reports\/(q\d+)$/);
    if (reportMatch && method === 'GET') {
      const report = REPORT_CATALOG.find((r) => r.id === reportMatch[1]);
      if (!report || !quariesController[report.handler]) {
        return finalize(404, { error: 'Report not found' });
      }
      let statusCode = 200;
      let payload = null;
      await quariesController[report.handler]({
        status(c) { statusCode = c; return this; },
        json(d) { payload = d; return this; }
      });
      return finalize(statusCode, payload);
    }

    // Entity CRUD endpoints: /api/v1/:entity or /api/v1/:entity/:id
    const entityMatch = pathname.match(/^\/api\/v1\/([a-z]+)(?:\/([^/]+))?$/);
    if (entityMatch) {
      const [, entity, id] = entityMatch;
      const routes = ENTITY_ROUTES[entity];
      if (!routes) {
        return finalize(404, { error: `Unknown resource: ${entity}` });
      }

      if (method === 'GET' && !id) {
        const out = await this.invokeController(routes.list, { params: {}, body: {} });
        return finalize(out.statusCode, out.payload);
      }
      if (method === 'GET' && id) {
        const out = await this.invokeController(routes.get, { params: { id }, body: {} });
        return finalize(out.statusCode, out.payload);
      }
      if (method === 'POST' && !id) {
        const body = await readJsonBody(req);
        const out = await this.invokeController(routes.create, { params: {}, body });
        return finalize(out.statusCode, out.payload);
      }
      if (method === 'PUT' && id) {
        const body = await readJsonBody(req);
        const out = await this.invokeController(routes.update, { params: { id }, body });
        return finalize(out.statusCode, out.payload);
      }
      if (method === 'DELETE' && id) {
        const out = await this.invokeController(routes.remove, { params: { id }, body: {} });
        return finalize(out.statusCode, out.payload);
      }
    }

    return finalize(404, {
      error: 'Endpoint not found',
      docs: `http://${this.host}:${this.port}/api/v1/openapi.json`
    });
  }
}

const apiServer = new LocalApiServer();
export default apiServer;
