/**
 * API route tests: health, auth, and validation.
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { buildApp } from "./app.js";
import type { FastifyInstance } from "fastify";

describe("API", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
  });

  afterAll(async () => {
    await app.close();
  });

  describe("GET /", () => {
    it("returns app info", async () => {
      const res = await app.inject({ method: "GET", url: "/" });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.status).toBe("ok");
      expect(body.health).toBe("/health");
    });
  });

  describe("GET /health", () => {
    it("returns 200 ok", async () => {
      const res = await app.inject({ method: "GET", url: "/health" });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.payload);
      expect(body.status).toBe("ok");
    });
  });

  describe("GET /v1/approvals", () => {
    it("returns 401 when Authorization is missing", async () => {
      const res = await app.inject({
        method: "GET",
        url: "/v1/approvals?session_id=a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      });
      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.payload);
      expect(body.code).toBe("UNAUTHORIZED");
    });

    it("returns 401 for invalid token", async () => {
      const res = await app.inject({
        method: "GET",
        url: "/v1/approvals",
        headers: { authorization: "Bearer invalid-token" },
      });
      expect(res.statusCode).toBe(401);
    });
  });

  describe("POST /v1/sessions/start", () => {
    it("returns 401 when Authorization is missing", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/v1/sessions/start",
        payload: {},
      });
      expect(res.statusCode).toBe(401);
    });
  });

  describe("GET /v1/founder/projects", () => {
    it("returns 401 when Authorization is missing", async () => {
      const res = await app.inject({
        method: "GET",
        url: "/v1/founder/projects?session_id=a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      });
      expect(res.statusCode).toBe(401);
    });
  });
});
