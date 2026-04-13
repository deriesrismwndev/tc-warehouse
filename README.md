# Warehouse Management System

> Microservices-based Warehouse Management System integrated with Odoo Inventory Module.

## 🏗 Architecture

```
┌──────────────┐     REST API     ┌──────────────┐    XML-RPC     ┌──────────────┐
│   Next.js    │ ───────────────▶ │   NestJS     │ ────────────▶  │   Odoo 17    │
│   Frontend   │     :3000→:4000  │   Backend    │    :4000→:8069 │  Inventory   │
│   :3000      │                  │   :4000      │                │   :8069      │
└──────────────┘                  └──────┬───────┘                └──────┬───────┘
                                        │                               │
                                  ┌─────▼──────┐                 ┌─────▼──────┐
                                  │ PostgreSQL  │                 │ PostgreSQL  │
                                  │ Warehouse   │                 │ Odoo DB     │
                                  │   :5432     │                 │   :5433     │
                                  └─────────────┘                 └────────────┘
                                        │
                                  ┌─────▼──────┐
                                  │   Redis     │
                                  │   :6379     │
                                  └─────────────┘
```

## 📋 Tech Stack

| Service        | Technology            | Purpose                          |
|----------------|-----------------------|----------------------------------|
| Frontend       | Next.js 14 + TypeScript | Warehouse Dashboard             |
| Backend        | NestJS 10 + TypeScript  | REST API & Odoo Integration     |
| Odoo           | Odoo 17 + Python        | Source of Truth for Products    |
| Database (WH)  | PostgreSQL 16           | Local product cache & audit log |
| Database (Odoo)| PostgreSQL 16           | Odoo's internal database        |
| Cache          | Redis 7                 | Odoo session caching            |

## 🚀 Quick Start (< 5 minutes)

### Prerequisites

- Docker & Docker Compose
- Git

### Steps

```bash
# 1. Clone the repository
git clone <repository-url>
cd tc-warehouse

# 2. Copy environment config
cp .env.example .env

# 3. Start all services
docker-compose up --build -d

# 4. Wait for all containers to be healthy (~60 seconds)
docker-compose ps

# 5. Set up Odoo database (first time only)
#    Open http://localhost:8069 in your browser
#    - Create database with name: odoo_db
#    - Master Password: admin_master_2026
#    - Admin Email: admin
#    - Admin Password: admin
#    - Install the "Inventory" module
#    - Install the "Warehouse Integration" custom module from Apps > Update Apps List
```

### Access Points

| Service            | URL                              |
|--------------------|----------------------------------|
| 🖥 Dashboard       | http://localhost:3000             |
| 🔌 API             | http://localhost:4000/api         |
| 📚 Swagger Docs    | http://localhost:4000/api/docs    |
| 🟢 Odoo            | http://localhost:8069             |
| ❤️ Health Check    | http://localhost:4000/api/health  |

## 📁 Project Structure

```
tc-warehouse/
├── docker-compose.yml          # Service orchestration
├── .env.example                # Environment template
│
├── frontend/                   # Next.js Dashboard
│   ├── Dockerfile
│   └── src/
│       ├── app/                # Next.js App Router pages
│       ├── components/         # React components
│       ├── services/           # API service layer
│       └── types/              # TypeScript type definitions
│
├── backend/                    # NestJS API
│   ├── Dockerfile
│   └── src/
│       ├── main.ts             # Application entry point
│       ├── app.module.ts       # Root module
│       ├── config/             # Database & app configuration
│       ├── common/             # Shared enums, interfaces, DTOs
│       ├── products/           # Product module (entity, service, controller)
│       ├── odoo-integration/   # Odoo XML-RPC service
│       ├── redis/              # Redis caching service
│       ├── health/             # Health check endpoint
│       ├── database/           # Migrations & data source
│       └── types/              # Type declarations
│
└── odoo-addon/                 # Odoo Custom Module
    └── warehouse_integration/
        ├── __manifest__.py     # Module manifest
        ├── models/             # Extended product.template model
        ├── controllers/        # REST API controllers
        ├── views/              # Extended Odoo views
        └── security/           # Access control rules
```

## 🗄 Database Schema (ERD)

### Warehouse Database

```
┌─────────────────────────────────────────────────┐
│                   products                       │
├─────────────────────────────────────────────────┤
│ id              UUID          PK                │
│ odoo_id         INTEGER       UNIQUE, NULLABLE  │
│ part_number     VARCHAR(100)  UNIQUE, NOT NULL  │
│ product_name    VARCHAR(255)  NOT NULL          │
│ brand           VARCHAR(255)  NULLABLE          │
│ sales_price     DECIMAL(15,2) DEFAULT 0         │
│ cost_price      DECIMAL(15,2) DEFAULT 0         │
│ uom             ENUM          pcs/box/dozen     │
│ description     TEXT          NULLABLE          │
│ last_synced_at  TIMESTAMPTZ   NULLABLE          │
│ created_at      TIMESTAMPTZ   DEFAULT NOW()     │
│ updated_at      TIMESTAMPTZ   DEFAULT NOW()     │
├─────────────────────────────────────────────────┤
│ Indexes: part_number, odoo_id, product_name     │
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│                   sync_logs                      │
├─────────────────────────────────────────────────┤
│ id              UUID          PK                │
│ direction       ENUM          pull/push         │
│ status          ENUM          pending/in_progress│
│                               /completed/failed │
│ total_records   INTEGER       DEFAULT 0         │
│ success_count   INTEGER       DEFAULT 0         │
│ error_count     INTEGER       DEFAULT 0         │
│ error_details   JSONB         NULLABLE          │
│ started_at      TIMESTAMPTZ   NULLABLE          │
│ completed_at    TIMESTAMPTZ   NULLABLE          │
│ created_at      TIMESTAMPTZ   DEFAULT NOW()     │
├─────────────────────────────────────────────────┤
│ Indexes: direction, status, created_at          │
└─────────────────────────────────────────────────┘
```

### Odoo Database (Extended Fields)

```
product.template (extended)
├── part_number          Char      UNIQUE, REQUIRED
├── brand                Char      OPTIONAL
├── cost_price_warehouse Float     (15,2)
├── name                 Char      (inherited - product name)
├── list_price           Float     (inherited - sales price)
├── uom_id               Many2one  (inherited - UOM)
└── description          Text      (inherited - description)
```

## 🔄 Integration Flow

### Pull Data (Odoo → Warehouse)

1. Frontend triggers "Sync from Odoo" button
2. NestJS authenticates with Odoo via XML-RPC (session cached in Redis for 1hr)
3. NestJS fetches products from Odoo using `search_read` on `product.template`
4. Products are upserted into local warehouse DB (matched by `odoo_id` or `part_number`)
5. Sync log is recorded for audit trail

### Push Data (Warehouse → Odoo) via Bulk Update

1. User pastes JSON/CSV data in Bulk Update modal
2. NestJS validates and processes each product by `part_number`
3. For products with `odoo_id`, updates are pushed to Odoo via XML-RPC `write`
4. Local database is updated
5. Sync log is recorded

## 🔑 API Endpoints

| Method | Endpoint                  | Description               |
|--------|---------------------------|---------------------------|
| GET    | /api/products             | List products (paginated) |
| GET    | /api/products/:id         | Get product by UUID       |
| POST   | /api/products             | Create new product        |
| PUT    | /api/products/:id         | Update product            |
| DELETE | /api/products/:id         | Delete product            |
| POST   | /api/products/bulk-update | Bulk update products      |
| POST   | /api/products/sync/pull   | Pull from Odoo            |
| GET    | /api/products/sync/logs   | Get sync audit logs       |
| GET    | /api/health               | Health check              |

### Query Parameters

| Param    | Type   | Default | Description           |
|----------|--------|---------|-----------------------|
| page     | number | 1       | Page number           |
| pageSize | number | 20      | Items per page (max 500) |
| search   | string | —       | Search by name/part#  |

## 🛡 Security & Performance

- **Odoo Session Caching**: Redis-cached UID avoids re-authentication per request (1hr TTL)
- **Input Validation**: DTOs with class-validator enforce strict typing on all endpoints
- **CORS**: Configured to allow only the frontend origin
- **SQL Injection Prevention**: TypeORM parameterized queries
- **XSS Prevention**: React's built-in escaping
- **Audit Trail**: All sync operations logged with error details

## 🧪 Development

```bash
# Backend development (hot reload)
cd backend
npm install
npm run start:dev

# Frontend development (hot reload)
cd frontend
npm install
npm run dev

# Run backend tests
cd backend
npm run test
```

## 📝 Notes

- **TypeScript Strict Mode**: Both frontend and backend use `strict: true` with `noImplicitAny`
- **No `any` types**: All types are explicitly defined including xmlrpc declarations
- **Uses `pageSize`** (not `limit`) for pagination parameters
- **`.env` not committed**: Only `.env.example` is tracked
- **Database migrations**: Auto-run on backend startup via TypeORM
