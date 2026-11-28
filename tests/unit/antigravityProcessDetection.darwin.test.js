import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const LIB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/lib/antigravity-ide-lib.js");

// Real-process test: 9router is often started from the Antigravity IDE's
// integrated terminal, which makes the IDE main executable an ancestor of the
// server. Detection must still report it as running.
describe.runIf(process.platform === "darwin")("antigravity process detection (real macOS processes)", () => {
  let dir;
  let bundle;
  let child;

  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "agy-detect-"));
    bundle = path.join(dir, "Fake AGY Test.app");
    child = path.join(dir, "child.mjs");
    fs.writeFileSync(child, [
      `const { detectAntigravityProcesses } = await import(${JSON.stringify(LIB)});`,
      `const target = { processSearch: { darwin: [${JSON.stringify(bundle)}] } };`,
      `console.log(JSON.stringify(detectAntigravityProcesses(target, { platform: "darwin" })));`,
    ].join("\n"));
  });

  afterAll(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  // Runs detection in a child of a process whose command is the bundle's main
  // executable (argv[0] set via `exec -a`). `; true` keeps the inner bash alive
  // as the parent instead of exec-replacing itself with node.
  function detectFromDescendantOfMain() {
    const main = `${bundle}/Contents/MacOS/Electron`;
    const inner = `${JSON.stringify(process.execPath)} ${JSON.stringify(child)}; true`;
    const result = spawnSync("bash", ["-c", `exec -a ${JSON.stringify(main)} bash -c ${JSON.stringify(inner)}`], {
      encoding: "utf8",
      timeout: 20_000,
    });
    expect(result.status, result.stderr).toBe(0);
    return JSON.parse(result.stdout.trim().split("\n").pop());
  }

  it("reports running when the app main executable is an ancestor of the server", () => {
    const status = detectFromDescendantOfMain();
    expect(status.running).toBe(true);
    expect(status.pids.length).toBeGreaterThan(0);
  });

  it("does not match its own detection commands when the app is not running", () => {
    const result = spawnSync(process.execPath, [child], { encoding: "utf8", timeout: 20_000 });
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout.trim().split("\n").pop())).toEqual({ running: false, pids: [] });
  });
});
