/**
 * Unit tests for src/mitm/tokenPool.js
 *
 * Tests cover all plan requirements:
 *  - Cooldown management (set, check, auto-expire)
 *  - Quota cooldown parser (Antigravity error format)
 *  - getActiveConnections filtering (isActive, accessToken, expiry, cooldown)
 *  - isTokenSwapEnabled
 *  - getNextConnection / LRU round-robin
 *  - getAllActiveConnections
 *  - triggerRefreshIfNeeded (awaits refresh and reloads persisted token)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import http from "http";
import { createRequire } from "module";
import os from "os";
import path from "path";
import fs from "fs";
import crypto from "crypto";

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Build a minimal db.json providerConnections entry */
function makeConn(overrides = {}) {
  return {
    id: overrides.id || "conn-" + Math.random().toString(36).slice(2, 8),
    provider: "antigravity",
    accessToken: "tok-abc",
    isActive: true,
    priority: 1,
    expiresAt: null,
    refreshToken: null,
    name: "Test Account",
    ...overrides,
  };
}

/** Write a db.json to a temp dir and return {DATA_DIR, dbPath, cleanup} */
function createTempDb(conns = []) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "9router-test-"));
  const dbPath = path.join(tmpDir, "db.json");
  fs.writeFileSync(dbPath, JSON.stringify({ providerConnections: conns }));
  return {
    DATA_DIR: tmpDir,
    dbPath,
    cleanup: () => fs.rmSync(tmpDir, { recursive: true, force: true }),
  };
}

function seedCliTokenFiles(DATA_DIR, raw = "test-machine-id", secret = "test-cli-secret") {
  fs.writeFileSync(path.join(DATA_DIR, "machine-id"), raw);
  const authDir = path.join(DATA_DIR, "auth");
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(path.join(authDir, "cli-secret"), secret);
  return crypto.createHash("sha256").update(raw + "9r-cli-auth" + secret).digest("hex").substring(0, 16);
}

/** Load a fresh (isolated) copy of tokenPool.js for each test */
function loadTokenPool(DATA_DIR) {
  // tokenPool.js uses require("./paths") which reads DATA_DIR from env
  process.env.DATA_DIR = DATA_DIR;

  // Purge Node module cache so each test gets a fresh module (clean in-memory state)
  const require = createRequire(import.meta.url);
  const poolPath = path.resolve("../src/mitm/tokenPool.js");
  delete require.cache[require.resolve(poolPath)];
  // Also purge transitive dep paths
  const pathsPath = path.resolve("../src/mitm/paths.js");
  delete require.cache[require.resolve(pathsPath)];
  const loggerPath = path.resolve("../src/mitm/logger.js");
  delete require.cache[require.resolve(loggerPath)];

  return require(poolPath);
}

// ── Cooldown Management ──────────────────────────────────────────────────────

describe("setCooldown / isInCooldown", () => {
  let tmp, pool;
  beforeEach(() => {
    tmp = createTempDb();
    pool = loadTokenPool(tmp.DATA_DIR);
  });
  afterEach(() => tmp.cleanup());

  it("returns false when no cooldown set", () => {
    // Access isInCooldown indirectly via getActiveConnections
    const conn = makeConn();
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));
    // Should be returned (not in cooldown)
    expect(pool.getAllActiveConnections("antigravity")).toHaveLength(1);
  });

  it("marks a connection in cooldown → filtered from active list", () => {
    const conn = makeConn();
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));
    pool.setCooldown(conn.id, 60_000); // 1 minute
    expect(pool.getAllActiveConnections("antigravity")).toHaveLength(0);
  });

  it("auto-expires cooldown after duration", () => {
    vi.useFakeTimers();
    const conn = makeConn();
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));
    pool.setCooldown(conn.id, 60_000);
    expect(pool.getAllActiveConnections("antigravity")).toHaveLength(0);

    vi.advanceTimersByTime(61_000);
    expect(pool.getAllActiveConnections("antigravity")).toHaveLength(1);
    vi.useRealTimers();
  });

  it("uses DEFAULT_COOLDOWN_MS (2min) when durationMs is null/undefined", () => {
    vi.useFakeTimers();
    const conn = makeConn();
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));
    pool.setCooldown(conn.id, null); // triggers default
    expect(pool.getAllActiveConnections("antigravity")).toHaveLength(0);

    vi.advanceTimersByTime(60 * 1000); // 1 min — still in cooldown
    expect(pool.getAllActiveConnections("antigravity")).toHaveLength(0);

    vi.advanceTimersByTime(2 * 60 * 1000); // total 3 min — expired
    expect(pool.getAllActiveConnections("antigravity")).toHaveLength(1);
    vi.useRealTimers();
  });
});

// ── parseQuotaCooldown ───────────────────────────────────────────────────────

describe("parseQuotaCooldown", () => {
  let tmp, pool;
  beforeEach(() => {
    tmp = createTempDb();
    pool = loadTokenPool(tmp.DATA_DIR);
  });
  afterEach(() => tmp.cleanup());

  it("parses full h+m+s format", () => {
    const body = JSON.stringify({ error: { message: "Your quota will reset after 2h7m23s" } });
    const ms = pool.parseQuotaCooldown(body);
    expect(ms).toBe(2 * 3600_000 + 7 * 60_000 + 23 * 1000);
  });

  it("parses hours only", () => {
    const body = JSON.stringify({ error: { message: "reset after 1h" } });
    expect(pool.parseQuotaCooldown(body)).toBe(3600_000);
  });

  it("parses minutes only", () => {
    const body = JSON.stringify({ message: "reset after 30m" });
    expect(pool.parseQuotaCooldown(body)).toBe(30 * 60_000);
  });

  it("parses seconds only", () => {
    const body = JSON.stringify({ error: { message: "reset after 45s" } });
    expect(pool.parseQuotaCooldown(body)).toBe(45_000);
  });

  it("returns null when no reset pattern found", () => {
    const body = JSON.stringify({ error: { message: "Quota exceeded" } });
    expect(pool.parseQuotaCooldown(body)).toBeNull();
  });

  it("maps MODEL_CAPACITY_EXHAUSTED to a 1 minute cooldown", () => {
    const body = JSON.stringify({
      error: {
        code: 503,
        message: "No capacity available for model claude-sonnet-4-6 on the server",
        details: [
          { reason: "MODEL_CAPACITY_EXHAUSTED" }
        ]
      }
    });
    expect(pool.parseQuotaCooldown(body)).toBe(60_000);
    expect(pool.shouldImmediateQuotaCooldown(503, body)).toBe(true);
  });

  it("does not force immediate cooldown for 429 without an explicit reset window", () => {
    const body = JSON.stringify({ error: { message: "Quota exceeded" } });
    expect(pool.shouldImmediateQuotaCooldown(429, body)).toBe(false);
  });

  it("returns null for invalid JSON", () => {
    expect(pool.parseQuotaCooldown("not json")).toBeNull();
  });

  it("returns null for empty error body", () => {
    expect(pool.parseQuotaCooldown("{}")).toBeNull();
  });

  it("is case-insensitive", () => {
    const body = JSON.stringify({ error: { message: "RESET AFTER 10M" } });
    expect(pool.parseQuotaCooldown(body)).toBe(10 * 60_000);
  });
});

// ── getActiveConnections filtering ──────────────────────────────────────────

describe("getActiveConnections — filtering", () => {
  let tmp, pool;
  beforeEach(() => {
    tmp = createTempDb();
    pool = loadTokenPool(tmp.DATA_DIR);
  });
  afterEach(() => tmp.cleanup());

  it("returns empty array when db.json does not exist", () => {
    fs.rmSync(tmp.dbPath);
    expect(pool.getAllActiveConnections("antigravity")).toEqual([]);
  });

  it("returns empty array when db.json has no providerConnections key", () => {
    fs.writeFileSync(tmp.dbPath, JSON.stringify({}));
    expect(pool.getAllActiveConnections("antigravity")).toEqual([]);
  });

  it("filters out connections for different providers", () => {
    const other = makeConn({ provider: "copilot" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [other] }));
    expect(pool.getAllActiveConnections("antigravity")).toHaveLength(0);
  });

  it("filters out isActive:false connections", () => {
    const conn = makeConn({ isActive: false });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));
    expect(pool.getAllActiveConnections("antigravity")).toHaveLength(0);
  });

  it("filters out connections without accessToken", () => {
    const conn = makeConn({ accessToken: "" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));
    expect(pool.getAllActiveConnections("antigravity")).toHaveLength(0);
  });

  it("filters out expired tokens that have no refreshToken", () => {
    const pastDate = new Date(Date.now() - 1000).toISOString();
    const conn = makeConn({ expiresAt: pastDate, refreshToken: null });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));
    expect(pool.getAllActiveConnections("antigravity")).toHaveLength(0);
  });

  it("keeps expired token if it has a refreshToken (can be refreshed)", () => {
    const pastDate = new Date(Date.now() - 1000).toISOString();
    const conn = makeConn({ expiresAt: pastDate, refreshToken: "reftok" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));
    expect(pool.getAllActiveConnections("antigravity")).toHaveLength(1);
  });

  it("keeps non-expired token regardless of refreshToken presence", () => {
    const futureDate = new Date(Date.now() + 3600_000).toISOString();
    const conn = makeConn({ expiresAt: futureDate, refreshToken: null });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));
    expect(pool.getAllActiveConnections("antigravity")).toHaveLength(1);
  });

  it("sorts by priority ascending", () => {
    const low = makeConn({ id: "low", priority: 10 });
    const high = makeConn({ id: "high", priority: 1 });
    const mid = makeConn({ id: "mid", priority: 5 });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [low, mid, high] }));
    const result = pool.getAllActiveConnections("antigravity");
    expect(result.map(c => c.id)).toEqual(["high", "mid", "low"]);
  });

  it("treats missing priority as 999 (lowest priority)", () => {
    const noPriority = makeConn({ id: "no-prio", priority: undefined });
    const withPriority = makeConn({ id: "with-prio", priority: 1 });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [noPriority, withPriority] }));
    const result = pool.getAllActiveConnections("antigravity");
    expect(result[0].id).toBe("with-prio");
    expect(result[1].id).toBe("no-prio");
  });

  it("handles malformed db.json gracefully", () => {
    fs.writeFileSync(tmp.dbPath, "{ INVALID JSON");
    expect(pool.getAllActiveConnections("antigravity")).toEqual([]);
  });
});

describe("getAllActiveConnections — stored model quota exhaustion", () => {
  let tmp, pool;
  beforeEach(() => {
    tmp = createTempDb();
    pool = loadTokenPool(tmp.DATA_DIR);
  });
  afterEach(() => tmp.cleanup());

  it("skips accounts whose stored quota for the requested model is zero", () => {
    const exhausted = makeConn({
      id: "exhausted",
      priority: 1,
      modelQuotaStatus: {
        "claude-sonnet-4-6": {
          remainingPercentage: 0,
          exhausted: true,
        },
      },
    });
    const healthy = makeConn({
      id: "healthy",
      priority: 2,
      modelQuotaStatus: {
        "claude-sonnet-4-6": {
          remainingPercentage: 42,
          exhausted: false,
        },
      },
    });

    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [exhausted, healthy] }));

    const result = pool.getAllActiveConnections("antigravity", "claude-sonnet-4-6");
    expect(result.map(c => c.id)).toEqual(["healthy"]);
  });

  it("returns no accounts when all stored quotas for the requested model are zero", () => {
    const c1 = makeConn({
      id: "c1",
      priority: 1,
      modelQuotaStatus: {
        "claude-sonnet-4-6": {
          remainingPercentage: 0,
          exhausted: true,
        },
      },
    });
    const c2 = makeConn({
      id: "c2",
      priority: 2,
      modelQuotaStatus: {
        "claude-sonnet-4-6": {
          remainingPercentage: 0,
          exhausted: true,
        },
      },
    });

    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [c1, c2] }));

    expect(pool.getAllActiveConnections("antigravity", "claude-sonnet-4-6")).toEqual([]);
  });
});

describe("unsupported models (404 from upstream)", () => {
  const MODEL = "gemini-4-carbon-medium";
  let tmp, pool;
  beforeEach(() => {
    tmp = createTempDb();
    pool = loadTokenPool(tmp.DATA_DIR);
  });
  afterEach(() => tmp.cleanup());

  const writeDb = (conns, settings = {}) =>
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: conns, settings }));
  const readConn = (id) =>
    JSON.parse(fs.readFileSync(tmp.dbPath, "utf8")).providerConnections.find((c) => c.id === id);

  it("persists the mark on the account for 24h", () => {
    writeDb([makeConn({ id: "pro" })]);
    const before = Date.now();

    pool.markModelUnsupported("pro", MODEL);

    const entry = readConn("pro").unsupportedModels[MODEL];
    expect(new Date(entry.since).getTime()).toBeGreaterThanOrEqual(before);
    expect(new Date(entry.until).getTime() - new Date(entry.since).getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it("skips marked accounts for that model only (rr-lru)", () => {
    writeDb([makeConn({ id: "pro", priority: 1 }), makeConn({ id: "ultra", priority: 2 })]);
    pool.markModelUnsupported("pro", MODEL);

    expect(pool.getAllActiveConnections("antigravity", MODEL).map((c) => c.id)).toEqual(["ultra"]);
    expect(pool.getAllActiveConnections("antigravity", "gemini-3.8-flash-medium").map((c) => c.id)).toEqual(["pro", "ultra"]);
  });

  it("skips marked accounts in sticky mode too", () => {
    writeDb(
      [makeConn({ id: "pro", lastUsedAt: "2026-11-26T10:00:00.000Z" }), makeConn({ id: "ultra", lastUsedAt: "2026-11-26T09:00:00.000Z" })],
      { tokenSwapStrategy: "sticky" },
    );
    pool.markModelUnsupported("pro", MODEL);

    expect(pool.getAllActiveConnections("antigravity", MODEL).map((c) => c.id)).toEqual(["ultra"]);
  });

  it("falls back to all accounts when every account is marked", () => {
    writeDb([makeConn({ id: "a", priority: 1 }), makeConn({ id: "b", priority: 2 })]);
    pool.markModelUnsupported("a", MODEL);
    pool.markModelUnsupported("b", MODEL);

    expect(pool.getAllActiveConnections("antigravity", MODEL).map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("ignores expired marks", () => {
    writeDb([
      makeConn({
        id: "pro",
        priority: 1,
        unsupportedModels: { [MODEL]: { since: "2026-01-01T00:00:00.000Z", until: "2026-01-02T00:00:00.000Z" } },
      }),
      makeConn({ id: "ultra", priority: 2 }),
    ]);

    expect(pool.getAllActiveConnections("antigravity", MODEL).map((c) => c.id)).toEqual(["pro", "ultra"]);
  });

  it("clears the mark after the account succeeds with the model", () => {
    writeDb([makeConn({ id: "pro" })]);
    pool.markModelUnsupported("pro", MODEL);

    pool.clearModelUnsupported(readConn("pro"), MODEL);

    expect(readConn("pro").unsupportedModels).toBeUndefined();
  });

  it("does not write db.json when clearing an account with no mark", () => {
    writeDb([makeConn({ id: "pro" })]);
    const mtime = fs.statSync(tmp.dbPath).mtimeMs;

    pool.clearModelUnsupported(readConn("pro"), MODEL);

    expect(fs.statSync(tmp.dbPath).mtimeMs).toBe(mtime);
  });

  it("reports marked accounts in the availability summary", () => {
    writeDb([makeConn({ id: "pro" }), makeConn({ id: "ultra" })]);
    pool.markModelUnsupported("pro", MODEL);

    const summary = pool.getTokenSwapAvailabilitySummary("antigravity", MODEL);
    expect(summary.eligible).toBe(1);
    expect(summary.reasons.modelUnsupported).toBe(1);
    expect(summary.summaryText).toBe("1/2 account(s) eligible, skipped 1 (1 model unsupported)");
  });
});

describe("autoDisableAccountIfSonnetQuotaZero", () => {
  let tmp, pool;
  beforeEach(() => {
    tmp = createTempDb();
    pool = loadTokenPool(tmp.DATA_DIR);
  });
  afterEach(() => tmp.cleanup());

  it("disables an active Antigravity account when Sonnet 4.6 quota is zero", () => {
    const conn = makeConn({
      id: "sonnet-zero",
      modelQuotaStatus: {
        "claude-sonnet-4-6": {
          remainingPercentage: 0,
          exhausted: true,
        },
      },
    });

    fs.writeFileSync(tmp.dbPath, JSON.stringify({
      providerConnections: [conn],
      settings: { mitmAntigravityAutoDisableOnSonnetZero: true },
    }));

    expect(pool.autoDisableAccountIfSonnetQuotaZero(conn, { statusCode: 429 })).toBe(true);

    const db = JSON.parse(fs.readFileSync(tmp.dbPath, "utf8"));
    expect(db.providerConnections[0].isActive).toBe(false);
    expect(db.providerConnections[0].autoDisabledReason).toBe("sonnet_4_6_quota_zero");
    expect(db.providerConnections[0].lastError).toContain("Claude Sonnet 4.6 quota is 0%");
  });

  it("does not disable when the setting is off", () => {
    const conn = makeConn({
      id: "setting-off",
      modelQuotaStatus: {
        "claude-sonnet-4-6": {
          remainingPercentage: 0,
          exhausted: true,
        },
      },
    });

    fs.writeFileSync(tmp.dbPath, JSON.stringify({
      providerConnections: [conn],
      settings: { mitmAntigravityAutoDisableOnSonnetZero: false },
    }));

    expect(pool.autoDisableAccountIfSonnetQuotaZero(conn, { statusCode: 503 })).toBe(false);

    const db = JSON.parse(fs.readFileSync(tmp.dbPath, "utf8"));
    expect(db.providerConnections[0].isActive).toBe(true);
  });

  it("does not disable when Sonnet 4.6 quota is still available", () => {
    const conn = makeConn({
      id: "sonnet-available",
      modelQuotaStatus: {
        "claude-sonnet-4-6": {
          remainingPercentage: 12,
          exhausted: false,
        },
      },
    });

    fs.writeFileSync(tmp.dbPath, JSON.stringify({
      providerConnections: [conn],
      settings: { mitmAntigravityAutoDisableOnSonnetZero: true },
    }));

    expect(pool.autoDisableAccountIfSonnetQuotaZero(conn, { statusCode: 429 })).toBe(false);

    const db = JSON.parse(fs.readFileSync(tmp.dbPath, "utf8"));
    expect(db.providerConnections[0].isActive).toBe(true);
  });
});

// ── isTokenSwapEnabled ───────────────────────────────────────────────────────

describe("isTokenSwapEnabled", () => {
  let tmp, pool;
  beforeEach(() => {
    tmp = createTempDb();
    pool = loadTokenPool(tmp.DATA_DIR);
  });
  afterEach(() => tmp.cleanup());

  it("returns true when settings.tokenSwapEnabled=true and provider connections exist", () => {
    fs.writeFileSync(tmp.dbPath, JSON.stringify({
      providerConnections: [makeConn()],
      settings: { tokenSwapEnabled: true },
    }));
    expect(pool.isTokenSwapEnabled("antigravity")).toBe(true);
  });

  it("returns true when settings.tokenSwapEnabled=true even if current connections are inactive", () => {
    fs.writeFileSync(tmp.dbPath, JSON.stringify({
      providerConnections: [makeConn({ isActive: false })],
      settings: { tokenSwapEnabled: true },
    }));
    expect(pool.isTokenSwapEnabled("antigravity")).toBe(true);
  });

  it("returns true when settings.tokenSwapEnabled=true even if provider has no configured connections", () => {
    fs.writeFileSync(tmp.dbPath, JSON.stringify({
      providerConnections: [],
      settings: { tokenSwapEnabled: true },
    }));
    expect(pool.isTokenSwapEnabled("antigravity")).toBe(true);
  });

  it("returns false when active connections exist but tokenSwapEnabled not set", () => {
    fs.writeFileSync(tmp.dbPath, JSON.stringify({
      providerConnections: [makeConn()],
    }));
    expect(pool.isTokenSwapEnabled("antigravity")).toBe(false);
  });

  it("returns false when tokenSwapEnabled=false even with active connections", () => {
    fs.writeFileSync(tmp.dbPath, JSON.stringify({
      providerConnections: [makeConn()],
      settings: { tokenSwapEnabled: false },
    }));
    expect(pool.isTokenSwapEnabled("antigravity")).toBe(false);
  });

  it("returns true for unknown provider when the global token-swap toggle is enabled", () => {
    fs.writeFileSync(tmp.dbPath, JSON.stringify({
      providerConnections: [makeConn()],
      settings: { tokenSwapEnabled: true },
    }));
    expect(pool.isTokenSwapEnabled("github-copilot")).toBe(true);
  });

  it("returns false when db.json does not exist", () => {
    fs.rmSync(tmp.dbPath);
    expect(pool.isTokenSwapEnabled("antigravity")).toBe(false);
  });
});

// ── getNextConnection (least-recently-used round-robin) ─────────────────────

describe("getNextConnection — least-recently-used round-robin", () => {
  let tmp, pool;
  beforeEach(() => {
    tmp = createTempDb();
    pool = loadTokenPool(tmp.DATA_DIR);
  });
  afterEach(() => tmp.cleanup());

  it("returns null when no active connections", () => {
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [] }));
    expect(pool.getNextConnection("antigravity")).toBeNull();
  });

  it("always returns same connection when only one exists (no RR needed)", () => {
    const conn = makeConn({ id: "only" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));
    expect(pool.getNextConnection("antigravity").id).toBe("only");
    expect(pool.getNextConnection("antigravity").id).toBe("only");
    expect(pool.getNextConnection("antigravity").id).toBe("only");
  });

  it("selects the least recently used connection first", () => {
    const c1 = makeConn({ id: "c1", priority: 1, lastUsedAt: "2026-04-11T09:00:00.000Z" });
    const c2 = makeConn({ id: "c2", priority: 2, lastUsedAt: "2026-04-11T08:00:00.000Z" });
    const c3 = makeConn({ id: "c3", priority: 3, lastUsedAt: "2026-04-11T07:00:00.000Z" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [c1, c2, c3] }));

    expect(pool.getNextConnection("antigravity").id).toBe("c3");
  });

  it("prefers never-used accounts before previously used ones", () => {
    const fresh = makeConn({ id: "fresh", priority: 3, lastUsedAt: null });
    const older = makeConn({ id: "older", priority: 2, lastUsedAt: "2026-04-11T08:00:00.000Z" });
    const newer = makeConn({ id: "newer", priority: 1, lastUsedAt: "2026-04-11T09:00:00.000Z" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [newer, older, fresh] }));

    expect(pool.getNextConnection("antigravity").id).toBe("fresh");
  });

  it("advances naturally after markAccountUsed updates lastUsedAt", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-11T10:00:00.000Z"));

    const c1 = makeConn({ id: "c1", priority: 1, lastUsedAt: "2026-04-11T07:00:00.000Z" });
    const c2 = makeConn({ id: "c2", priority: 2, lastUsedAt: "2026-04-11T08:00:00.000Z" });
    const c3 = makeConn({ id: "c3", priority: 3, lastUsedAt: "2026-04-11T09:00:00.000Z" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [c1, c2, c3] }));

    expect(pool.getNextConnection("antigravity").id).toBe("c1");

    pool.markAccountUsed("c1");

    const db = JSON.parse(fs.readFileSync(tmp.dbPath, "utf-8"));
    const updated = db.providerConnections.find((conn) => conn.id === "c1");
    expect(updated.lastUsedAt).toBeTruthy();
    expect(updated.consecutiveUseCount).toBeUndefined();

    expect(pool.getNextConnection("antigravity").id).toBe("c2");
    vi.useRealTimers();
  });

  it("skips cooldown accounts in round-robin", () => {
    const c1 = makeConn({ id: "c1", priority: 1 });
    const c2 = makeConn({ id: "c2", priority: 2 });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [c1, c2] }));

    pool.setCooldown("c1", 60_000);
    // Only c2 available
    const next = pool.getNextConnection("antigravity");
    expect(next.id).toBe("c2");
  });
});

// ── triggerRefreshIfNeeded ───────────────────────────────────────────────────
// Note: tokenPool.js uses CJS require("http") internally — it captures the module
// reference at require-time. We spy on http.request before loading the pool module.

describe("triggerRefreshIfNeeded", () => {
  let tmp, pool, httpSpy;

  beforeEach(() => {
    tmp = createTempDb();
    vi.clearAllMocks();
  });
  afterEach(() => {
    httpSpy?.mockRestore();
    tmp.cleanup();
  });

  it("does not make HTTP request when no refreshToken exists (even if expiresAt is null)", async () => {
    httpSpy = vi.spyOn(http, "request").mockReturnValue({ on: vi.fn(), end: vi.fn() });
    pool = loadTokenPool(tmp.DATA_DIR);
    const conn = makeConn({ expiresAt: null, refreshToken: null });
    const result = await pool.triggerRefreshIfNeeded(conn);
    expect(httpSpy).not.toHaveBeenCalled();
    expect(result).toEqual(conn);
  });

  it("fires HTTP request when expiresAt is not set but refreshToken exists", async () => {
    const mockRes = {
      on: vi.fn((event, handler) => {
        if (event === "end") handler();
        return mockRes;
      }),
    };
    const mockReq = {
      on: vi.fn(),
      end: vi.fn(() => {
        const db = JSON.parse(fs.readFileSync(tmp.dbPath, "utf-8"));
        db.providerConnections[0].accessToken = "tok-new-from-null-expiry";
        db.providerConnections[0].expiresAt = new Date(Date.now() + 3600_000).toISOString();
        fs.writeFileSync(tmp.dbPath, JSON.stringify(db));
        httpSpy.mock.calls[0][1](mockRes);
      }),
    };
    httpSpy = vi.spyOn(http, "request").mockReturnValue(mockReq);
    pool = loadTokenPool(tmp.DATA_DIR);

    const conn = makeConn({ id: "missing-expiry-conn", provider: "codex", expiresAt: null, refreshToken: "reftok" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));
    const result = await pool.triggerRefreshIfNeeded(conn);

    expect(httpSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "POST",
        path: `/api/providers/missing-expiry-conn/test`,
      }),
      expect.any(Function)
    );
    expect(mockReq.end).toHaveBeenCalled();
    expect(result.accessToken).toBe("tok-new-from-null-expiry");
  });

  it("does not make HTTP request when token expires far in future (>5min)", async () => {
    httpSpy = vi.spyOn(http, "request").mockReturnValue({ on: vi.fn(), end: vi.fn() });
    pool = loadTokenPool(tmp.DATA_DIR);
    const futureDate = new Date(Date.now() + 10 * 60_000).toISOString(); // 10 min
    const conn = makeConn({ expiresAt: futureDate, refreshToken: "reftok" });
    const result = await pool.triggerRefreshIfNeeded(conn);
    expect(httpSpy).not.toHaveBeenCalled();
    expect(result).toEqual(conn);
  });

  it("does not make HTTP request when no refreshToken exists", async () => {
    httpSpy = vi.spyOn(http, "request").mockReturnValue({ on: vi.fn(), end: vi.fn() });
    pool = loadTokenPool(tmp.DATA_DIR);
    const nearExpiry = new Date(Date.now() + 3 * 60_000).toISOString();
    const conn = makeConn({ expiresAt: nearExpiry, refreshToken: null });
    const result = await pool.triggerRefreshIfNeeded(conn);
    expect(httpSpy).not.toHaveBeenCalled();
    expect(result).toEqual(conn);
  });

  it("fires HTTP request when token expires within 5min (near expiry)", async () => {
    const mockRes = {
      on: vi.fn((event, handler) => {
        if (event === "end") handler();
        return mockRes;
      }),
    };
    const mockReq = {
      on: vi.fn(),
      end: vi.fn(() => {
        const db = JSON.parse(fs.readFileSync(tmp.dbPath, "utf-8"));
        db.providerConnections[0].accessToken = "tok-new";
        fs.writeFileSync(tmp.dbPath, JSON.stringify(db));
        httpSpy.mock.calls[0][1](mockRes);
      }),
    };
    httpSpy = vi.spyOn(http, "request").mockReturnValue(mockReq);
    pool = loadTokenPool(tmp.DATA_DIR);

    const nearExpiry = new Date(Date.now() + 3 * 60_000).toISOString(); // 3 min
    const conn = makeConn({ id: "refresh-me", provider: "codex", expiresAt: nearExpiry, refreshToken: "reftok" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));
    const result = await pool.triggerRefreshIfNeeded(conn);

    expect(httpSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "POST",
        path: `/api/providers/refresh-me/test`,
      }),
      expect.any(Function)
    );
    expect(mockReq.end).toHaveBeenCalled();
    expect(result.accessToken).toBe("tok-new");
  });

  it("sends internal CLI token when refreshing Antigravity near-expiry tokens through the provider test route", async () => {
    const cliToken = seedCliTokenFiles(tmp.DATA_DIR);
    const mockRes = {
      on: vi.fn((event, handler) => {
        if (event === "end") handler();
        return mockRes;
      }),
    };
    const mockReq = {
      on: vi.fn(),
      end: vi.fn(() => {
        const db = JSON.parse(fs.readFileSync(tmp.dbPath, "utf-8"));
        db.providerConnections[0].accessToken = "tok-ag-new";
        fs.writeFileSync(tmp.dbPath, JSON.stringify(db));
        httpSpy.mock.calls[0][1](mockRes);
      }),
    };
    httpSpy = vi.spyOn(http, "request").mockReturnValue(mockReq);
    pool = loadTokenPool(tmp.DATA_DIR);

    const nearExpiry = new Date(Date.now() + 3 * 60_000).toISOString();
    const conn = makeConn({ id: "antigravity-near-expiry", expiresAt: nearExpiry, refreshToken: "ag-refresh" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));

    const result = await pool.triggerRefreshIfNeeded(conn);

    expect(httpSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "POST",
        path: "/api/providers/antigravity-near-expiry/test",
        headers: expect.objectContaining({ "x-9r-cli-token": cliToken }),
      }),
      expect.any(Function)
    );
    expect(result.accessToken).toBe("tok-ag-new");
  });

  it("fires HTTP request when token is already expired", async () => {
    const mockRes = {
      on: vi.fn((event, handler) => {
        if (event === "end") handler();
        return mockRes;
      }),
    };
    const mockReq = {
      on: vi.fn(),
      end: vi.fn(() => {
        httpSpy.mock.calls[0][1](mockRes);
      }),
    };
    httpSpy = vi.spyOn(http, "request").mockReturnValue(mockReq);
    pool = loadTokenPool(tmp.DATA_DIR);

    const pastDate = new Date(Date.now() - 60_000).toISOString(); // 1 min ago
    const conn = makeConn({ id: "expired-conn", provider: "codex", expiresAt: pastDate, refreshToken: "reftok" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));
    const result = await pool.triggerRefreshIfNeeded(conn);

    expect(httpSpy).toHaveBeenCalled();
    expect(result.id).toBe("expired-conn");
  });

  it("waits on one in-flight expiry refresh for concurrent requests", async () => {
    let responseCallback;
    const mockRes = {
      on: vi.fn((event, handler) => {
        if (event === "data") handler(Buffer.from(JSON.stringify({ valid: true, refreshed: true })));
        if (event === "end") handler();
        return mockRes;
      }),
    };
    const mockReq = {
      on: vi.fn(),
      end: vi.fn(),
    };
    httpSpy = vi.spyOn(http, "request").mockImplementation((options, callback) => {
      responseCallback = callback;
      return mockReq;
    });
    pool = loadTokenPool(tmp.DATA_DIR);

    const nearExpiry = new Date(Date.now() + 3 * 60_000).toISOString();
    const conn = makeConn({ id: "concurrent-refresh", provider: "codex", expiresAt: nearExpiry, refreshToken: "reftok" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));

    const first = pool.triggerRefreshIfNeeded(conn);
    const second = pool.triggerRefreshIfNeeded(conn);

    expect(httpSpy).toHaveBeenCalledTimes(1);

    const db = JSON.parse(fs.readFileSync(tmp.dbPath, "utf-8"));
    db.providerConnections[0].accessToken = "tok-shared-refresh";
    db.providerConnections[0].expiresAt = new Date(Date.now() + 3600_000).toISOString();
    fs.writeFileSync(tmp.dbPath, JSON.stringify(db));
    responseCallback(mockRes);

    const [firstResult, secondResult] = await Promise.all([first, second]);
    expect(firstResult.accessToken).toBe("tok-shared-refresh");
    expect(secondResult.accessToken).toBe("tok-shared-refresh");
  });
});

describe("forceRefreshConnection", () => {
  let tmp, pool, httpSpy;

  beforeEach(() => {
    tmp = createTempDb();
    vi.clearAllMocks();
  });
  afterEach(() => {
    httpSpy?.mockRestore();
    tmp.cleanup();
  });

  it("forces refresh through the provider test route with internal CLI token", async () => {
    const cliToken = seedCliTokenFiles(tmp.DATA_DIR);
    const mockRes = {
      on: vi.fn((event, handler) => {
        if (event === "data") handler(Buffer.from(JSON.stringify({ valid: true, refreshed: true })));
        if (event === "end") handler();
        return mockRes;
      }),
    };
    const mockReq = {
      on: vi.fn(),
      write: vi.fn(),
      end: vi.fn(() => {
        const db = JSON.parse(fs.readFileSync(tmp.dbPath, "utf-8"));
        db.providerConnections[0].accessToken = "tok-forced-new";
        db.providerConnections[0].expiresAt = new Date(Date.now() + 3600_000).toISOString();
        fs.writeFileSync(tmp.dbPath, JSON.stringify(db));
        httpSpy.mock.calls[0][1](mockRes);
      }),
    };
    httpSpy = vi.spyOn(http, "request").mockReturnValue(mockReq);
    pool = loadTokenPool(tmp.DATA_DIR);

    const futureDate = new Date(Date.now() + 30 * 60_000).toISOString();
    const conn = makeConn({ id: "force-refresh-me", expiresAt: futureDate, refreshToken: "reftok" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));

    const result = await pool.forceRefreshConnection(conn);

    expect(httpSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "POST",
        path: "/api/providers/force-refresh-me/test",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
          "x-9r-cli-token": cliToken,
        }),
      }),
      expect.any(Function)
    );
    expect(mockReq.write).toHaveBeenCalledWith(JSON.stringify({ forceRefresh: true }));
    expect(result.refreshed).toBe(true);
    expect(result.connection.accessToken).toBe("tok-forced-new");
  });

  it("returns API refresh failure details when the provider test endpoint fails", async () => {
    const mockRes = {
      statusCode: 500,
      on: vi.fn((event, handler) => {
        if (event === "data") handler(Buffer.from(JSON.stringify({ valid: false, error: "Refresh token revoked" })));
        if (event === "end") handler();
        return mockRes;
      }),
    };
    const mockReq = {
      on: vi.fn(),
      write: vi.fn(),
      end: vi.fn(() => {
        httpSpy.mock.calls[0][1](mockRes);
      }),
    };
    httpSpy = vi.spyOn(http, "request").mockReturnValue(mockReq);
    pool = loadTokenPool(tmp.DATA_DIR);

    const conn = makeConn({ id: "force-refresh-fail", refreshToken: "reftok" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));

    const result = await pool.forceRefreshConnection(conn);

    expect(result.refreshed).toBe(false);
    expect(result.valid).toBe(false);
    expect(result.statusCode).toBe(500);
    expect(result.errorType).toBe("api_error");
    expect(result.error).toBe("Refresh token revoked");
  });

  it("returns request error details when the provider test request fails", async () => {
    const mockReq = {
      on: vi.fn((event, handler) => {
        if (event === "error") handler(new Error("connect ECONNREFUSED 127.0.0.1:20128"));
        return mockReq;
      }),
      write: vi.fn(),
      end: vi.fn(),
    };
    httpSpy = vi.spyOn(http, "request").mockReturnValue(mockReq);
    pool = loadTokenPool(tmp.DATA_DIR);

    const conn = makeConn({ id: "force-refresh-request-error", refreshToken: "reftok" });
    fs.writeFileSync(tmp.dbPath, JSON.stringify({ providerConnections: [conn] }));

    const result = await pool.forceRefreshConnection(conn);

    expect(result.refreshed).toBe(false);
    expect(result.valid).toBe(false);
    expect(result.errorType).toBe("request_error");
    expect(result.error).toContain("ECONNREFUSED");
  });
});

// ── Module exports contract ──────────────────────────────────────────────────

describe("module exports", () => {
  let tmp, pool;
  beforeEach(() => {
    tmp = createTempDb();
    pool = loadTokenPool(tmp.DATA_DIR);
  });
  afterEach(() => tmp.cleanup());

  it("exports all required functions from the plan", () => {
    expect(typeof pool.isTokenSwapEnabled).toBe("function");
    expect(typeof pool.getNextConnection).toBe("function");
    expect(typeof pool.getAllActiveConnections).toBe("function");
    expect(typeof pool.triggerRefreshIfNeeded).toBe("function");
    expect(typeof pool.setCooldown).toBe("function");
    expect(typeof pool.parseQuotaCooldown).toBe("function");
  });
});
