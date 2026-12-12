import dotenv from 'dotenv';
import dbManager from './services/dbManager.js';
import apiServer from './services/apiServer.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 3430;
const REQUIRE_AUTH = process.env.API_REQUIRE_AUTH === 'true';

async function startStandaloneServer() {
  await dbManager.ensureConnected();
  const status = await apiServer.start({ port: PORT, requireAuth: REQUIRE_AUTH });
  console.log(`University DBMS REST API running on ${status.baseUrl}`);
  console.log(`OpenAPI spec: ${status.baseUrl}/openapi.json`);
  if (status.requireAuth) {
    console.log(`X-API-Key: ${status.apiKey}`);
  }
}

startStandaloneServer().catch((err) => {
  console.error('Failed to start University DBMS REST API:', err);
  process.exit(1);
});
