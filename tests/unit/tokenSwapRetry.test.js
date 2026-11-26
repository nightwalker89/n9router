import { describe, expect, it } from "vitest";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const retryPath = path.resolve("../src/mitm/tokenSwapRetry.js");

describe("MITM token-swap retry classification", () => {
  const {
    formatLocalTimestamp,
    getTokenLiveDuration,
    getTokenSwapRetryType,
    isModelUnsupportedResponse,
    isRetryableAuthFailure,
    isRetryableTokenSwapStatus,
  } = require(retryPath);

  it("treats 500 as a retryable server error", () => {
    expect(isRetryableTokenSwapStatus(500)).toBe(true);
    expect(getTokenSwapRetryType(500)).toBe("server_error");
  });

  it("keeps success and non-retryable client errors out of retry handling", () => {
    expect(isRetryableTokenSwapStatus(200)).toBe(false);
    expect(isRetryableTokenSwapStatus(400)).toBe(false);
    expect(getTokenSwapRetryType(200)).toBeNull();
    expect(getTokenSwapRetryType(400)).toBeNull();
  });

  it("buffers 404 so token-swap can fall back when an account lacks the model", () => {
    expect(isRetryableTokenSwapStatus(404)).toBe(true);
    expect(getTokenSwapRetryType(404)).toBe("model_unsupported");
  });

  describe("isModelUnsupportedResponse", () => {
    const jsonHeaders = { "content-type": "application/json; charset=UTF-8" };
    const notFound = JSON.stringify({
      error: { code: 404, message: "Requested entity was not found.", status: "NOT_FOUND" },
    });

    it("accepts a Google JSON NOT_FOUND error for a known model", () => {
      expect(isModelUnsupportedResponse(404, jsonHeaders, notFound, "gemini-4-carbon-medium")).toBe(true);
      expect(isModelUnsupportedResponse(404, {}, JSON.stringify({ error: { status: "NOT_FOUND" } }), "m")).toBe(true);
      expect(isModelUnsupportedResponse(404, {}, JSON.stringify({ error: { code: 404 } }), "m")).toBe(true);
    });

    it("rejects HTML 404 pages (wrong URL, not a missing model)", () => {
      const html = "<!DOCTYPE html><html><title>Error 404 (Not Found)!!1</title></html>";
      expect(isModelUnsupportedResponse(404, { "content-type": "text/html; charset=UTF-8" }, html, "m")).toBe(false);
    });

    it("rejects requests without a model, other statuses, and unrelated JSON", () => {
      expect(isModelUnsupportedResponse(404, jsonHeaders, notFound, null)).toBe(false);
      expect(isModelUnsupportedResponse(403, jsonHeaders, notFound, "m")).toBe(false);
      expect(isModelUnsupportedResponse(404, jsonHeaders, JSON.stringify({ ok: true }), "m")).toBe(false);
      expect(isModelUnsupportedResponse(404, jsonHeaders, "", "m")).toBe(false);
    });
  });

  it("preserves existing auth, permission, and quota retry types", () => {
    expect(getTokenSwapRetryType(401)).toBe("auth");
    expect(getTokenSwapRetryType(403)).toBe("permission");
    expect(getTokenSwapRetryType(429)).toBe("quota");
    expect(getTokenSwapRetryType(503)).toBe("quota");
  });

  it("treats any token-swap 401 as refreshable auth", () => {
    expect(isRetryableAuthFailure(401, {}, "")).toBe(true);
    expect(isRetryableAuthFailure(401, {}, JSON.stringify({
      error: {
        code: 401,
        message: "Request had invalid authentication credentials.",
      },
    }))).toBe(true);
    expect(isRetryableAuthFailure(401, { "www-authenticate": "Bearer error=\"invalid_token\"" }, "")).toBe(true);
    expect(isRetryableAuthFailure(403, {}, "")).toBe(false);
  });

  it("formats live, expired, missing, and invalid token lifetimes", () => {
    const now = new Date("2026-06-04T10:00:00.000Z").getTime();

    expect(getTokenLiveDuration({
      expiresAt: "2026-06-04T10:30:05.000Z",
    }, now)).toEqual({
      expiresAt: "2026-06-04T10:30:05.000Z",
      expiresAtLocal: formatLocalTimestamp("2026-06-04T10:30:05.000Z"),
      expiresInMs: 30 * 60_000 + 5000,
      status: "live",
      label: `ttl=30m5s expiresAt=${formatLocalTimestamp("2026-06-04T10:30:05.000Z")}`,
    });

    expect(getTokenLiveDuration({
      expiresAt: "2026-06-04T09:59:50.000Z",
    }, now).label).toBe(`ttl=expired-10s expiresAt=${formatLocalTimestamp("2026-06-04T09:59:50.000Z")}`);

    expect(getTokenLiveDuration({}, now).label).toBe("ttl=unknown expiresAt=missing");
    expect(getTokenLiveDuration({ expiresAt: "not-a-date" }, now).label).toBe("ttl=invalid expiresAt=not-a-date");
  });
});
