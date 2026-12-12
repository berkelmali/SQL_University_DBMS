# University DBMS Studio — Desktop Workbench Guide

University DBMS Studio is a desktop PostgreSQL database workbench and integration suite built with Electron and Node.js. It works out of the box with an embedded local PostgreSQL engine and connects directly to external PostgreSQL servers (on-premise, Docker, AWS RDS, Supabase, or Neon Serverless).

## Running & Building

```bash
# Install dependencies
npm install

# Run desktop workbench
npm start

# Run with DevTools detached
npm run dev

# Build standalone Windows portable .exe (output in release/)
npm run build:exe

# Build unpacked Windows folder (release/win-unpacked/)
npm run build:dir

# Run standalone REST API gateway without GUI
node src/app.js
```

## Key Capabilities

### 1. Universal PostgreSQL Connection Manager
- **Embedded Local PostgreSQL (Offline)**: Starts immediately with zero configuration, persists data in your Windows user profile directory, and auto-provisions the 6 university tables with realistic sample records.
- **Standard PostgreSQL (`pg`)**: Connects over TCP to any PostgreSQL server using a URI or explicit Host / Port / Database / User / Password with configurable SSL (`prefer`, `require`, `verify-full`, `disable`).
- **Neon Serverless (`@neondatabase/serverless`)**: Full compatibility with Neon serverless connection URLs and existing `.env` (`DATABASE_URL`).
- **Encrypted Credential Storage**: Passwords and URIs are encrypted via Electron `safeStorage`.
- **Read-Only Safety Guard**: Lock any connection profile (e.g., production) to block `INSERT`, `UPDATE`, `DELETE`, `DROP`, and `ALTER` operations.

### 2. Database Workbench Interface
- **Overview**: Real-time record counts, student/faculty metrics, paid vs. pending tuition ledger, department distribution, and one-click schema provisioning (`001_init.sql`).
- **Table Explorer (`Data` & `Structure & DDL`)**:
  - Live cross-column SQL filtering (`ILIKE`), column sorting, pagination, and multi-row batch selection/deletion.
  - Slide-over **Record Inspector** with relational Foreign Key dropdown pickers (displays ID + readable name).
  - Clickable Foreign Key cells to jump straight to referenced records.
  - Right-click context menu (`Edit Record`, `Copy Cell`, `Copy Row as JSON`, `Copy as SQL INSERT`, `Delete`).
  - Live `information_schema` **Structure & DDL** inspector with generated `CREATE TABLE` SQL.
- **Interactive SQL Console**: Line-numbered PostgreSQL editor (`Ctrl+Enter` to run), SQL template snippets, destructive-statement confirmation guard, persistent query history, execution timing (`ms`), and CSV/JSON result export.
- **Saved Analytical Reports**: All 15 university SQL queries organized by category (`Academic`, `Enrollment`, `Financial`, `Faculty`) with SQL preview, one-click open in SQL Console, and CSV export.
- **Interactive ER Schema Diagram**: Dynamically introspected from PostgreSQL `information_schema` with draggable table nodes, column-level PK/FK connector lines, hover highlighting, and zoom controls.
- **Data Portability**: Export any table or query result to `.csv`, `.json`, or `.sql` (`INSERT` statements); import `.csv` files with column matching preview.
- **SQL Execution Audit Log (`Ctrl+` `)**: Collapsible bottom drawer tracking every executed SQL statement, source, row count, latency, and status.

### 3. Local REST API Integration Gateway
- Start/stop an embedded HTTP JSON REST API (`http://127.0.0.1:3430/api/v1`) directly from the workbench for integrating external university portals, mobile apps, ERP sync jobs, or Python/BI scripts.
- Includes `X-API-Key` / `Bearer` authentication, OpenAPI 3.0 spec (`/api/v1/openapi.json`), full CRUD routes for all 6 entities, analytical report routes (`/api/v1/reports/q1..q15`), code snippets (`cURL`, `JavaScript`, `Python`), and a live request monitor.

## Keyboard Shortcuts
- `Ctrl+K` — Quick Switcher (jump to any table, report, view, or setting)
- `Ctrl+Enter` — Execute SQL in SQL Console
- `Ctrl+R` — Refresh active workspace view
- `Ctrl+` ` — Toggle SQL Execution Audit Log
- `Ctrl+Shift+T` — Toggle Light / Dark theme
- `Esc` — Close open drawer, modal, or context menu
