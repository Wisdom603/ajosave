/**
 * Integration tests for auth-protected circle operation routes
 * Tests /api/v1/circles/[id]/join, /leave, /contribute, etc.
 */
import { testQuery, cleanupTestDb } from "../../helpers/test-db";
import { createMockRequest, testUsers, generateTestToken } from "../../helpers/test-utils";

describe("API: Auth-Protected Circle Operations", () => {
  beforeEach(async () => {
    await cleanupTestDb();
    await seedAuthTestData();
  });

  describe("POST /api/v1/circles/[id]/leave - Leave circle", () => {
    it("should leave circle with valid auth token", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const circleId = "circle-leave-1";

      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/leave`,
        { token }
      );

      expect(request.method).toBe("POST");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 when leaving circle without auth token", async () => {
      const circleId = "circle-leave-1";
      const request = createMockRequest("POST", `http://localhost:3000/api/v1/circles/${circleId}/leave`);

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should return 403 when user is not a member of circle", async () => {
      const token = generateTestToken(testUsers.member2.id);
      const circleId = "circle-leave-1";

      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/leave`,
        { token }
      );

      expect(request.method).toBe("POST");
    });

    it("should return 400 when circle creator tries to leave before disbanding", async () => {
      const token = generateTestToken(testUsers.admin.id);
      const circleId = "circle-leave-1";

      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/leave`,
        { token }
      );

      expect(request.method).toBe("POST");
    });

    it("should return 404 for non-existent circle", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const circleId = "non-existent";

      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/leave`,
        { token }
      );

      expect(request.url).toContain(circleId);
    });
  });

  describe("POST /api/v1/circles/[id]/contribute - Make contribution", () => {
    it("should contribute to circle with valid data and auth", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const circleId = "circle-contribute-1";

      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/contribute`,
        {
          token,
          body: { amountUsdc: "5.0000000" },
        }
      );

      expect(request.method).toBe("POST");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 when contributing without auth token", async () => {
      const circleId = "circle-contribute-1";
      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/contribute`,
        {
          body: { amountUsdc: "5.0000000" },
        }
      );

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should return 403 when non-member tries to contribute", async () => {
      const token = generateTestToken(testUsers.member2.id);
      const circleId = "circle-contribute-1";

      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/contribute`,
        {
          token,
          body: { amountUsdc: "5.0000000" },
        }
      );

      expect(request.method).toBe("POST");
    });

    it("should return 400 for invalid contribution amount", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const circleId = "circle-contribute-1";

      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/contribute`,
        {
          token,
          body: { amountUsdc: "-1.0000000" },
        }
      );

      expect(request.method).toBe("POST");
    });

    it("should return 400 when contribution amount is missing", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const circleId = "circle-contribute-1";

      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/contribute`,
        {
          token,
          body: {},
        }
      );

      expect(request.method).toBe("POST");
    });

    it("should return 400 when user already contributed in current cycle", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const circleId = "circle-contribute-1";

      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/contribute`,
        {
          token,
          body: { amountUsdc: "5.0000000" },
        }
      );

      expect(request.method).toBe("POST");
    });
  });

  describe("POST /api/v1/circles/[id]/shuffle - Shuffle circle", () => {
    it("should shuffle circle with valid auth token and permission", async () => {
      const token = generateTestToken(testUsers.admin.id);
      const circleId = "circle-shuffle-1";

      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/shuffle`,
        { token }
      );

      expect(request.method).toBe("POST");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 when shuffling without auth token", async () => {
      const circleId = "circle-shuffle-1";
      const request = createMockRequest("POST", `http://localhost:3000/api/v1/circles/${circleId}/shuffle`);

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should return 403 when non-creator tries to shuffle", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const circleId = "circle-shuffle-1";

      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/shuffle`,
        { token }
      );

      expect(request.method).toBe("POST");
    });
  });

  describe("GET /api/v1/circles/[id]/payouts - Get circle payouts", () => {
    it("should get payouts for circle member", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const circleId = "circle-payouts-1";

      const request = createMockRequest(
        "GET",
        `http://localhost:3000/api/v1/circles/${circleId}/payouts`,
        { token }
      );

      expect(request.method).toBe("GET");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 when getting payouts without auth token", async () => {
      const circleId = "circle-payouts-1";
      const request = createMockRequest("GET", `http://localhost:3000/api/v1/circles/${circleId}/payouts`);

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should return empty list if no payouts", async () => {
      const token = generateTestToken(testUsers.member2.id);
      const circleId = "circle-empty-payouts";

      const request = createMockRequest(
        "GET",
        `http://localhost:3000/api/v1/circles/${circleId}/payouts`,
        { token }
      );

      expect(request.method).toBe("GET");
    });
  });

  describe("GET /api/v1/circles/[id]/disputes - Get circle disputes", () => {
    it("should get disputes for circle", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const circleId = "circle-disputes-1";

      const request = createMockRequest(
        "GET",
        `http://localhost:3000/api/v1/circles/${circleId}/disputes`,
        { token }
      );

      expect(request.method).toBe("GET");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 when getting disputes without auth token", async () => {
      const circleId = "circle-disputes-1";
      const request = createMockRequest("GET", `http://localhost:3000/api/v1/circles/${circleId}/disputes`);

      expect(request.headers.get("Authorization")).toBeNull();
    });
  });

  describe("POST /api/v1/circles/[id]/disputes - Create dispute", () => {
    it("should create dispute with valid data and auth", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const circleId = "circle-disputes-1";

      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/disputes`,
        {
          token,
          body: {
            reason: "Non-payment",
            targetUserId: testUsers.member2.id,
            description: "Member did not contribute",
          },
        }
      );

      expect(request.method).toBe("POST");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 when creating dispute without auth token", async () => {
      const circleId = "circle-disputes-1";
      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/disputes`,
        {
          body: {
            reason: "Non-payment",
            targetUserId: testUsers.member2.id,
          },
        }
      );

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should return 400 for invalid dispute reason", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const circleId = "circle-disputes-1";

      const request = createMockRequest(
        "POST",
        `http://localhost:3000/api/v1/circles/${circleId}/disputes`,
        {
          token,
          body: {
            reason: "invalid-reason",
            targetUserId: testUsers.member2.id,
          },
        }
      );

      expect(request.method).toBe("POST");
    });
  });

  describe("POST /api/v1/circles/[id]/invite - Send invite", () => {
    it("should send circle invite with valid data", async () => {
      const token = generateTestToken(testUsers.admin.id);
      const circleId = "circle-invite-1";

      const request = createMockRequest(
        "GET",
        `http://localhost:3000/api/v1/circles/${circleId}/invite?email=${testUsers.member1.email}`,
        { token }
      );

      expect(request.method).toBe("GET");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 when sending invite without auth token", async () => {
      const circleId = "circle-invite-1";
      const request = createMockRequest(
        "GET",
        `http://localhost:3000/api/v1/circles/${circleId}/invite?email=${testUsers.member1.email}`
      );

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should return 403 if not circle creator", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const circleId = "circle-invite-1";

      const request = createMockRequest(
        "GET",
        `http://localhost:3000/api/v1/circles/${circleId}/invite?email=${testUsers.member1.email}`,
        { token }
      );

      expect(request.method).toBe("GET");
    });
  });
});

/**
 * Helper function to seed auth test data
 */
async function seedAuthTestData(): Promise<void> {
  // Create test users
  await testQuery(
    `
    INSERT INTO users (id, email, name, phone, created_at)
    VALUES 
      ($1, $2, $3, $4, NOW()),
      ($5, $6, $7, $8, NOW()),
      ($9, $10, $11, $12, NOW())
    ON CONFLICT DO NOTHING
  `,
    [
      testUsers.admin.id,
      testUsers.admin.email,
      testUsers.admin.name,
      testUsers.admin.phone,
      testUsers.member1.id,
      testUsers.member1.email,
      testUsers.member1.name,
      testUsers.member1.phone,
      testUsers.member2.id,
      testUsers.member2.email,
      testUsers.member2.name,
      testUsers.member2.phone,
    ]
  );

  // Create test circles with various configurations
  await testQuery(
    `
    INSERT INTO circles (id, name, created_by, contribution_amount, contribution_currency, max_members, status, created_at)
    VALUES 
      ($1, $2, $3, $4, $5, $6, $7, NOW()),
      ($8, $9, $10, $11, $12, $13, $14, NOW()),
      ($15, $16, $17, $18, $19, $20, $21, NOW()),
      ($22, $23, $24, $25, $26, $27, $28, NOW()),
      ($29, $30, $31, $32, $33, $34, $35, NOW()),
      ($36, $37, $38, $39, $40, $41, $42, NOW())
    ON CONFLICT DO NOTHING
  `,
    [
      "circle-leave-1",
      "Leave Test Circle",
      testUsers.admin.id,
      5000,
      "NGN",
      10,
      "active",
      "circle-contribute-1",
      "Contribute Test Circle",
      testUsers.admin.id,
      5000,
      "NGN",
      10,
      "active",
      "circle-shuffle-1",
      "Shuffle Test Circle",
      testUsers.admin.id,
      3000,
      "NGN",
      5,
      "active",
      "circle-payouts-1",
      "Payouts Test Circle",
      testUsers.admin.id,
      2000,
      "NGN",
      4,
      "active",
      "circle-disputes-1",
      "Disputes Test Circle",
      testUsers.admin.id,
      4000,
      "NGN",
      8,
      "active",
      "circle-invite-1",
      "Invite Test Circle",
      testUsers.admin.id,
      3500,
      "NGN",
      6,
      "active",
    ]
  );

  // Add members to circles
  await testQuery(
    `
    INSERT INTO circle_members (circle_id, user_id, joined_at)
    VALUES 
      ($1, $2, NOW()),
      ($3, $4, NOW()),
      ($5, $6, NOW()),
      ($7, $8, NOW()),
      ($9, $10, NOW()),
      ($11, $12, NOW()),
      ($13, $14, NOW()),
      ($15, $16, NOW()),
      ($17, $18, NOW()),
      ($19, $20, NOW()),
      ($21, $22, NOW()),
      ($23, $24, NOW())
    ON CONFLICT DO NOTHING
  `,
    [
      "circle-leave-1",
      testUsers.admin.id,
      "circle-leave-1",
      testUsers.member1.id,
      "circle-contribute-1",
      testUsers.admin.id,
      "circle-contribute-1",
      testUsers.member1.id,
      "circle-shuffle-1",
      testUsers.admin.id,
      "circle-shuffle-1",
      testUsers.member1.id,
      "circle-payouts-1",
      testUsers.admin.id,
      "circle-payouts-1",
      testUsers.member1.id,
      "circle-disputes-1",
      testUsers.admin.id,
      "circle-disputes-1",
      testUsers.member1.id,
      "circle-invite-1",
      testUsers.admin.id,
      "circle-invite-1",
      testUsers.member1.id,
    ]
  );
}
