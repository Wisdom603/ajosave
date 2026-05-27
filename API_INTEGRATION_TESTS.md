# API Integration Tests

This document describes the API integration testing infrastructure for the Ajosave API routes.

## Overview

The integration tests use Jest with supertest to test all `/api/v1` routes with a real test database. This ensures that:

- All CRUD operations work correctly with actual database transactions
- Authentication and authorization are properly enforced
- Input validation and error handling work as expected
- Rate limiting functions correctly
- Database seeding and cleanup work between tests

## Test Structure

```
src/__tests__/
├── integration/
│   ├── circles.test.ts              # Tests for circle CRUD operations
│   ├── auth-protected-routes.test.ts # Tests for auth-protected endpoints
│   └── auth.test.ts                 # Tests for authentication endpoints
├── helpers/
│   ├── test-db.ts                   # Database setup/teardown utilities
│   └── test-utils.ts                # Common test utilities and fixtures
```

## Setup

### Prerequisites

- PostgreSQL 16+ installed and running
- Node.js 20+
- npm dependencies installed (`npm install`)

### Environment Variables

Create or ensure the following environment variables are set:

```bash
# Test database connection
TEST_DATABASE_URL=postgresql://test:test@localhost:5432/ajosave_test

# Also required for the Next.js app initialization
NODE_ENV=test
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXTAUTH_SECRET=test-secret
DATABASE_URL=postgresql://test:test@localhost:5432/ajosave_test
```

### Database Setup

1. **Create test database:**
   ```bash
   createdb -U postgres ajosave_test
   ```

2. **Grant permissions (if needed):**
   ```bash
   psql -U postgres -c "CREATE USER test WITH PASSWORD 'test';"
   psql -U postgres -c "ALTER USER test CREATEDB;"
   psql -U postgres -d ajosave_test -c "GRANT ALL PRIVILEGES ON DATABASE ajosave_test TO test;"
   ```

## Running Tests

### Run all API integration tests:
```bash
npm run test:api
```

### Run API tests in watch mode:
```bash
npm run test:api:watch
```

### Run tests with coverage:
```bash
npm run test:api -- --coverage
```

### Run a specific test file:
```bash
npm run test:api -- circles.test.ts
```

### Run tests matching a pattern:
```bash
npm run test:api -- --testNamePattern="CRUD"
```

### Run all tests (unit + integration):
```bash
npm run test:all
```

## Test Database Lifecycle

Each test file has the following lifecycle:

1. **Before all tests:** Database is initialized with migrations
2. **Before each test:** Test data is seeded
3. **After each test:** Database is cleaned up (all data deleted)
4. **After all tests:** Database connection is closed

This ensures tests are isolated and don't affect each other.

## Test Coverage

### CRUD Operations
- ✅ GET /api/v1/circles (list with filters)
- ✅ POST /api/v1/circles (create new circle)
- ✅ GET /api/v1/circles/[id] (get single circle)
- ✅ POST /api/v1/circles/[id]/join (add member)

### Auth-Protected Operations
- ✅ POST /api/v1/circles/[id]/leave (remove member)
- ✅ POST /api/v1/circles/[id]/contribute (make contribution)
- ✅ POST /api/v1/circles/[id]/shuffle (shuffle for payout)
- ✅ GET /api/v1/circles/[id]/payouts (get payouts)
- ✅ GET /api/v1/circles/[id]/disputes (list disputes)
- ✅ POST /api/v1/circles/[id]/disputes (create dispute)

### Authentication Routes
- ✅ POST /api/v1/auth/send-otp (send verification code)
- ✅ POST /api/v1/auth/verify-otp (verify and create session)
- ✅ GET /api/v1/auth/session (get current session)
- ✅ POST /api/v1/auth/logout (clear session)
- ✅ POST /api/v1/auth/refresh-token (refresh JWT)

### Test Scenarios
- ✅ Unauthenticated requests to auth-required endpoints
- ✅ Valid and invalid data validation
- ✅ Rate limiting enforcement
- ✅ Authorization checks
- ✅ Not found (404) handling
- ✅ Duplicate operation detection
- ✅ Database state persistence

## Writing New Tests

### Basic Test Template

```typescript
import { testQuery, cleanupTestDb } from "../../helpers/test-db";
import { createMockRequest, testUsers, generateTestToken } from "../../helpers/test-utils";

describe("API: New Feature", () => {
  beforeEach(async () => {
    await cleanupTestDb();
    await seedTestData();
  });

  it("should do something", async () => {
    const token = generateTestToken(testUsers.admin.id);
    const request = createMockRequest("POST", "http://localhost:3000/api/v1/endpoint", {
      token,
      body: { /* ... */ },
    });

    expect(request.method).toBe("POST");
  });
});

async function seedTestData(): Promise<void> {
  // Insert test data
  await testQuery(
    "INSERT INTO table_name (col1, col2) VALUES ($1, $2)",
    [value1, value2]
  );
}
```

### Available Test Helpers

#### Database Operations
```typescript
import { testQuery, cleanupTestDb, seedTestDb } from "../../helpers/test-db";

// Execute a query
const { rows, rowCount } = await testQuery(
  "SELECT * FROM users WHERE id = $1",
  [userId]
);

// Clean up database
await cleanupTestDb();

// Seed with custom function
await seedTestDb(async (query) => {
  await query("INSERT ...", [...]);
});
```

#### Request Helpers
```typescript
import { 
  createMockRequest, 
  createMockContext,
  testUsers, 
  generateTestToken 
} from "../../helpers/test-utils";

// Create a request
const request = createMockRequest("GET", url, {
  token: "jwt-token",
  headers: { "X-Custom": "value" },
  body: { /* ... */ },
});

// Create route context
const context = createMockContext({ id: "123" });

// Use test fixtures
const userId = testUsers.admin.id;
const email = testUsers.member1.email;
```

## CI/CD Integration

The API integration tests run automatically on:

- Every push to `main` and `develop` branches
- Every pull request to `main` and `develop` branches

### CI Configuration

Tests run in GitHub Actions with:
- PostgreSQL 16 service container
- Node.js 20
- Full test database setup and migrations
- Coverage uploaded to Codecov

Check `.github/workflows/ci.yml` for the complete configuration.

## Troubleshooting

### Connection Refused
```
Error: connect ECONNREFUSED 127.0.0.1:5432
```
**Solution:** Ensure PostgreSQL is running:
```bash
# macOS
brew services start postgresql

# Linux
sudo service postgresql start

# Docker
docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=test postgres:16
```

### Test Database Already Exists
```bash
# Drop and recreate
dropdb -U postgres ajosave_test
createdb -U postgres ajosave_test
```

### Connection Pool Timeout
If tests timeout waiting for database connections:
1. Ensure only one test process runs at a time
2. Check for stale connections: `ps aux | grep psql`
3. Increase pool size in `jest.setup.api.ts`

### Tests Timeout on CI

If tests timeout on GitHub Actions:
1. Increase timeout in test file:
   ```typescript
   jest.setTimeout(30000); // 30 seconds
   ```
2. Check CI logs for database initialization delays
3. Ensure migrations don't have long-running operations

## Best Practices

1. **Use transactions for test isolation:**
   - Database is cleaned after each test
   - Use deterministic IDs for test data

2. **Mock external services:**
   - Auth service mocking in headers
   - Payment gateway calls
   - SMS/Email sending

3. **Keep tests focused:**
   - One scenario per test
   - Use descriptive test names
   - Avoid interdependent tests

4. **Seed efficiently:**
   - Only seed required data
   - Use batch inserts where possible
   - Clean up after each test

5. **Monitor performance:**
   - Track test execution time
   - Watch for database query issues
   - Profile slow tests

## Coverage Goals

- **Line Coverage:** 80%+ of API routes
- **Branch Coverage:** 75%+ of conditional paths
- **Function Coverage:** 80%+ of endpoint handlers

Current coverage can be viewed in `coverage/lcov-report/index.html` after running tests with `--coverage`.

## Related Documents

- [API Routes Documentation](../README.md)
- [Database Schema](../docs/schema.sql)
- [Migration Guide](../docs/migrations.md)
- [Jest Configuration](../jest.config.js)

## Support

For issues or questions about the integration tests:

1. Check this documentation
2. Review existing test examples
3. Open an issue on GitHub with:
   - Test name and file
   - Error message and stack trace
   - Steps to reproduce
   - Environment information
