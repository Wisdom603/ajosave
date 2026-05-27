/**
 * Test database helper — setup, teardown, and seed utilities.
 *
 * Uses TEST_DATABASE_URL (falls back to DATABASE_URL).
 * Each test suite should call setupTestDb() in beforeAll and teardownTestDb() in afterAll.
 * Call seedTestData() to insert baseline rows; cleanTestDb() to truncate between tests.
 */
import { Pool } from "pg";
import { randomUUID } from "crypto";

const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? "";

let pool: Pool | null = null;

export function getTestPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: TEST_DB_URL, max: 5 });
  }
  return pool;
}

export async function setupTestDb(): Promise<void> {
  const p = getTestPool();
  // Create minimal schema (mirrors migrations)
  await p.query(`
    CREATE TABLE IF NOT EXISTS users (
      id            VARCHAR(255) PRIMARY KEY,
      phone         VARCHAR(20)  NOT NULL UNIQUE,
      display_name  VARCHAR(255) NOT NULL,
      email         VARCHAR(255),
      stellar_public_key VARCHAR(56),
      reputation_score   INTEGER NOT NULL DEFAULT 0
        CHECK (reputation_score >= 0 AND reputation_score <= 100),
      role          VARCHAR(20)  NOT NULL DEFAULT 'user',
      created_at    TIMESTAMP    NOT NULL DEFAULT NOW()
    )
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS circles (
      id                    UUID         PRIMARY KEY,
      name                  VARCHAR(255) NOT NULL,
      creator_id            VARCHAR(255) NOT NULL,
      contribution_usdc     NUMERIC(20,7) NOT NULL,
      contribution_ngn      NUMERIC(20,2) NOT NULL,
      contribution_fiat     NUMERIC(20,2) NOT NULL DEFAULT 0,
      contribution_currency VARCHAR(10)  NOT NULL DEFAULT 'NGN',
      max_members           INTEGER      NOT NULL CHECK (max_members > 0),
      cycle_frequency       VARCHAR(20)  NOT NULL
        CHECK (cycle_frequency IN ('weekly','biweekly','monthly')),
      status                VARCHAR(20)  NOT NULL DEFAULT 'open'
        CHECK (status IN ('open','active','completed','cancelled')),
      circle_type           VARCHAR(20)  NOT NULL DEFAULT 'public',
      payout_method         VARCHAR(20)  NOT NULL DEFAULT 'fixed',
      min_reputation        INTEGER      NOT NULL DEFAULT 0,
      grace_period_hours    INTEGER      NOT NULL DEFAULT 24,
      contract_id           VARCHAR(255),
      current_cycle         INTEGER      NOT NULL DEFAULT 0,
      next_payout_at        TIMESTAMP,
      deleted_at            TIMESTAMP,
      created_at            TIMESTAMP    NOT NULL DEFAULT NOW(),
      updated_at            TIMESTAMP    NOT NULL DEFAULT NOW()
    )
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS members (
      id                  UUID         PRIMARY KEY,
      circle_id           UUID         NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
      user_id             VARCHAR(255) NOT NULL,
      position            INTEGER      NOT NULL CHECK (position > 0),
      status              VARCHAR(20)  NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','active','defaulted','completed')),
      has_received_payout BOOLEAN      NOT NULL DEFAULT FALSE,
      joined_at           TIMESTAMP    NOT NULL DEFAULT NOW(),
      UNIQUE (circle_id, user_id)
    )
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS contributions (
      id                UUID         PRIMARY KEY,
      circle_id         UUID         NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
      member_id         UUID         NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      cycle_number      INTEGER      NOT NULL CHECK (cycle_number > 0),
      amount_usdc       NUMERIC(20,7) NOT NULL,
      status            VARCHAR(20)  NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','confirmed','missed','refunded')),
      paystack_reference VARCHAR(255),
      authorization_url  TEXT,
      tx_hash           VARCHAR(255),
      created_at        TIMESTAMP    NOT NULL DEFAULT NOW(),
      UNIQUE (member_id, cycle_number)
    )
  `);

  await p.query(`
    CREATE TABLE IF NOT EXISTS payouts (
      id                  UUID         PRIMARY KEY,
      circle_id           UUID         NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
      recipient_member_id UUID         NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
      cycle_number        INTEGER      NOT NULL CHECK (cycle_number > 0),
      amount_usdc         NUMERIC(20,7) NOT NULL,
      tx_hash             VARCHAR(255) NOT NULL UNIQUE,
      paid_at             TIMESTAMP    NOT NULL DEFAULT NOW(),
      created_at          TIMESTAMP    NOT NULL DEFAULT NOW()
    )
  `);
}

export async function teardownTestDb(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

export async function cleanTestDb(): Promise<void> {
  const p = getTestPool();
  // Truncate in dependency order
  await p.query(
    "TRUNCATE contributions, payouts, members, circles, users RESTART IDENTITY CASCADE"
  );
}

// ─── Seed helpers ────────────────────────────────────────────────────────────

export interface TestUser {
  id: string;
  phone: string;
  displayName: string;
  stellarPublicKey: string;
}

export interface TestCircle {
  id: string;
  name: string;
  creatorId: string;
}

export async function seedUser(overrides: Partial<TestUser> = {}): Promise<TestUser> {
  const user: TestUser = {
    id: overrides.id ?? `user-${randomUUID()}`,
    phone: overrides.phone ?? `+234${Math.floor(7000000000 + Math.random() * 999999999)}`,
    displayName: overrides.displayName ?? "Test User",
    stellarPublicKey:
      overrides.stellarPublicKey ?? "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
  };
  await getTestPool().query(
    `INSERT INTO users (id, phone, display_name, stellar_public_key)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (id) DO NOTHING`,
    [user.id, user.phone, user.displayName, user.stellarPublicKey]
  );
  return user;
}

export async function seedCircle(
  creatorId: string,
  overrides: Partial<{ id: string; name: string; status: string }> = {}
): Promise<TestCircle> {
  const circle: TestCircle = {
    id: overrides.id ?? randomUUID(),
    name: overrides.name ?? "Test Circle",
    creatorId,
  };
  await getTestPool().query(
    `INSERT INTO circles
       (id, name, creator_id, contribution_usdc, contribution_ngn, contribution_fiat,
        contribution_currency, max_members, cycle_frequency, status)
     VALUES ($1, $2, $3, 10.0, 5000.00, 5000.00, 'NGN', 5, 'monthly', $4)`,
    [circle.id, circle.name, circle.creatorId, overrides.status ?? "open"]
  );
  return circle;
}
