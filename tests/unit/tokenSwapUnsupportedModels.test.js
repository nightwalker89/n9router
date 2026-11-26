import { describe, expect, it } from "vitest";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const {
  UNSUPPORTED_MODEL_TTL_MS,
  getActiveUnsupportedModels,
  isModelUnsupported,
  markUnsupported,
  removeModels,
} = require(path.resolve("../src/mitm/unsupportedModels.js"));

const NOW = new Date("2026-11-26T10:00:00.000Z").getTime();
const iso = (ms) => new Date(ms).toISOString();

describe("token-swap unsupported model list", () => {
  it("marks a model for 24h and prunes expired entries", () => {
    const map = markUnsupported({
      "old-model": { since: iso(NOW - 2 * UNSUPPORTED_MODEL_TTL_MS), until: iso(NOW - 1) },
    }, "gemini-4-carbon-medium", NOW);

    expect(UNSUPPORTED_MODEL_TTL_MS).toBe(24 * 60 * 60 * 1000);
    expect(map).toEqual({
      "gemini-4-carbon-medium": { since: iso(NOW), until: iso(NOW + UNSUPPORTED_MODEL_TTL_MS) },
    });
  });

  it("reports a model unsupported only while its entry is active", () => {
    const connection = { unsupportedModels: markUnsupported(null, "gemini-4-carbon-medium", NOW) };

    expect(isModelUnsupported(connection, "gemini-4-carbon-medium", NOW + 1000)).toBe(true);
    expect(isModelUnsupported(connection, "gemini-4-carbon-high", NOW)).toBe(false);
    expect(isModelUnsupported(connection, "gemini-4-carbon-medium", NOW + UNSUPPORTED_MODEL_TTL_MS + 1)).toBe(false);
    expect(isModelUnsupported({}, "gemini-4-carbon-medium", NOW)).toBe(false);
    expect(isModelUnsupported(connection, null, NOW)).toBe(false);
  });

  it("lists active entries sorted by model", () => {
    let map = markUnsupported(null, "gemini-4-carbon-medium", NOW);
    map = markUnsupported(map, "gemini-4-argon-high", NOW);
    map["expired"] = { since: iso(NOW - 10), until: iso(NOW - 1) };

    expect(getActiveUnsupportedModels(map, NOW).map((e) => e.model)).toEqual([
      "gemini-4-argon-high",
      "gemini-4-carbon-medium",
    ]);
    expect(getActiveUnsupportedModels(undefined, NOW)).toEqual([]);
  });

  it("removes models and reports whether anything changed", () => {
    const map = markUnsupported(markUnsupported(null, "a", NOW), "b", NOW);

    expect(removeModels(map, ["a"])).toEqual({ changed: true, map: { b: map.b } });
    expect(removeModels(map, ["a", "b"])).toEqual({ changed: true, map: null });
    expect(removeModels(map, ["c"])).toEqual({ changed: false, map });
    expect(removeModels(null, ["a"])).toEqual({ changed: false, map: null });
  });
});
