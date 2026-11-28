import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const legacySettings = {
  mitmAntigravityIdeVersionOverrideEnabled: true,
  mitmAntigravityIdeVersion: "1.24.0",
  mitmAntigravityPayloadGuardEnabled: false,
};

describe("retired Antigravity settings", () => {
  let dataDir;
  let dbFile;
  let db;

  beforeAll(async () => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "n9router-antigravity-settings-"));
    dbFile = path.join(dataDir, "db.json");
    fs.writeFileSync(dbFile, JSON.stringify({ settings: { periodicDbBackupsEnabled: false } }));
    vi.stubEnv("DATA_DIR", dataDir);
    db = await import("../../src/lib/localDb.js");
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    fs.rmSync(dataDir, { recursive: true, force: true });
  });

  it("drops legacy values on disk reads, settings updates, and both import paths", async () => {
    const settings = { ...legacySettings, mitmAntigravityHostRewriteEnabled: false, periodicDbBackupsEnabled: false };
    const checkStoredSettings = () => {
      const persisted = JSON.parse(fs.readFileSync(dbFile, "utf8")).settings;
      for (const key of Object.keys(legacySettings)) expect(persisted).not.toHaveProperty(key);
      expect(persisted.mitmAntigravityHostRewriteEnabled).toBe(false);
    };

    fs.writeFileSync(dbFile, JSON.stringify({ settings }));
    await db.getSettings();
    checkStoredSettings();

    await db.updateSettings(settings);
    checkStoredSettings();

    await db.importDb({ settings });
    checkStoredSettings();

    await db.selectiveImportDb({ settings }, { settings: "overwrite" });
    checkStoredSettings();
  });
});
