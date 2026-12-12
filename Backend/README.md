# AgriLink Jabar

Backend API for AgriLink Jabar, a B2B horticultural supply chain platform connecting West Java smallholder farmers with culinary SMEs, caterers, and retailers.

Smallholder farmers pool upcoming harvest volumes into single B2B packages within a 30 km radius, check buyer bids against official West Java food price benchmarks, and receive proportional payouts based on actual delivered weight.

## Features

- **Smart Pooling & Pre-Order (Module 1):** Parses natural Indonesian buyer requests in WIB (`Asia/Jakarta`), filters active farmer stocks within 30 km using Haversine distance, computes worst-case arrival freshness from harvest date and storage method, reserves stock atomically, and triggers automatic H-3 re-pooling on harvest shortfalls or 24-hour confirmation timeouts.
- **Open Data Jabar Price Benchmark (Module 2):** Serves curated 7-day producer and consumer price trends from Bapanas and SILINDA Jabar, classifies bid fairness (`GREEN`, `YELLOW`, `RED`), and builds grounded RAG context strings for AI buyer agents.
- **Authentication & RBAC:** HS256 JWT access and refresh tokens, bcrypt password hashing, per-IP auth rate limiting, strict role separation (`FARMER` vs `BUYER`), and resource-level ownership checks.
- **Database Reliability:** Composite indexes for pooling and 7-day trend lookups, sorted row-level locking (`ORDER BY id ASC FOR UPDATE`) to prevent deadlocks, checkout `Idempotency-Key` support, optimistic state guards, integer Rupiah (`BIGINT`) payout math, and bounded pagination.

## Tech Stack

- **Language:** Go 1.25
- **HTTP Framework:** Gin
- **ORM & Database:** GORM + PostgreSQL 16
- **Containerization:** Docker & Docker Compose

## Project Structure

```text
agrilink/
├── Backend/
│   ├── cmd/
│   │   ├── api/            # HTTP server entrypoint & background SLA worker
│   │   └── seed/           # Idempotent schema migration & dummy data seeder
│   ├── internal/
│   │   ├── config/         # Environment configuration
│   │   ├── database/       # PostgreSQL pool, AutoMigrate, and seeders
│   │   ├── handler/        # HTTP handlers (health, auth, modul1, market_price)
│   │   ├── middleware/     # Request ID, structured logging, CORS, security headers, rate limit, JWT/RBAC
│   │   ├── model/          # GORM entities & composite indexes
│   │   ├── response/       # Standard JSON envelopes & pagination meta
│   │   ├── router/         # Route registration & role guards
│   │   └── service/        # Smart Pooling, re-pooling, auth, and benchmark services
│   ├── API_TEST_GUIDE.md   # End-to-end cURL testing guide
│   ├── Dockerfile
│   └── docker-compose.yml
└── prd/                    # PRD v1.1, API Contract, and Backend Audit Reports
```

## Getting Started

### Prerequisites

- Go 1.25+
- PostgreSQL 16 (or Docker Desktop)

### 1. Configure Environment

Create or adjust `Backend/.env` (default values match `docker-compose.yml`):

```env
APP_NAME=AgriLink
APP_ENV=development
SERVER_HOST=0.0.0.0
SERVER_PORT=8080

DB_HOST=localhost
DB_PORT=5432
DB_USER=agrilink
DB_PASSWORD=agrilink_secret
DB_NAME=agrilink
DB_SSLMODE=disable
DB_TIMEZONE=Asia/Jakarta

JWT_SECRET=change-this-secret-in-production
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=168h
```

### 2. Start Database, Migrate, and Seed Dummy Data

```bash
cd Backend
docker compose up -d
go run ./cmd/seed
```

### 3. Run the API Server

```bash
go run ./cmd/api
```

### 4. Run Tests

```bash
go vet ./...
go test -v ./...
```

## API Overview

| Method  | Path                                 | Access   | Purpose                                                   |
| ------- | ------------------------------------ | -------- | --------------------------------------------------------- |
| `GET`   | `/health`                            | Public   | Process and PostgreSQL health check                       |
| `GET`   | `/v1/commodities`                    | Public   | Master commodity catalog                                  |
| `GET`   | `/v1/market-prices/benchmark`        | Public   | Latest benchmark price & 7-day trend                      |
| `GET`   | `/v1/market-prices/benchmarks`       | Public   | Latest prices for all commodities in a region             |
| `POST`  | `/v1/auth/signup` (`/register`)      | Public   | Register a `FARMER` or `BUYER` account                    |
| `POST`  | `/v1/auth/signin` (`/login`)         | Public   | Authenticate and receive JWT pair                         |
| `POST`  | `/v1/auth/refresh`                   | Public   | Exchange refresh token for a new pair                     |
| `GET`   | `/v1/auth/me`                        | Auth     | Get current user profile                                  |
| `POST`  | `/v1/farmer/stocks`                  | `FARMER` | Register harvest stock into regional pool                 |
| `GET`   | `/v1/farmer/stocks`                  | `FARMER` | List own stocks (paginated)                               |
| `GET`   | `/v1/farmer/allocations`             | `FARMER` | List own quota offers (private per farmer)                |
| `PATCH` | `/v1/farmer/allocations/:id/respond` | `FARMER` | Confirm quota or report shortfall (triggers re-pooling)   |
| `POST`  | `/v1/buyer/smart-pool-search`        | `BUYER`  | Natural-language search, benchmark check, and pooling     |
| `POST`  | `/v1/buyer/orders`                   | `BUYER`  | Idempotent pre-order checkout from a pooling package      |
| `GET`   | `/v1/buyer/orders`                   | `BUYER`  | List own orders (paginated)                               |
| `GET`   | `/v1/buyer/orders/:id`               | `BUYER`  | Order invoice, anonymized allocations, and re-pooling log |
| `POST`  | `/v1/orders/:id/handover`            | `BUYER`  | Record actual weights and compute exact payouts           |

## Seeded Demo Accounts

All seeded accounts share the password `password123`:

- **Farmer (`frm_kbb_014`):** `asep@petani.agrilink.id`
- **Farmer (`frm_kbb_019`):** `ujang@petani.agrilink.id`
- **Buyer (`byr_bdg_091`):** `sundarasa@buyer.agrilink.id`
- **Buyer (`byr_bdg_095`):** `parahyangan@buyer.agrilink.id`
