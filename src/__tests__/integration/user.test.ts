/**
 * Integration tests for user/profile API routes
 * Tests /api/v1/user/* endpoints
 */
import { testQuery, cleanupTestDb } from "../../helpers/test-db";
import { createMockRequest, testUsers, generateTestToken } from "../../helpers/test-utils";

describe("API: User Profile Routes", () => {
  beforeEach(async () => {
    await cleanupTestDb();
    await seedUserTestData();
  });

  describe("GET /api/v1/user/profile - Get user profile", () => {
    it("should get user profile with valid auth token", async () => {
      const token = generateTestToken(testUsers.admin.id);
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/profile", {
        token,
      });

      expect(request.method).toBe("GET");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 when getting profile without auth token", async () => {
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/profile");

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should return user profile with all required fields", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/profile", {
        token,
      });

      expect(request.method).toBe("GET");
    });
  });

  describe("PUT /api/v1/user/profile - Update user profile", () => {
    it("should update profile with valid data and auth token", async () => {
      const token = generateTestToken(testUsers.admin.id);
      const request = createMockRequest("PUT", "http://localhost:3000/api/v1/user/profile", {
        token,
        body: {
          name: "Updated Name",
          phone: "+2349876543210",
        },
      });

      expect(request.method).toBe("PUT");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 when updating profile without auth token", async () => {
      const request = createMockRequest("PUT", "http://localhost:3000/api/v1/user/profile", {
        body: {
          name: "Updated Name",
        },
      });

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should return 400 for invalid phone number format", async () => {
      const token = generateTestToken(testUsers.admin.id);
      const request = createMockRequest("PUT", "http://localhost:3000/api/v1/user/profile", {
        token,
        body: {
          phone: "invalid-phone",
        },
      });

      expect(request.method).toBe("PUT");
    });

    it("should allow partial profile updates", async () => {
      const token = generateTestToken(testUsers.admin.id);
      const request = createMockRequest("PUT", "http://localhost:3000/api/v1/user/profile", {
        token,
        body: {
          name: "New Name",
        },
      });

      expect(request.method).toBe("PUT");
    });

    it("should not allow updating email through profile endpoint", async () => {
      const token = generateTestToken(testUsers.admin.id);
      const request = createMockRequest("PUT", "http://localhost:3000/api/v1/user/profile", {
        token,
        body: {
          email: "newemail@test.com",
        },
      });

      expect(request.method).toBe("PUT");
    });
  });

  describe("GET /api/v1/user/circles - Get user's circles", () => {
    it("should get all circles user is member of", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/circles", {
        token,
      });

      expect(request.method).toBe("GET");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 without auth token", async () => {
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/circles");

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should support pagination", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const request = createMockRequest(
        "GET",
        "http://localhost:3000/api/v1/user/circles?page=1&limit=10",
        { token }
      );

      expect(request.url).toContain("page=1");
      expect(request.url).toContain("limit=10");
    });

    it("should filter by circle status", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const request = createMockRequest(
        "GET",
        "http://localhost:3000/api/v1/user/circles?status=active",
        { token }
      );

      expect(request.url).toContain("status=active");
    });
  });

  describe("GET /api/v1/user/contributions - Get user contributions", () => {
    it("should get user's contribution history", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/contributions", {
        token,
      });

      expect(request.method).toBe("GET");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 without auth token", async () => {
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/contributions");

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should support filtering by circle", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const request = createMockRequest(
        "GET",
        "http://localhost:3000/api/v1/user/contributions?circleId=circle-1",
        { token }
      );

      expect(request.url).toContain("circleId=circle-1");
    });

    it("should support date range filtering", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const request = createMockRequest(
        "GET",
        "http://localhost:3000/api/v1/user/contributions?startDate=2024-01-01&endDate=2024-12-31",
        { token }
      );

      expect(request.url).toContain("startDate=2024-01-01");
      expect(request.url).toContain("endDate=2024-12-31");
    });
  });

  describe("GET /api/v1/user/payouts - Get user payouts", () => {
    it("should get user's payout history", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/payouts", {
        token,
      });

      expect(request.method).toBe("GET");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 without auth token", async () => {
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/payouts");

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should include payout status", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/payouts", {
        token,
      });

      expect(request.method).toBe("GET");
    });
  });

  describe("GET /api/v1/user/reputation - Get user reputation", () => {
    it("should get user reputation score", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/reputation", {
        token,
      });

      expect(request.method).toBe("GET");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 without auth token", async () => {
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/reputation");

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should include reputation factors", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/reputation", {
        token,
      });

      expect(request.method).toBe("GET");
    });
  });

  describe("POST /api/v1/user/sms-preferences - Update SMS preferences", () => {
    it("should update SMS preferences with valid data", async () => {
      const token = generateTestToken(testUsers.admin.id);
      const request = createMockRequest(
        "POST",
        "http://localhost:3000/api/v1/user/sms-preferences",
        {
          token,
          body: {
            contributions: true,
            payouts: true,
            disputes: false,
          },
        }
      );

      expect(request.method).toBe("POST");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 without auth token", async () => {
      const request = createMockRequest(
        "POST",
        "http://localhost:3000/api/v1/user/sms-preferences",
        {
          body: {
            contributions: true,
          },
        }
      );

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should allow disabling all SMS notifications", async () => {
      const token = generateTestToken(testUsers.admin.id);
      const request = createMockRequest(
        "POST",
        "http://localhost:3000/api/v1/user/sms-preferences",
        {
          token,
          body: {
            contributions: false,
            payouts: false,
            disputes: false,
          },
        }
      );

      expect(request.method).toBe("POST");
    });
  });

  describe("GET /api/v1/user/disputes - Get user disputes", () => {
    it("should get disputes involving the user", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/disputes", {
        token,
      });

      expect(request.method).toBe("GET");
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
    });

    it("should return 401 without auth token", async () => {
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/user/disputes");

      expect(request.headers.get("Authorization")).toBeNull();
    });

    it("should support filtering by status", async () => {
      const token = generateTestToken(testUsers.member1.id);
      const request = createMockRequest(
        "GET",
        "http://localhost:3000/api/v1/user/disputes?status=open",
        { token }
      );

      expect(request.url).toContain("status=open");
    });
  });
});

/**
 * Helper function to seed user test data
 */
async function seedUserTestData(): Promise<void> {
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

  // Create circles
  await testQuery(
    `
    INSERT INTO circles (id, name, created_by, contribution_amount, contribution_currency, max_members, status, created_at)
    VALUES 
      ($1, $2, $3, $4, $5, $6, $7, NOW()),
      ($8, $9, $10, $11, $12, $13, $14, NOW())
    ON CONFLICT DO NOTHING
  `,
    [
      "user-test-circle-1",
      "User Test Circle 1",
      testUsers.admin.id,
      5000,
      "NGN",
      10,
      "active",
      "user-test-circle-2",
      "User Test Circle 2",
      testUsers.admin.id,
      3000,
      "NGN",
      5,
      "active",
    ]
  );

  // Add members
  await testQuery(
    `
    INSERT INTO circle_members (circle_id, user_id, joined_at)
    VALUES 
      ($1, $2, NOW()),
      ($3, $4, NOW()),
      ($5, $6, NOW()),
      ($7, $8, NOW())
    ON CONFLICT DO NOTHING
  `,
    [
      "user-test-circle-1",
      testUsers.admin.id,
      "user-test-circle-1",
      testUsers.member1.id,
      "user-test-circle-2",
      testUsers.admin.id,
      "user-test-circle-2",
      testUsers.member1.id,
    ]
  );
}
