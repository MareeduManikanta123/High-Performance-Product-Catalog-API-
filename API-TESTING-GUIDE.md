# API Testing Guide

## 🚀 Quick Start

Your API is running at: **http://localhost:3001**

All containers are healthy and ready for testing!

---

## 📦 Postman Collection

Import the collection file: `postman/Product-Catalog-API.postman_collection.json`

### How to Import:

1. Open Postman
2. Click **Import** button (top left)
3. Select **Upload Files**
4. Choose `Product-Catalog-API.postman_collection.json`
5. Click **Import**

The collection includes:

- ✅ 25+ pre-configured requests
- ✅ Automated tests for each endpoint
- ✅ Variables for dynamic data (productId)
- ✅ Rate limiting tests
- ✅ Caching performance tests

---

## 🧪 Testing Workflow

### Step 1: Health Checks

```bash
# Full health check
curl http://localhost:3001/health

# Liveness check
curl http://localhost:3001/health/live
```

**Expected Response (200 OK):**

```json
{
  "status": "healthy",
  "timestamp": "2026-02-11T19:20:00.000Z",
  "services": {
    "database": "connected",
    "cache": "connected"
  }
}
```

---

### Step 2: Create Products

#### ✅ Valid Product Creation

```bash
curl -X POST http://localhost:3001/api/products \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Wireless Gaming Mouse",
    "description": "High-precision wireless mouse with RGB lighting",
    "price": 69.99,
    "category": "Electronics",
    "sku": "MOUSE-RGB-001",
    "stock": 100
  }'
```

**Expected Response (201 Created):**

```json
{
  "success": true,
  "message": "Product created successfully",
  "data": {
    "id": "65c9f1a2b3d4e5f6a7b8c9d0",
    "name": "Wireless Gaming Mouse",
    "description": "High-precision wireless mouse with RGB lighting",
    "price": 69.99,
    "category": "Electronics",
    "sku": "MOUSE-RGB-001",
    "stock": 100,
    "createdAt": "2026-02-11T19:20:00.000Z",
    "updatedAt": "2026-02-11T19:20:00.000Z"
  }
}
```

**💡 Save the `id` from the response for subsequent tests!**

#### ❌ Invalid Product (Missing Fields)

```bash
curl -X POST http://localhost:3001/api/products \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Incomplete Product"
  }'
```

**Expected Response (400 Bad Request):**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input data",
    "details": [
      { "field": "price", "message": "Price is required" },
      { "field": "category", "message": "Category is required" },
      { "field": "sku", "message": "SKU is required" },
      { "field": "stock", "message": "Stock is required" }
    ]
  }
}
```

#### ❌ Invalid Price

```bash
curl -X POST http://localhost:3001/api/products \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Invalid Product",
    "price": -10.50,
    "category": "Electronics",
    "sku": "INVALID-001",
    "stock": 10
  }'
```

---

### Step 3: Read Products

#### Get All Products (Default Pagination)

```bash
curl http://localhost:3001/api/products
```

**Expected Response (200 OK):**

```json
{
  "success": true,
  "message": "Products retrieved successfully",
  "data": {
    "products": [
      { "id": "...", "name": "...", "price": 69.99, ... }
    ],
    "total": 12,
    "page": 1,
    "limit": 10,
    "totalPages": 2,
    "hasNext": true,
    "hasPrev": false
  }
}
```

#### Custom Pagination

```bash
# Get page 2 with 5 items per page
curl "http://localhost:3001/api/products?page=2&limit=5"
```

#### Get Single Product by ID

```bash
# Replace {id} with actual product ID
curl http://localhost:3001/api/products/{id}
```

**Example:**

```bash
curl http://localhost:3001/api/products/65c9f1a2b3d4e5f6a7b8c9d0
```

#### Test Caching (Compare Response Times)

```bash
# First request (cache MISS - slower)
time curl http://localhost:3001/api/products

# Second request within 60 seconds (cache HIT - faster)
time curl http://localhost:3001/api/products
```

**🔍 Look for significant speed improvement on second request!**

---

### Step 4: Update Products

#### ✅ Valid Update

```bash
# Replace {id} with actual product ID
curl -X PUT http://localhost:3001/api/products/{id} \
  -H "Content-Type: application/json" \
  -d '{
    "price": 79.99,
    "stock": 85,
    "description": "Updated description with new features"
  }'
```

**Expected Response (200 OK):**

```json
{
  "success": true,
  "message": "Product updated successfully",
  "data": {
    "id": "65c9f1a2b3d4e5f6a7b8c9d0",
    "name": "Wireless Gaming Mouse",
    "price": 79.99,
    "stock": 85,
    "description": "Updated description with new features",
    ...
  }
}
```

#### ❌ Invalid Update

```bash
curl -X PUT http://localhost:3001/api/products/{id} \
  -H "Content-Type: application/json" \
  -d '{
    "price": -50,
    "stock": -10
  }'
```

---

### Step 5: Delete Products

```bash
# Replace {id} with actual product ID
curl -X DELETE http://localhost:3001/api/products/{id}
```

**Expected Response (204 No Content):**

- Empty body
- Status code: 204

---

## 🔥 Advanced Testing Scenarios

### Test Rate Limiting

Create a script to send 101 requests rapidly:

**PowerShell:**

```powershell
# Send 101 requests quickly
for ($i = 1; $i -le 101; $i++) {
    Write-Host "Request $i" -NoNewline
    $response = Invoke-WebRequest -Uri http://localhost:3001/api/products -Method GET
    Write-Host " - Status: $($response.StatusCode)"

    # Check headers
    if ($i -eq 1) {
        Write-Host "Rate Limit: $($response.Headers['X-RateLimit-Limit'])"
        Write-Host "Rate Remaining: $($response.Headers['X-RateLimit-Remaining'])"
    }

    if ($response.StatusCode -eq 429) {
        Write-Host "Rate limit exceeded at request $i!" -ForegroundColor Red
        Write-Host "Retry-After: $($response.Headers['Retry-After']) seconds"
        break
    }
}
```

**Expected Behavior:**

- First 100 requests: **200 OK**
- Request 101: **429 Too Many Requests**
- Headers include:
  - `X-RateLimit-Limit: 100`
  - `X-RateLimit-Remaining: 0`
  - `Retry-After: {seconds}`

### Test Cache Invalidation

```bash
# 1. Get all products (cache it)
curl http://localhost:3001/api/products

# 2. Create a new product (invalidates cache)
curl -X POST http://localhost:3001/api/products \
  -H "Content-Type: application/json" \
  -d '{
    "name": "New Product",
    "price": 49.99,
    "category": "Test",
    "sku": "CACHE-TEST-001",
    "stock": 10
  }'

# 3. Get all products again (cache MISS - will query database)
curl http://localhost:3001/api/products

# 4. Get all products once more (cache HIT - faster)
curl http://localhost:3001/api/products
```

### Test Individual Product Caching

```bash
# Get product by ID (first time - cache MISS)
curl http://localhost:3001/api/products/{id}

# Get same product (cache HIT - faster)
curl http://localhost:3001/api/products/{id}

# Update the product (invalidates cache)
curl -X PUT http://localhost:3001/api/products/{id} \
  -H "Content-Type: application/json" \
  -d '{"price": 99.99}'

# Get product again (cache MISS after update)
curl http://localhost:3001/api/products/{id}
```

---

## 📊 Rate Limit Headers

Every response includes rate limit information:

```
X-RateLimit-Limit: 100              # Maximum requests per window
X-RateLimit-Remaining: 95           # Remaining requests
X-RateLimit-Reset: 1707674400       # Unix timestamp when limit resets
```

When rate limited (429 response):

```
Retry-After: 45                     # Seconds to wait before retry
```

---

## 🎯 Testing Checklist

### Basic Functionality

- [ ] Health check returns 200
- [ ] Create product with valid data returns 201
- [ ] Create product with invalid data returns 400
- [ ] Get all products returns 200 with pagination
- [ ] Get single product returns 200
- [ ] Update product returns 200
- [ ] Delete product returns 204
- [ ] Non-existent resources return 404
- [ ] Invalid IDs return 400

### Caching

- [ ] Second request is faster than first (cache hit)
- [ ] Cache expires after 60 seconds
- [ ] Create invalidates list caches
- [ ] Update invalidates product and list caches
- [ ] Delete invalidates product and list caches

### Rate Limiting

- [ ] Rate limit headers present in all responses
- [ ] 101st request within 1 minute returns 429
- [ ] 429 response includes Retry-After header
- [ ] Rate limit resets after window expires

### Validation

- [ ] Missing required fields return 400
- [ ] Negative prices return 400
- [ ] Negative stock returns 400
- [ ] Invalid ObjectId format returns 400
- [ ] Duplicate SKU returns 409

---

## 🐛 Common Issues

### 1. Connection Refused

```
Error: connect ECONNREFUSED 127.0.0.1:3001
```

**Solution:** Check if containers are running: `docker ps`

### 2. 503 Service Unavailable

**Cause:** MongoDB or Redis not ready
**Solution:** Wait for health checks to pass: `docker ps` (check STATUS)

### 3. 409 Conflict on Create

**Cause:** Duplicate SKU
**Solution:** Use unique SKU for each product

---

## 📈 Performance Expectations

- **Cached GET requests:** < 50ms
- **Uncached GET requests:** < 200ms
- **POST/PUT/DELETE:** < 150ms
- **Rate limit check overhead:** < 5ms

---

## 🔍 Monitoring Logs

Watch real-time logs:

```bash
# All services
docker-compose logs -f

# API only
docker-compose logs -f app

# Last 50 lines
docker-compose logs --tail=50 app
```

---

## 📝 Sample Test Sequence

Run this complete test flow:

```bash
# 1. Health check
curl http://localhost:3001/health

# 2. Get initial products (seeded data)
curl http://localhost:3001/api/products

# 3. Create new product
curl -X POST http://localhost:3001/api/products \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Mouse","price":59.99,"category":"Electronics","sku":"TEST-001","stock":50}'

# 4. Get products again (should include new product)
curl http://localhost:3001/api/products

# 5. Update product (use ID from step 3)
curl -X PUT http://localhost:3001/api/products/{id} \
  -H "Content-Type: application/json" \
  -d '{"price":49.99,"stock":40}'

# 6. Get product by ID
curl http://localhost:3001/api/products/{id}

# 7. Delete product
curl -X DELETE http://localhost:3001/api/products/{id}

# 8. Verify deletion (should return 404)
curl http://localhost:3001/api/products/{id}
```

---

## ✅ Success Criteria

Your API is working correctly if:

1. ✅ All CRUD operations return correct status codes
2. ✅ Validation errors return detailed messages
3. ✅ Second requests are noticeably faster (caching works)
4. ✅ Request 101 returns 429 (rate limiting works)
5. ✅ Cache invalidates on CREATE/UPDATE/DELETE
6. ✅ All responses include rate limit headers
7. ✅ Health checks return "healthy" status

---

Happy Testing! 🎉
