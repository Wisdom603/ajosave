/**
 * @jest-environment node
 *
 * Integration tests for /api/v1/circles
 *
 * These tests call route handlers directly with a real PostgreSQL test database.
 * next-auth session is mocked to simulate authenticated/unauthenticated requests.
 * All external services (Paystack, Redis rate-limiter, Sentry) are mocked.
 */
import { NextRequest } from "next/server";
import { setupTestDb, teardownTestDb, cleanTestDb, seedUser, seedCircle } from "../helpers/db";

// ── Mock external dependencies ────────────────────────────────────────────────
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth", () => ({ authOptions: {} }));
jest.mock("@sentry/nextjs", () => ({ captureException: jest.fn() }));
// Bypass Redis rate-limiter so tests aren't throttled
jest.mock("@/server/middleware", () => {
  const actual = jest.requireActual("@/server/middleware");
  return {
    ...actual,
    withRateLimit: (handler: Function) => handler,
  };
});
// Redirect db module to use TEST_DATABASE_URL
jest.mock("@/lib/db", () => {
  const { Pool } = require("pg");
  const pool = new Pool({
    connectionString: process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL,
    max: 5,
  });
  return {
    query: (text: string, params?: unknown[]) => pool.query(text, params),
    transaction: async (fn: Function) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn((t: string, p?: unknown[]) => client.query(t, p));
        await client.query("COMMIT");
        return result;
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },
    getPoolStats: () => ({ totalCount: 1, idleCount: 1, waitingCount: 0 }),
    closePool: jest.fn(),
  };
});

import { getServerSession } from "next-auth";
const mockSession = getServerSession as jest.MockedFunction<typeof getServerSession>;

// ── Import route handlers AFTER mocks are set up ─────────────────────────────
import { GET as circlesGET, POST as circlesPOST } from "@/app/api/v1/circles/route";
import { GET as circleByIdGET } from "@/app/api/v1/circles/[id]/route";

// ── Helpers ───────────────────────────────────────────────────────────────────
function makeReq(url: string, init?: RequestInit): NextRequest {
  return new NextRequest(`http://localhost${url}`, init);
}

function authAs(userId: string) {
  mockSession.mockResolvedValue({ user: { id: userId, role: "user" } } as any);
}

function noAuth() {
  mockSession.mockResolvedValue(null);
}

// ── Test suite ────────────────────────────────────────────────────────────────
describe("Integration: /api/v1/circles", () => {
  let userId: string;

  beforeAll(async () => {
    await setupTestDb();
    const user = await seedUser();
    userId = user.id;
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  beforeEach(async () => {
    await cleanTestDb();
    // Re-seed the user after each clean
    const user = await seedUser({ id: userId });
    userId = user.id;
    jest.clearAllMocks();
  });

  // ── GET /api/v1/circles ───────────────────────────────────────────────────

  describe("GET /api/v1/circles", () => {
    it("returns empty list when no circles exist", async () => {
      noAuth();
      const res = await circlesGET(makeReq("/api/v1/circles"));
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.data).toEqual([]);
    });

    it("returns open circles with pagination metadata", async () => {
      noAuth();
      await seedCircle(userId, { name: "Alpha Circle" });
      await seedCircle(userId, { name: "Beta Circle" });

      const res = await circlesGET(makeReq("/api/v1/circles?page=1&limit=10"));
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.data.length).toBe(2);
      expect(json.data.total).toBeGreaterThanOrEqual(2);
    });

    it("returns 401 for filter=mine when unauthenticated", async () => {
      noAuth();
      const res = await circlesGET(makeReq("/api/v1/circles?filter=mine"));
      expect(res.status).toBe(401);
    });

    it("returns only the user's circles for filter=mine", async () => {
      authAs(userId);
      const otherUser = await seedUser();
      await seedCircle(userId, { name: "My Circle" });
      await seedCircle(otherUser.id, { name: "Other Circle" });

      const res = await circlesGET(makeReq("/api/v1/circles?filter=mine"));
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      const names = json.data.map((c: any) => c.name);
      expect(names).toContain("My Circle");
      expect(names).not.toContain("Other Circle");
    });
  });

  // ── POST /api/v1/circles ──────────────────────────────────────────────────

  describe("POST /api/v1/circles", () => {
    const validBody = {
      name: "Savings Circle",
      contributionAmount: 5000,
      contributionCurrency: "NGN",
      maxMembers: 5,
      cycleFrequency: "monthly",
      payoutMethod: "fixed",
    };

    it("returns 401 when unauthenticated", async () => {
      noAuth();
      const res = await circlesPOST(
        makeReq("/api/v1/circles", { method: "POST", body: JSON.stringify(validBody) })
      );
      expect(res.status).toBe(401);
    });

    it("returns 400 when name is too short", async () => {
      authAs(userId);
      const res = await circlesPOST(
        makeReq("/api/v1/circles", {
          method: "POST",
          body: JSON.stringify({ ...validBody, name: "AB" }),
        })
      );
      const json = await res.json();
      expect(res.status).toBe(400);
      expect(json.success).toBe(false);
      expect(json.error).toMatch(/3 characters/i);
    });

    it("returns 400 for invalid currency", async () => {
      authAs(userId);
      const res = await circlesPOST(
        makeReq("/api/v1/circles", {
          method: "POST",
          body: JSON.stringify({ ...validBody, contributionCurrency: "XYZ" }),
        })
      );
      expect(res.status).toBe(400);
    });

    it("creates a circle and returns 201 when authenticated with valid data", async () => {
      authAs(userId);
      const res = await circlesPOST(
        makeReq("/api/v1/circles", { method: "POST", body: JSON.stringify(validBody) })
      );
      const json = await res.json();

      expect(res.status).toBe(201);
      expect(json.success).toBe(true);
      expect(json.data.name).toBe("Savings Circle");
      expect(json.data.id).toBeDefined();
    });

    it("persists the created circle in the database", async () => {
      authAs(userId);
      const res = await circlesPOST(
        makeReq("/api/v1/circles", { method: "POST", body: JSON.stringify(validBody) })
      );
      const { data: circle } = await res.json();

      // Verify it's retrievable via GET /api/v1/circles/:id
      noAuth();
      const getRes = await circleByIdGET(
        makeReq(`/api/v1/circles/${circle.id}`),
        { params: { id: circle.id } }
      );
      const getJson = await getRes.json();

      expect(getRes.status).toBe(200);
      expect(getJson.data.circle.id).toBe(circle.id);
    });
  });

  // ── GET /api/v1/circles/:id ───────────────────────────────────────────────

  describe("GET /api/v1/circles/:id", () => {
    it("returns 404 for a non-existent circle", async () => {
      noAuth();
      const fakeId = "00000000-0000-0000-0000-000000000000";
      const res = await circleByIdGET(
        makeReq(`/api/v1/circles/${fakeId}`),
        { params: { id: fakeId } }
      );
      expect(res.status).toBe(404);
    });

    it("returns circle with members for a valid id", async () => {
      noAuth();
      const circle = await seedCircle(userId, { name: "Lookup Circle" });

      const res = await circleByIdGET(
        makeReq(`/api/v1/circles/${circle.id}`),
        { params: { id: circle.id } }
      );
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.circle.name).toBe("Lookup Circle");
      expect(Array.isArray(json.data.members)).toBe(true);
    });
  });
});
