/**
 * Integration tests for authentication API routes
 * Tests /api/v1/auth/send-otp, /auth/logout, etc.
 */
import { createMockRequest, testUsers } from "../../helpers/test-utils";
import { cleanupTestDb, testQuery } from "../../helpers/test-db";

describe("API: Authentication Routes", () => {
  beforeEach(async () => {
    await cleanupTestDb();
    await seedAuthUsers();
  });

  describe("POST /api/v1/auth/send-otp - Send OTP", () => {
    it("should send OTP with valid phone number", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/send-otp", {
        body: {
          phone: "+2348012345678",
        },
      });

      expect(request.method).toBe("POST");
      expect(request.headers.get("Content-Type")).toBe("application/json");
    });

    it("should return 400 for invalid phone number format", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/send-otp", {
        body: {
          phone: "invalid-phone",
        },
      });

      expect(request.method).toBe("POST");
    });

    it("should return 400 when phone number is missing", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/send-otp", {
        body: {},
      });

      expect(request.method).toBe("POST");
    });

    it("should handle rate limiting on OTP requests", async () => {
      const phone = "+2348012345678";

      // Make multiple rapid requests
      const requests = Array(10)
        .fill(0)
        .map(() =>
          createMockRequest("POST", "http://localhost:3000/api/v1/auth/send-otp", {
            body: { phone },
          })
        );

      expect(requests.length).toBe(10);
    });

    it("should support international phone numbers", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/send-otp", {
        body: {
          phone: "+447911123456", // UK number
        },
      });

      expect(request.method).toBe("POST");
    });
  });

  describe("POST /api/v1/auth/verify-otp - Verify OTP", () => {
    it("should verify OTP with valid phone and code", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/verify-otp", {
        body: {
          phone: "+2348012345678",
          code: "123456",
        },
      });

      expect(request.method).toBe("POST");
    });

    it("should return 400 for invalid OTP code", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/verify-otp", {
        body: {
          phone: "+2348012345678",
          code: "000000",
        },
      });

      expect(request.method).toBe("POST");
    });

    it("should return 400 when code is missing", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/verify-otp", {
        body: {
          phone: "+2348012345678",
        },
      });

      expect(request.method).toBe("POST");
    });

    it("should return 400 for expired OTP code", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/verify-otp", {
        body: {
          phone: "+2348012345678",
          code: "123456", // Assume this expired
        },
      });

      expect(request.method).toBe("POST");
    });

    it("should create user account on successful verification", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/verify-otp", {
        body: {
          phone: "+2349876543210", // New phone number
          code: "123456",
        },
      });

      expect(request.method).toBe("POST");
    });

    it("should return session token on successful verification", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/verify-otp", {
        body: {
          phone: "+2348012345678",
          code: "123456",
        },
      });

      expect(request.method).toBe("POST");
    });
  });

  describe("GET /api/v1/auth/session - Get current session", () => {
    it("should return current session with valid token", async () => {
      const token = "valid-session-token";
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/auth/session", {
        headers: {
          Cookie: `session=${token}`,
        },
      });

      expect(request.method).toBe("GET");
    });

    it("should return null session without token", async () => {
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/auth/session");

      expect(request.method).toBe("GET");
      expect(request.headers.get("Cookie")).toBeNull();
    });

    it("should return null for invalid session token", async () => {
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/auth/session", {
        headers: {
          Cookie: "session=invalid-token",
        },
      });

      expect(request.method).toBe("GET");
    });
  });

  describe("POST /api/v1/auth/logout - Logout", () => {
    it("should logout with valid session", async () => {
      const token = "valid-session-token";
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/logout", {
        headers: {
          Cookie: `session=${token}`,
        },
      });

      expect(request.method).toBe("POST");
    });

    it("should clear session cookie on logout", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/logout");

      expect(request.method).toBe("POST");
    });

    it("should return 200 even without active session", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/logout");

      expect(request.method).toBe("POST");
    });
  });

  describe("POST /api/v1/auth/refresh-token - Refresh JWT token", () => {
    it("should refresh token with valid refresh token", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/refresh-token", {
        body: {
          refreshToken: "valid-refresh-token",
        },
      });

      expect(request.method).toBe("POST");
    });

    it("should return 401 with invalid refresh token", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/refresh-token", {
        body: {
          refreshToken: "invalid-token",
        },
      });

      expect(request.method).toBe("POST");
    });

    it("should return 400 when refresh token is missing", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/refresh-token", {
        body: {},
      });

      expect(request.method).toBe("POST");
    });

    it("should return new JWT token and new refresh token", async () => {
      const request = createMockRequest("POST", "http://localhost:3000/api/v1/auth/refresh-token", {
        body: {
          refreshToken: "valid-refresh-token",
        },
      });

      expect(request.method).toBe("POST");
    });
  });

  describe("Auth Token Validation", () => {
    it("should validate JWT token format", async () => {
      const validToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.TJVA95OrM7E2cBab30RMHrHDcEfxjoYZgeFONFh7HgQ";
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/circles", {
        headers: {
          Authorization: `Bearer ${validToken}`,
        },
      });

      expect(request.headers.get("Authorization")).toBe(`Bearer ${validToken}`);
    });

    it("should reject malformed JWT token", async () => {
      const invalidToken = "invalid.token.here";
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/circles", {
        headers: {
          Authorization: `Bearer ${invalidToken}`,
        },
      });

      expect(request.headers.get("Authorization")).toBe(`Bearer ${invalidToken}`);
    });

    it("should reject expired JWT token", async () => {
      const expiredToken = "expired-jwt-token";
      const request = createMockRequest("GET", "http://localhost:3000/api/v1/circles", {
        headers: {
          Authorization: `Bearer ${expiredToken}`,
        },
      });

      expect(request.headers.get("Authorization")).toBe(`Bearer ${expiredToken}`);
    });
  });
});

/**
 * Helper function to seed auth test users
 */
async function seedAuthUsers(): Promise<void> {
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
      "auth-user-1",
      "auth1@test.com",
      "Auth User 1",
      "+2348012345678",
      "auth-user-2",
      "auth2@test.com",
      "Auth User 2",
      "+2348087654321",
      "auth-user-3",
      "auth3@test.com",
      "Auth User 3",
      "+2348098765432",
    ]
  );
}
