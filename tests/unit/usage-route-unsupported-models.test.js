import { beforeEach, describe, expect, it, vi } from "vitest";

// Token-swap marks an Antigravity account+model "unsupported" after a 404.
// A quota refresh that lists the model proves the account can use it, so the
// usage route must drop that mark (and keep marks for models still missing).
const mocks = vi.hoisted(() => ({ getConnection: vi.fn(), getUsage: vi.fn(), update: vi.fn() }));
vi.mock("open-sse/index.js", () => ({}));
vi.mock("../../src/lib/localDb.js", () => ({ getProviderConnectionById: mocks.getConnection, updateProviderConnection: mocks.update }));
vi.mock("open-sse/services/usage.js", () => ({ getUsageForProvider: mocks.getUsage }));
vi.mock("@/lib/network/connectionProxy", () => ({ resolveConnectionProxyConfig: async () => ({}) }));
vi.mock("@/lib/auth/dashboardPrivacy", () => ({ sanitizeDashboardResponse: async (value) => value }));

const { GET } = await import("../../src/app/api/usage/[connectionId]/route.js");
const call = () => GET(new Request("http://localhost/api/usage/c1"), { params: Promise.resolve({ connectionId: "c1" }) });

const mark = { since: "2026-11-26T10:00:00.000Z", until: "2099-01-01T00:00:00.000Z" };
const quota = { used: 10, total: 100, remainingPercentage: 90 };

function antigravityConnection(unsupportedModels) {
  return {
    id: "c1",
    provider: "antigravity",
    authType: "oauth",
    accessToken: "tok",
    expiresAt: "2099-01-01T00:00:00.000Z",
    unsupportedModels,
  };
}

beforeEach(() => vi.resetAllMocks());

describe("usage route clears token-swap unsupported-model marks", () => {
  it("drops marks for models the quota now lists and keeps the rest", async () => {
    mocks.getConnection.mockResolvedValue(antigravityConnection({
      "gemini-4-carbon-medium": mark,
      "gemini-4-argon-high": mark,
    }));
    mocks.getUsage.mockResolvedValue({ quotas: { "gemini-4-carbon-medium": quota } });

    await call();

    expect(mocks.update).toHaveBeenCalledOnce();
    expect(mocks.update.mock.calls[0][1].unsupportedModels).toEqual({ "gemini-4-argon-high": mark });
  });

  it("removes the field when no marks remain", async () => {
    mocks.getConnection.mockResolvedValue(antigravityConnection({ "gemini-4-carbon-medium": mark }));
    mocks.getUsage.mockResolvedValue({ quotas: { "gemini-4-carbon-medium": quota } });

    await call();

    const updates = mocks.update.mock.calls[0][1];
    expect("unsupportedModels" in updates).toBe(true);
    expect(updates.unsupportedModels).toBeUndefined();
  });

  it("leaves marks alone when the quota does not list the model", async () => {
    mocks.getConnection.mockResolvedValue(antigravityConnection({ "gemini-4-carbon-medium": mark }));
    mocks.getUsage.mockResolvedValue({ quotas: { "gemini-3.8-flash-medium": quota } });

    await call();

    expect(mocks.update.mock.calls[0][1]).not.toHaveProperty("unsupportedModels");
  });
});
