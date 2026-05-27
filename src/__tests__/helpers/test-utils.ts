/**
 * Integration test utilities
 * Helper functions for testing API routes
 */
import { NextRequest } from "next/server";

/**
 * Create a mock NextRequest for testing
 */
export function createMockRequest(
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH",
  url: string,
  options: {
    body?: any;
    headers?: Record<string, string>;
    token?: string;
  } = {}
): NextRequest {
  const headers = new Headers(options.headers || {});

  // Add authorization header if token is provided
  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`);
  }

  // Add default content-type for POST/PUT/PATCH
  if ((method === "POST" || method === "PUT" || method === "PATCH") && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const init: RequestInit = {
    method,
    headers,
  };

  if (options.body) {
    init.body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
  }

  return new NextRequest(new URL(url, "http://localhost:3000"), init);
}

/**
 * Create a mock route context with path parameters
 */
export function createMockContext(params: Record<string, string>) {
  return {
    params,
  };
}

/**
 * Helper to parse JSON from response
 */
export async function parseResponseJson(response: Response): Promise<any> {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Test user fixtures
 */
export const testUsers = {
  admin: {
    id: "admin-user-1",
    email: "admin@test.com",
    name: "Admin User",
    phone: "+2348012345678",
  },
  member1: {
    id: "member-user-1",
    email: "member1@test.com",
    name: "Member One",
    phone: "+2348087654321",
  },
  member2: {
    id: "member-user-2",
    email: "member2@test.com",
    name: "Member Two",
    phone: "+2348098765432",
  },
};

/**
 * Test circle fixtures
 */
export const testCircles = {
  basic: {
    id: "circle-basic-1",
    name: "Basic Test Circle",
    description: "A basic test circle",
    createdById: testUsers.admin.id,
    contributionFiat: 5000,
    contributionCurrency: "NGN",
    maxMembers: 10,
    status: "active",
    currentCycle: 1,
  },
  large: {
    id: "circle-large-1",
    name: "Large Test Circle",
    description: "A large test circle",
    createdById: testUsers.admin.id,
    contributionFiat: 10000,
    contributionCurrency: "NGN",
    maxMembers: 50,
    status: "active",
    currentCycle: 1,
  },
};

/**
 * Generate a valid JWT token for testing (without actual signing)
 * In real tests, this should be properly signed
 */
export function generateTestToken(userId: string, expiresIn: number = 3600): string {
  const payload = {
    sub: userId,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + expiresIn,
  };

  // This is a placeholder - in real testing, use proper JWT signing
  return Buffer.from(JSON.stringify(payload)).toString("base64");
}
