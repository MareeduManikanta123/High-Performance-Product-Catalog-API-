# High-Performance Product Catalog API

A robust and high-performance backend API for managing a product catalog, featuring Redis caching for efficient data retrieval and granular rate limiting for API protection.

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [API Endpoints](#api-endpoints)
- [Caching Strategy](#caching-strategy)
- [Rate Limiting](#rate-limiting)
- [Testing](#testing)
- [Project Structure](#project-structure)
- [Error Handling](#error-handling)

## Features

- **RESTful API** for product CRUD operations
- **Redis Caching** with 60-second TTL for GET requests
- **Automatic Cache Invalidation** on data modifications
- **IP-based Rate Limiting** (100 requests/minute per IP)
- **Input Validation** with detailed error messages
- **Docker Containerization** with one-command setup
- **Health Check Endpoints** for monitoring
- **Automatic Database Seeding** with 12 sample products
- **Comprehensive Test Suite** (unit and integration tests)

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Client Request                           │
└─────────────────────────┬───────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Express Application                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │   Helmet    │  │    CORS     │  │    Morgan Logging       │  │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
│                          │                                      │
│                          ▼                                      │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                  Rate Limiter Middleware                  │   │
│  │           (Redis-based, 100 req/min per IP)              │   │
│  └──────────────────────────────────────────────────────────┘   │
│                          │                                      │
│                          ▼                                      │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                  Validation Middleware                    │   │
│  └──────────────────────────────────────────────────────────┘   │
│                          │                                      │
│                          ▼                                      │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                      Controllers                          │   │
│  └──────────────────────────────────────────────────────────┘   │
│                          │                                      │
│                          ▼                                      │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                       Services                            │   │
│  │  ┌─────────────────┐      ┌──────────────────────────┐   │   │
│  │  │ Product Service │◄────►│     Cache Service        │   │   │
│  │  └────────┬────────┘      └────────────┬─────────────┘   │   │
│  └───────────┼────────────────────────────┼─────────────────┘   │
│              │                            │                     │
└──────────────┼────────────────────────────┼─────────────────────┘
               │                            │
               ▼                            ▼
      ┌────────────────┐           ┌────────────────┐
      │    MongoDB     │           │     Redis      │
      │   (Database)   │           │    (Cache)     │
      └────────────────┘           └────────────────┘
```

## Prerequisites

- [Docker](https://www.docker.com/get-started) (version 20.10+)
- [Docker Compose](https://docs.docker.com/compose/install/) (version 2.0+)

For local development without Docker:

- Node.js (version 18+)
- MongoDB (version 7.0+)
- Redis (version 7.0+)

## Quick Start

### Using Docker Compose (Recommended)

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd high-performance-product-catalog-api
   ```

2. **Create environment file**

   ```bash
   cp .env.example .env
   ```

3. **Start all services**

   ```bash
   docker-compose up --build
   ```

4. **Verify the application is running**
   ```bash
   curl http://localhost:3000/health
   ```

The API will be available at `http://localhost:3000`.

### Local Development

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Start MongoDB and Redis** (or use Docker for just these services)

   ```bash
   docker-compose up mongo redis -d
   ```

3. **Create environment file and configure**

   ```bash
   cp .env.example .env
   # Edit .env with your local settings
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

## Configuration

All configuration is done through environment variables. See `.env.example` for all available options.

| Variable                  | Description                      | Default                                     |
| ------------------------- | -------------------------------- | ------------------------------------------- |
| `PORT`                    | Server port                      | `3000`                                      |
| `NODE_ENV`                | Environment mode                 | `development`                               |
| `MONGO_URI`               | MongoDB connection string        | `mongodb://localhost:27017/product_catalog` |
| `REDIS_HOST`              | Redis server host                | `localhost`                                 |
| `REDIS_PORT`              | Redis server port                | `6379`                                      |
| `CACHE_TTL`               | Cache time-to-live (seconds)     | `60`                                        |
| `RATE_LIMIT_WINDOW_MS`    | Rate limit window (milliseconds) | `60000`                                     |
| `RATE_LIMIT_MAX_REQUESTS` | Max requests per window          | `100`                                       |
| `LOG_LEVEL`               | Logging level                    | `info`                                      |

## API Endpoints

### Products

#### Create Product

```http
POST /api/products
Content-Type: application/json

{
  "name": "Wireless Headphones",
  "description": "High-quality wireless headphones",
  "price": 199.99,
  "category": "Electronics",
  "sku": "ELEC-WH-001",
  "stock": 100
}
```

**Response:** `201 Created`

```json
{
  "success": true,
  "data": {
    "id": "65a1b2c3d4e5f6g7h8i9j0k1",
    "name": "Wireless Headphones",
    "description": "High-quality wireless headphones",
    "price": 199.99,
    "category": "Electronics",
    "sku": "ELEC-WH-001",
    "stock": 100,
    "createdAt": "2026-02-11T10:30:00.000Z",
    "updatedAt": "2026-02-11T10:30:00.000Z"
  }
}
```

#### Get All Products (Paginated)

```http
GET /api/products?page=1&limit=10
```

**Response:** `200 OK`

```json
{
  "success": true,
  "data": {
    "products": [...],
    "total": 50,
    "page": 1,
    "limit": 10,
    "totalPages": 5
  }
}
```

#### Get Product by ID

```http
GET /api/products/:id
```

**Response:** `200 OK`

```json
{
  "success": true,
  "data": {
    "id": "65a1b2c3d4e5f6g7h8i9j0k1",
    "name": "Wireless Headphones",
    ...
  }
}
```

#### Update Product

```http
PUT /api/products/:id
Content-Type: application/json

{
  "price": 179.99,
  "stock": 150
}
```

**Response:** `200 OK`

#### Delete Product

```http
DELETE /api/products/:id
```

**Response:** `204 No Content`

### Health Check

```http
GET /health
```

**Response:** `200 OK`

```json
{
  "status": "healthy",
  "timestamp": "2026-02-11T10:30:00.000Z",
  "uptime": 12345.67,
  "services": {
    "mongodb": { "status": "connected" },
    "redis": { "status": "connected" }
  }
}
```

## Caching Strategy

### Cache Keys

- **Single Product:** `products:id:{productId}`
- **Product List:** `products:all:page:{page}:limit:{limit}`

### Cache Behavior

- **TTL:** 60 seconds (configurable via `CACHE_TTL`)
- **GET endpoints:** Cache on first request, return cached data on subsequent requests
- **Cache hits:** Significantly faster response times (~200ms or less)

### Cache Invalidation

Cache is automatically invalidated when:

- **POST** (Create): All list caches are cleared
- **PUT** (Update): Specific product cache + all list caches are cleared
- **DELETE**: Specific product cache + all list caches are cleared

```
Create Product → Invalidate: products:all:*
Update Product → Invalidate: products:id:{id} + products:all:*
Delete Product → Invalidate: products:id:{id} + products:all:*
```

## Rate Limiting

### Implementation

- **Algorithm:** Fixed Window Counter
- **Storage:** Redis
- **Scope:** Per IP address

### Configuration

- **Window:** 1 minute (60,000 ms)
- **Limit:** 100 requests per window

### Response Headers

Every response includes:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1707648600
```

### Rate Limit Exceeded Response

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 45

{
  "success": false,
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many requests. Please try again later.",
    "retryAfter": 45,
    "limit": 100,
    "windowMs": 60000
  }
}
```

## Testing

### Run All Tests

```bash
npm test
```

### Run Unit Tests Only

```bash
npm run test:unit
```

### Run Integration Tests Only

```bash
# Requires MongoDB and Redis running
npm run test:integration
```

### Test Coverage

```bash
npm test -- --coverage
```

## Project Structure

```
├── src/
│   ├── config/
│   │   ├── index.js          # Configuration management
│   │   ├── database.js       # MongoDB connection
│   │   └── redis.js          # Redis connection
│   ├── controllers/
│   │   └── productController.js
│   ├── middlewares/
│   │   ├── rateLimiter.js    # Rate limiting middleware
│   │   ├── validation.js     # Input validation
│   │   └── errorHandler.js   # Error handling
│   ├── models/
│   │   └── Product.js        # Mongoose model
│   ├── routes/
│   │   ├── productRoutes.js
│   │   └── healthRoutes.js
│   ├── services/
│   │   ├── productService.js # Business logic
│   │   └── cacheService.js   # Cache operations
│   ├── utils/
│   │   ├── logger.js         # Winston logger
│   │   └── seeder.js         # Database seeder
│   ├── app.js                # Express app setup
│   └── server.js             # Server entry point
├── tests/
│   ├── unit/                 # Unit tests
│   └── integration/          # Integration tests
├── docker-compose.yml
├── Dockerfile
├── .env.example
└── README.md
```

## Error Handling

### Standard Error Response Format

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {} // Optional additional details
  }
}
```

### Error Codes

| Code                  | Status | Description                     |
| --------------------- | ------ | ------------------------------- |
| `VALIDATION_ERROR`    | 400    | Invalid input data              |
| `INVALID_ID`          | 400    | Invalid MongoDB ObjectId        |
| `NOT_FOUND`           | 404    | Resource not found              |
| `CONFLICT`            | 409    | Duplicate resource (e.g., SKU)  |
| `RATE_LIMIT_EXCEEDED` | 429    | Too many requests               |
| `INTERNAL_ERROR`      | 500    | Internal server error           |
| `SERVICE_UNAVAILABLE` | 503    | Service temporarily unavailable |

## License

MIT License
