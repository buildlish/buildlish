# API Reference

Tedred ERP provides a comprehensive RESTful API that allows you to interact with all system functionality programmatically. The API is designed to be intuitive, well-documented, and follows industry standards.

## 🌐 Base URL

```
http://localhost:3000
```

For production deployments, replace with your actual domain.

## 🔐 Authentication

Tedred ERP supports multiple authentication methods:

### JWT Authentication (Recommended)

```bash
# Login to get JWT token
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@tedred.com", "password": "admin123"}'

# Response
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": { ... },
    "expiresIn": 86400
  }
}

# Use token in subsequent requests
curl -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  http://localhost:3000/api/users
```

### Session Authentication

```bash
# Login with session
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@tedred.com", "password": "admin123"}' \
  -c cookies.txt

# Use session cookie
curl -b cookies.txt http://localhost:3000/api/users
```

### API Key Authentication

```bash
# Use API key
curl -H "X-API-Key: your-api-key" \
  http://localhost:3000/api/users
```

## 📋 Standard Response Format

All API responses follow a consistent format:

### Success Response

```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "timestamp": "2024-01-01T00:00:00.000Z",
    "requestId": "uuid",
    "version": "1.0.0"
  }
}
```

### Error Response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input data",
    "details": [
      {
        "field": "email",
        "message": "Email is required"
      }
    ]
  },
  "meta": {
    "timestamp": "2024-01-01T00:00:00.000Z",
    "requestId": "uuid"
  }
}
```

### Paginated Response

```json
{
  "success": true,
  "data": [ ... ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "pages": 5,
    "hasNext": true,
    "hasPrev": false
  }
}
```

## 🔗 Common Endpoints

### Health Check

```bash
GET /health
```

Returns application health status and basic system information.

### API Information

```bash
GET /api
```

Returns API version and available modules.

## 📊 Query Parameters

### Filtering

Filter results using query parameters:

```bash
# Single filter
GET /api/users?is_active=true

# Multiple filters
GET /api/users?is_active=true&company_id=123

# Complex filters (JSON)
GET /api/users?filter={"name":{"contains":"john"},"age":{"gte":18}}
```

### Sorting

Sort results using the `sort` parameter:

```bash
# Sort by single field
GET /api/users?sort=name

# Sort descending
GET /api/users?sort=-created_at

# Sort by multiple fields
GET /api/users?sort=name,-created_at
```

### Pagination

Control pagination with `page` and `limit`:

```bash
# Default pagination (page 1, 20 items)
GET /api/users

# Custom pagination
GET /api/users?page=2&limit=50

# Get all (use with caution)
GET /api/users?limit=-1
```

### Field Selection

Select specific fields to reduce response size:

```bash
# Select specific fields
GET /api/users?fields=id,name,email

# Exclude specific fields
GET /api/users?exclude=password,created_at
```

### Including Relations

Include related data in the response:

```bash
# Include single relation
GET /api/users?include=company

# Include multiple relations
GET /api/users?include=company,department

# Include nested relations
GET /api/users?include=company.country
```

## ⚡ Real-time Updates

Tedred ERP supports real-time updates via WebSockets:

```javascript
// Connect to WebSocket
const socket = new WebSocket('ws://localhost:3000');

// Subscribe to model changes
socket.send(JSON.stringify({
  type: 'subscribe',
  channel: 'model:User',
  filters: { company_id: 123 }
}));

// Listen for updates
socket.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log('Real-time update:', data);
};
```

## 🚫 Rate Limiting

The API includes rate limiting to prevent abuse:

- **Default**: 100 requests per minute per IP
- **Authenticated**: 1000 requests per minute per user
- **API Keys**: Custom limits per key

Rate limit headers are included in responses:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1640995200
```

## ❌ Error Codes

Common HTTP status codes and their meanings:

| Code | Meaning | Description |
|------|---------|-------------|
| 200 | OK | Request successful |
| 201 | Created | Resource created successfully |
| 400 | Bad Request | Invalid request data |
| 401 | Unauthorized | Authentication required |
| 403 | Forbidden | Access denied |
| 404 | Not Found | Resource not found |
| 409 | Conflict | Resource conflict (duplicate, etc.) |
| 422 | Unprocessable Entity | Validation error |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Server error |

## 📖 API Documentation

Interactive API documentation is available at:

- **Swagger UI**: http://localhost:3000/api-docs
- **ReDoc**: http://localhost:3000/redoc
- **OpenAPI Spec**: http://localhost:3000/openapi.json

## 🧪 Testing the API

### Using cURL

```bash
# Get all users
curl -H "Authorization: Bearer YOUR_TOKEN" \
  "http://localhost:3000/api/users"

# Create a user
curl -X POST \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"John Doe","email":"john@example.com"}' \
  "http://localhost:3000/api/users"

# Update a user
curl -X PUT \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Jane Doe"}' \
  "http://localhost:3000/api/users/123"
```

### Using JavaScript/Fetch

```javascript
// Helper function for API calls
async function apiCall(endpoint, options = {}) {
  const response = await fetch(`http://localhost:3000${endpoint}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`,
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  return response.json();
}

// Get users
const users = await apiCall('/api/users');

// Create user
const newUser = await apiCall('/api/users', {
  method: 'POST',
  body: JSON.stringify({
    name: 'John Doe',
    email: 'john@example.com'
  })
});
```

### Using Python/Requests

```python
import requests

class TedredAPI:
    def __init__(self, base_url, token):
        self.base_url = base_url
        self.headers = {
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json'
        }

    def get(self, endpoint, params=None):
        response = requests.get(
            f'{self.base_url}{endpoint}',
            headers=self.headers,
            params=params
        )
        return response.json()

    def post(self, endpoint, data):
        response = requests.post(
            f'{self.base_url}{endpoint}',
            headers=self.headers,
            json=data
        )
        return response.json()

# Usage
api = TedredAPI('http://localhost:3000', 'your-token')
users = api.get('/api/users', {'is_active': True})
```

## 🔍 Advanced Usage

### Batch Operations

```bash
# Batch create
curl -X POST \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '[
    {"name":"User 1","email":"user1@example.com"},
    {"name":"User 2","email":"user2@example.com"}
  ]' \
  "http://localhost:3000/api/users/batch"

# Batch update
curl -X PUT \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "filter": {"company_id": 123},
    "data": {"is_active": true}
  }' \
  "http://localhost:3000/api/users/batch"
```

### Search

```bash
# Full-text search
GET /api/users/search?q=john&fields=name,email,phone

# Advanced search with filters
GET /api/users/search?q=manager&filter={"department":"sales"}
```

### Aggregations

```bash
# Count users by department
GET /api/users/aggregate?group=department&count=id

# Sum and average
GET /api/orders/aggregate?sum=total_amount&avg=item_count&group=status
```

---

This API reference provides the foundation for interacting with Tedred ERP programmatically. For detailed endpoint documentation, see the specific module API references.