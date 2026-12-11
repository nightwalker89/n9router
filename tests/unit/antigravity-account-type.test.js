import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { inferAntigravityAccountType } from "../../src/lib/antigravity/accountType.js";

const mocks = vi.hoisted(() => ({ getConnection: vi.fn(), getUsage: vi.fn(), update: vi.fn() }));
vi.mock("open-sse/index.js", () => ({}));
vi.mock("@/lib/localDb", () => ({
  getProviderConnectionById: mocks.getConnection,
  updateProviderConnection: mocks.update,
}));
vi.mock("open-sse/services/usage.js", () => ({ getUsageForProvider: mocks.getUsage }));
vi.mock("@/lib/network/connectionProxy", () => ({ resolveConnectionProxyConfig: async () => ({}) }));

const { GET } = await import("../../src/app/api/usage/[connectionId]/route.js");

const freeTier = { id: "free-tier", name: "Antigravity" };
const freeUsage = {
  plan: "Antigravity",
  subscriptionInfo: {
    currentTier: freeTier,
    paidTier: { id: "free-tier", name: "Antigravity Starter Quota" },
  },
  quotas: { gemini_weekly: { used: 10, total: 100 } },
};

describe("Antigravity quota refresh with saved usage", () => {
  const validationRequired = [{ tierId: "free-tier", reasonCode: "VALIDATION_REQUIRED" }];
  let tempDir;

  beforeEach(() => {
    vi.resetAllMocks();
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "n9r-antigravity-quota-"));
    vi.spyOn(os, "homedir").mockReturnValue(tempDir);
    const accountsDir = path.join(tempDir, ".antigravity_tools", "accounts");
    fs.mkdirSync(accountsDir, { recursive: true });
    fs.writeFileSync(path.join(accountsDir, "account.json"), JSON.stringify({
      email: "test@example.com",
      quota: {
        subscription_tier: "Google AI Pro",
        last_updated: 1785833360,
        models: [{ name: "gemini-4-carbon-high", percentage: 80 }],
      },
    }));
    mocks.getConnection.mockResolvedValue({
      id: "c1",
      email: "test@example.com",
      provider: "antigravity",
      authType: "oauth",
      accessToken: "token",
      expiresAt: "2099-01-01T00:00:00.000Z",
      accountType: "Ultra",
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  const refresh = () => GET(new Request("http://localhost/api/usage/c1"), {
    params: Promise.resolve({ connectionId: "c1" }),
  });

  it("reports verification separately from saved quota and leaves the stored tier intact", async () => {
    mocks.getUsage.mockResolvedValue({
      plan: "Unknown",
      quotas: {},
      subscriptionInfo: { ineligibleTiers: validationRequired },
    });

    const response = await refresh();

    expect(response.status).toBe(200);
    const usage = await response.json();
    expect(usage).toMatchObject({
      accountType: null,
      accountVerificationRequired: true,
      cachedAccountType: "Pro",
      source: "local-agt",
      quotaSnapshotAt: "2026-08-04T08:49:20.000Z",
      quotas: { "gemini-4-carbon-high": { remainingPercentage: 80 } },
    });
    expect(inferAntigravityAccountType(usage)).toBeNull();
    expect(mocks.update.mock.calls.every(([, update]) => !("accountType" in update))).toBe(true);
  });

  it.each([
    [freeUsage.subscriptionInfo, "Free"],
    [{ currentTier: freeTier, paidTier: { id: "g1-pro-tier" }, ineligibleTiers: validationRequired }, "Pro"],
  ])("saves the confirmed tier %j even when quota comes from a local snapshot", async (subscriptionInfo, accountType) => {
    mocks.getUsage.mockResolvedValue({ plan: "Antigravity", quotas: {}, subscriptionInfo });

    const response = await refresh();

    expect(await response.json()).toMatchObject({ accountType, accountVerificationRequired: false, source: "local-agt" });
    expect(mocks.update).toHaveBeenCalledWith("c1", expect.objectContaining({ accountType }));
  });
});

describe("Antigravity account tiers", () => {
  it("saves a downgrade from Pro to Free when usage refreshes", async () => {
    mocks.getConnection.mockResolvedValue({
      id: "c1",
      provider: "antigravity",
      authType: "oauth",
      accessToken: "token",
      expiresAt: "2099-01-01T00:00:00.000Z",
      accountType: "Pro",
    });
    mocks.getUsage.mockResolvedValue(freeUsage);

    const response = await GET(new Request("http://localhost/api/usage/c1"), {
      params: Promise.resolve({ connectionId: "c1" }),
    });

    expect(response.ok).toBe(true);
    expect(inferAntigravityAccountType(await response.json())).toBe("Free");
    expect(mocks.update).toHaveBeenCalledWith("c1", expect.objectContaining({ accountType: "Free" }));
  });

  it.each([
    [{ id: "g1-ultra-tier", name: "Google AI Ultra" }, "Ultra"],
    [{ id: "g1-pro-tier" }, "Pro"],
    [{ name: "Google One AI Plus" }, "Plus"],
  ])("prefers a paid tier over a free base tier (%j)", (paidTier, expected) => {
    expect(inferAntigravityAccountType({
      plan: "Antigravity Free",
      subscriptionInfo: { currentTier: freeTier, paidTier },
    })).toBe(expected);
  });

  it("uses the current tier ID when paid tier data is absent", () => {
    expect(inferAntigravityAccountType({
      plan: "Antigravity",
      currentTier: freeTier,
    })).toBe("Free");
  });

  it("keeps legacy plan labels usable and leaves unknown tiers unclassified", () => {
    expect(inferAntigravityAccountType({ plan: "Google AI Pro" })).toBe("Pro");
    expect(inferAntigravityAccountType({
      plan: "Antigravity",
      subscriptionInfo: { currentTier: { id: "standard-tier", name: "Antigravity" } },
    })).toBeNull();
  });
});
