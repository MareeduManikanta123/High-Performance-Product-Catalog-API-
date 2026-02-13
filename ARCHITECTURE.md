# Architecture Documentation

## Overview

The High-Performance Product Catalog API is designed with a layered architecture that promotes separation of concerns, maintainability, and scalability. This document explains the key architectural decisions, particularly around caching and rate limiting.

## System Architecture

```
                                    ┌─────────────────┐
                                    │    Internet     │
                                    └────────┬────────┘
                                             │
                                             ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                              Docker Network                                 │
│                                                                            │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                        API Container (Node.js)                        │  │
│  │                                                                       │  │
│  │  ┌─────────────┐   ┌──────────────┐   ┌───────────────────────────┐  │  │
│  │  │   Helmet    │───│    CORS      │───│     Morgan Logging        │  │  │
│  │  │  (Security) │   │  (Cross-     │   │     (Request logs)        │  │  │
│  │  └─────────────┘   │   Origin)    │   └───────────────────────────┘  │  │
│  │                    └──────────────┘                                   │  │
│  │                           │                                           │  │
│  │                           ▼                                           │  │
│  │  ┌────────────────────────────────────────────────────────────────┐  │  │
│  │  │                   RATE LIMITER MIDDLEWARE                       │  │  │
│  │  │  • Fixed Window Counter Algorithm                               │  │  │
│  │  │  • 100 requests per minute per IP                               │  │  │
│  │  │  • Returns 429 with Retry-After header when exceeded            │  │  │
│  │  │  • Tracks: rate_limit:{ip} in Redis                            │  │  │
│  │  └────────────────────────────────────────────────────────────────┘  │  │
│  │                           │                                           │  │
│  │                           ▼                                           │  │
│  │  ┌────────────────────────────────────────────────────────────────┐  │  │
│  │  │                   VALIDATION MIDDLEWARE                         │  │  │
│  │  │  • express-validator for input validation                       │  │  │
│  │  │  • MongoDB ObjectId validation                                  │  │  │
│  │  │  • Returns 400 with detailed error messages                     │  │  │
│  │  └────────────────────────────────────────────────────────────────┘  │  │
│  │                           │                                           │  │
│  │                           ▼                                           │  │
│  │  ┌────────────────────────────────────────────────────────────────┐  │  │
│  │  │                      CONTROLLER LAYER                           │  │  │
│  │  │  • Handles HTTP request/response                                │  │  │
│  │  │  • Calls service layer methods                                  │  │  │
│  │  │  • Formats API responses                                        │  │  │
│  │  └────────────────────────────────────────────────────────────────┘  │  │
│  │                           │                                           │  │
│  │                           ▼                                           │  │
│  │  ┌────────────────────────────────────────────────────────────────┐  │  │
│  │  │                       SERVICE LAYER                             │  │  │
│  │  │  ┌─────────────────────────┐  ┌────────────────────────────┐   │  │  │
│  │  │  │    Product Service      │  │      Cache Service         │   │  │  │
│  │  │  │  • Business logic       │  │  • get/set/del operations  │   │  │  │
│  │  │  │  • Cache coordination   │  │  • Key generation          │   │  │  │
│  │  │  │  • Data transformation  │  │  • Pattern deletion        │   │  │  │
│  │  │  └─────────────────────────┘  └────────────────────────────┘   │  │  │
│  │  └────────────────────────────────────────────────────────────────┘  │  │
│  │                           │                                           │  │
│  │  ┌────────────────────────────────────────────────────────────────┐  │  │
│  │  │                  ERROR HANDLER MIDDLEWARE                       │  │  │
│  │  │  • Catches all unhandled errors                                 │  │  │
│  │  │  • Standardizes error responses                                 │  │  │
│  │  │  • Handles MongoDB-specific errors                              │  │  │
│  │  └────────────────────────────────────────────────────────────────┘  │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│              │                                     │                       │
│              ▼                                     ▼                       │
│  ┌────────────────────────┐           ┌────────────────────────┐          │
│  │   MongoDB Container    │           │    Redis Container     │          │
│  │                        │           │                        │          │
│  │  • Product storage     │           │  • Request cache       │          │
│  │  • Persistent volume   │           │  • Rate limit counters │          │
│  │  • Indexes for perf    │           │  • Persistent volume   │          │
│  └────────────────────────┘           └────────────────────────┘          │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

## Caching Strategy

### Design Goals

1. **Reduce Database Load**: Minimize MongoDB queries for frequently accessed data
2. **Improve Response Time**: Sub-200ms response times for cached endpoints
3. **Maintain Data Consistency**: Ensure cache reflects current database state
4. **Graceful Degradation**: API remains functional if Redis is unavailable

### Cache Key Strategy

```
Product Cache Keys:
├── products:id:{productId}           # Single product
└── products:all:page:{n}:limit:{m}   # Paginated list

Rate Limit Keys:
└── rate_limit:{ip_address}           # Request counter
```

### Cache Flow

#### Read Operations (GET)

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Request   │───▶│    Check    │───▶│   Cache     │───▶│   Return    │
│   Received  │    │    Cache    │    │    Hit?     │    │   Cached    │
└─────────────┘    └─────────────┘    └──────┬──────┘    │   Response  │
                                             │           └─────────────┘
                                             │ No
                                             ▼
                                      ┌─────────────┐    ┌─────────────┐
                                      │   Query     │───▶│   Cache     │
                                      │   MongoDB   │    │   Result    │
                                      └─────────────┘    └──────┬──────┘
                                                                │
                                                                ▼
                                                         ┌─────────────┐
                                                         │   Return    │
                                                         │   Response  │
                                                         └─────────────┘
```

#### Write Operations (POST/PUT/DELETE)

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Request   │───▶│   Update    │───▶│  Invalidate │───▶│   Return    │
│   Received  │    │   MongoDB   │    │    Cache    │    │   Response  │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
```

### Cache Invalidation Strategy

| Operation                  | Invalidation Scope                                |
| -------------------------- | ------------------------------------------------- |
| `POST /api/products`       | All paginated list caches (`products:all:*`)      |
| `PUT /api/products/:id`    | Specific product (`products:id:{id}`) + All lists |
| `DELETE /api/products/:id` | Specific product (`products:id:{id}`) + All lists |

**Rationale**: We chose to invalidate all list caches on any modification because:

1. Products might appear on multiple pages depending on sorting
2. Total count changes affect pagination
3. Simplicity outweighs the cost of cache misses

For systems with high write volume, consider:

- Invalidating only affected pages
- Using cache tags for selective invalidation
- Implementing write-through caching

### TTL Configuration

- **Default TTL**: 60 seconds
- **Rationale**: Balance between data freshness and cache efficiency
- **Configurable**: Via `CACHE_TTL` environment variable

## Rate Limiting Strategy

### Design Goals

1. **Prevent Abuse**: Protect API from excessive requests
2. **Fair Usage**: Ensure equitable access for all clients
3. **Distributed Counting**: Support multi-instance deployments
4. **Informative Responses**: Help clients understand limits

### Algorithm: Fixed Window Counter

```
Window: |-------- 60 seconds --------|-------- 60 seconds --------|
        |   Request 1, 2, 3... 100   |   Window resets to 0       |
        |   Request 101 = 429 Error  |   New requests allowed     |
```

**Why Fixed Window?**

- Simple to implement and understand
- Low memory footprint (one counter per IP)
- Atomic operations in Redis (INCR)
- Acceptable for most use cases

**Trade-offs**:

- Burst traffic at window boundaries
- For stricter control, consider sliding window log

### Implementation Details

```javascript
// Redis Operations per Request
INCR rate_limit:{ip}           // Increment counter
TTL rate_limit:{ip}            // Check remaining time
EXPIRE rate_limit:{ip} 60      // Set expiration (if new key)
```

### Response Headers

```http
X-RateLimit-Limit: 100        # Maximum requests per window
X-RateLimit-Remaining: 75     # Requests remaining in window
X-RateLimit-Reset: 1707648600 # Unix timestamp when window resets
Retry-After: 45               # Seconds until retry (only on 429)
```

### Rate Limit Response

```json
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

## Data Flow Examples

### Scenario 1: First Request for Product List

```
1. Client → GET /api/products?page=1&limit=10
2. Rate Limiter → Check rate_limit:192.168.1.1 (Count: 0 → 1) ✓
3. Validation → Validate page & limit parameters ✓
4. Controller → productService.getProducts(1, 10)
5. Service → cacheService.get("products:all:page:1:limit:10")
6. Cache → MISS (null)
7. Service → Product.find().skip(0).limit(10)
8. MongoDB → Returns 10 products
9. Service → cacheService.set("products:all:page:1:limit:10", data, 60)
10. Redis → SET with 60s TTL
11. Controller → Return response with products
12. Client ← 200 OK with products array
```

### Scenario 2: Cached Request

```
1. Client → GET /api/products?page=1&limit=10
2. Rate Limiter → Check rate_limit:192.168.1.1 (Count: 1 → 2) ✓
3. Validation → ✓
4. Controller → productService.getProducts(1, 10)
5. Service → cacheService.get("products:all:page:1:limit:10")
6. Cache → HIT (cached data)
7. Controller → Return cached response
8. Client ← 200 OK with products array (faster!)
```

### Scenario 3: Product Update with Cache Invalidation

```
1. Client → PUT /api/products/123 { price: 99.99 }
2. Rate Limiter → ✓
3. Validation → ✓
4. Controller → productService.updateProduct("123", { price: 99.99 })
5. Service → Product.findByIdAndUpdate("123", ...)
6. MongoDB → Updated product
7. Service → cacheService.invalidateProduct("123")
8. Cache → DEL "products:id:123"
9. Cache → SCAN & DEL "products:all:*"
10. Controller → Return updated product
11. Client ← 200 OK with updated product
```

## Scalability Considerations

### Horizontal Scaling

The architecture supports multiple API instances because:

- Redis stores all shared state (cache, rate limits)
- MongoDB handles concurrent connections
- No in-memory state in API containers

```
                    ┌──────────────────┐
                    │   Load Balancer  │
                    └────────┬─────────┘
            ┌────────────────┼────────────────┐
            ▼                ▼                ▼
    ┌───────────────┐ ┌───────────────┐ ┌───────────────┐
    │   API Pod 1   │ │   API Pod 2   │ │   API Pod 3   │
    └───────┬───────┘ └───────┬───────┘ └───────┬───────┘
            │                 │                 │
            └─────────────────┼─────────────────┘
                              │
            ┌─────────────────┼─────────────────┐
            ▼                                   ▼
    ┌───────────────┐                   ┌───────────────┐
    │    MongoDB    │                   │     Redis     │
    │   (Shared)    │                   │   (Shared)    │
    └───────────────┘                   └───────────────┘
```

### Performance Benchmarks

| Endpoint              | Without Cache | With Cache |
| --------------------- | ------------- | ---------- |
| GET /api/products     | ~50-100ms     | ~5-20ms    |
| GET /api/products/:id | ~20-50ms      | ~5-15ms    |

### Future Improvements

1. **Redis Cluster**: For high availability
2. **Read Replicas**: MongoDB read replicas for scaling reads
3. **Sliding Window Rate Limiting**: More accurate rate limiting
4. **Cache Warming**: Pre-populate cache on startup
5. **Circuit Breaker**: Handle MongoDB/Redis failures gracefully

## Security Considerations

1. **Helmet.js**: HTTP security headers
2. **Rate Limiting**: DoS protection
3. **Input Validation**: Prevent injection attacks
4. **Non-root Container**: Principle of least privilege
5. **Environment Variables**: No hardcoded secrets

## Monitoring & Observability

### Health Endpoints

- `GET /health` - Full health check with dependency status
- `GET /health/live` - Liveness probe (is app running?)
- `GET /health/ready` - Readiness probe (can serve traffic?)

### Logging

- Winston logger with structured output
- Morgan for HTTP request logging
- Log levels configurable via `LOG_LEVEL`

### Metrics to Monitor

- Cache hit/miss ratio
- Rate limit violations per IP
- Response times (P50, P95, P99)
- Error rates by type
- MongoDB query performance
- Redis memory usage
