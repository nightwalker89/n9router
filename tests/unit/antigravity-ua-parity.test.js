// One version constant and one UA builder, both owned by open-sse/providers/shared.js.
// n9router retired the MITM IDE-version rewrite, so there is no second copy to keep in sync.
import { describe, expect, it } from "vitest";
import {
  ANTIGRAVITY_IDE_USER_AGENT,
  ANTIGRAVITY_IDE_VERSION,
  buildAntigravityUserAgent,
} from "../../open-sse/providers/shared.js";
import antigravity from "../../open-sse/providers/registry/antigravity.js";
import { AntigravityExecutor } from "../../open-sse/executors/antigravity.js";

const EXPECTED_VERSION = "2.33.0";

describe("Antigravity UA parity", () => {
  it("builds the Hub UA as antigravity/hub/<version> darwin/arm64", () => {
    expect(buildAntigravityUserAgent("9.9.9")).toBe("antigravity/hub/9.9.9 darwin/arm64");
  });

  it("keeps the version and the executor UA on one source", () => {
    expect(ANTIGRAVITY_IDE_VERSION).toBe(EXPECTED_VERSION);
    expect(ANTIGRAVITY_IDE_USER_AGENT).toBe(buildAntigravityUserAgent(ANTIGRAVITY_IDE_VERSION));
    expect(ANTIGRAVITY_IDE_USER_AGENT).toBe(`antigravity/hub/${EXPECTED_VERSION} darwin/arm64`);
  });

  it("executor and registry both emit the single-source UA", () => {
    const executor = new AntigravityExecutor();
    const headers = executor.buildHeaders({ accessToken: "tok" }, true);

    expect(antigravity.transport.headers["User-Agent"]).toBe(ANTIGRAVITY_IDE_USER_AGENT);
    expect(antigravity.oauth.loadCodeAssistUserAgent).toBe(ANTIGRAVITY_IDE_USER_AGENT);
    expect(headers["User-Agent"]).toBe(ANTIGRAVITY_IDE_USER_AGENT);
  });

  it("streaming calls send Accept: text/event-stream", () => {
    const executor = new AntigravityExecutor();
    expect(executor.buildHeaders({ accessToken: "tok" }, true)["Accept"]).toBe("text/event-stream");
  });

  it("non-streaming calls send no Accept header", () => {
    const executor = new AntigravityExecutor();
    expect(executor.buildHeaders({ accessToken: "tok" }, false)).not.toHaveProperty("Accept");
  });
});
