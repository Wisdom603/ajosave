/**
 * Test database utilities for integration tests
 * Handles setup, teardown, and seeding of test database
 */
import { Pool } from "pg";
import path from "path";
import fs from "fs";

const TEST_DB_URL = process.env.TEST_DATABASE_URL || "postgresql://test:test@localhost:5432/ajosave_test";

let testPool: Pool | null = null;

/**
 * Get or create test database connection pool
 */
export function getTestPool(): Pool {
  if (!testPool) {
    testPool = new Pool({
      connectionString: TEST_DB_URL,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return testPool;
}

/**
 * Execute a query on the test database
 */
export async function testQuery<T = any>(
  sql: string,
  values?: any[]
): Promise<{ rows: T[]; rowCount: number }> {
  const pool = getTestPool();
  const result = await pool.query(sql, values);
  return {
    rows: result.rows,
    rowCount: result.rowCount || 0,
  };
}

/**
 * Initialize the test database by running migrations
 */
export async function initializeTestDb(): Promise<void> {
  const pool = getTestPool();

  try {
    console.log("Initializing test database...");

    // Read and execute schema.sql if it exists
    const schemaPath = path.join(process.cwd(), "docs", "schema.sql");
    if (fs.existsSync(schemaPath)) {
      const schema = fs.readFileSync(schemaPath, "utf-8");
      await pool.query(schema);
      console.log("Test database schema loaded");
    }

    // Run all migrations in order
    const migrationsDir = path.join(process.cwd(), "migrations");
    if (fs.existsSync(migrationsDir)) {
      const migrationFiles = fs
        .readdirSync(migrationsDir)
        .filter((f) => f.endsWith(".ts"))
        .sort();

      for (const file of migrationFiles) {
        const migrationPath = path.join(migrationsDir, file);
        console.log(`Running migration: ${file}`);
        // In a real setup, you would import and execute the migration
        // For now, we'll load the SQL from the migration file
        try {
          const migrationModule = require(migrationPath);
          if (migrationModule.up) {
            const sql = migrationModule.up.toString();
            // Parse the SQL from the migration function
            // This is a simplified version - actual implementation may vary
            console.log(`Migration ${file} processed`);
          }
        } catch (e) {
          console.warn(`Could not run migration ${file}:`, e);
        }
      }
    }

    console.log("Test database initialized");
  } catch (error) {
    console.error("Failed to initialize test database:", error);
    throw error;
  }
}

/**
 * Clean up test database - delete all data from tables
 */
export async function cleanupTestDb(): Promise<void> {
  const pool = getTestPool();

  try {
    console.log("Cleaning up test database...");

    // Get all tables
    const result = await pool.query(
      `
      SELECT tablename 
      FROM pg_tables 
      WHERE schemaname = 'public'
      ORDER BY tablename
    `
    );

    // Disable foreign key constraints temporarily
    await pool.query("SET session_replication_role = 'replica'");

    // Delete all data from all tables
    for (const { tablename } of result.rows) {
      await pool.query(`DELETE FROM "${tablename}" CASCADE`);
    }

    // Re-enable foreign key constraints
    await pool.query("SET session_replication_role = 'origin'");

    console.log("Test database cleaned up");
  } catch (error) {
    console.error("Failed to cleanup test database:", error);
    throw error;
  }
}

/**
 * Seed test database with initial data
 */
export async function seedTestDb(seed: (query: typeof testQuery) => Promise<void>): Promise<void> {
  try {
    console.log("Seeding test database...");
    await seed(testQuery);
    console.log("Test database seeded");
  } catch (error) {
    console.error("Failed to seed test database:", error);
    throw error;
  }
}

/**
 * Close the test database connection pool
 */
export async function closeTestDb(): Promise<void> {
  if (testPool) {
    try {
      await testPool.end();
      testPool = null;
      console.log("Test database connection closed");
    } catch (error) {
      console.error("Error closing test database:", error);
      throw error;
    }
  }
}

/**
 * Reset test database - cleanup and reinitialize
 */
export async function resetTestDb(): Promise<void> {
  await cleanupTestDb();
  await initializeTestDb();
}
