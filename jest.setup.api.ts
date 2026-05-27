/**
 * Jest setup for API integration tests
 * Runs before all API tests and handles database setup/teardown
 */
import { initializeTestDb, cleanupTestDb, closeTestDb } from "../src/__tests__/helpers/test-db";

// Set test environment flag
process.env.NODE_ENV = "test";
process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";

// Global setup - runs once before all tests
beforeAll(async () => {
  console.log("\n=== Starting API Integration Tests ===");
  try {
    await initializeTestDb();
  } catch (error) {
    console.error("Failed to initialize test database:", error);
    process.exit(1);
  }
});

// After each test - cleanup database
afterEach(async () => {
  try {
    await cleanupTestDb();
  } catch (error) {
    console.error("Failed to cleanup test database after test:", error);
  }
});

// Global teardown - runs once after all tests
afterAll(async () => {
  console.log("=== Closing API Integration Tests ===\n");
  try {
    await closeTestDb();
  } catch (error) {
    console.error("Failed to close test database:", error);
    process.exit(1);
  }
});
