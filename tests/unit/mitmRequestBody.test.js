import { describe, expect, it } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import zlib from "zlib";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { decodeRequestBody } = require("../../src/mitm/logger.js");
const { applyRtkCompression } = require("../../src/mitm/rtkCompressor.js");

// Antigravity CLI gzips its streamGenerateContent request bodies.
const body = {
  project: "ide-project",
  model: "gemini-3.8-flash-high",
  request: { contents: [{ role: "user", parts: [{ text: "hello" }] }] },
};
const json = Buffer.from(JSON.stringify(body));

function rtkDbFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mitm-body-"));
  const file = path.join(dir, "db.json");
  fs.writeFileSync(file, JSON.stringify({ settings: { rtkEnabled: true } }));
  return file;
}

describe("MITM request body decoding", () => {
  it("decodes a gzip body and makes the headers match the plain body", () => {
    const gz = zlib.gzipSync(json);
    const headers = { "content-encoding": "gzip", "content-length": String(gz.length), "transfer-encoding": "chunked" };

    const out = decodeRequestBody(headers, gz);

    expect(JSON.parse(out.toString())).toEqual(body);
    expect(headers["content-encoding"]).toBeUndefined();
    expect(headers["transfer-encoding"]).toBeUndefined();
    expect(headers["content-length"]).toBe(String(json.length));
  });

  it("leaves plain bodies and undecodable bodies untouched", () => {
    const plainHeaders = { "content-length": String(json.length) };
    expect(decodeRequestBody(plainHeaders, json)).toBe(json);
    expect(plainHeaders).toEqual({ "content-length": String(json.length) });

    const bogus = Buffer.from("not gzip");
    const badHeaders = { "content-encoding": "gzip" };
    expect(decodeRequestBody(badHeaders, bogus)).toBe(bogus);
    expect(badHeaders["content-encoding"]).toBe("gzip");
  });

  it("lets token-swap RTK read a gzip request instead of failing on JSON.parse", async () => {
    const dbFile = rtkDbFile();
    const gz = zlib.gzipSync(json);

    const rawLogs = [];
    await applyRtkCompression(gz, dbFile, (m) => rawLogs.push(m));
    expect(rawLogs.join("\n")).toContain("RTK error");

    const logs = [];
    const decoded = decodeRequestBody({ "content-encoding": "gzip" }, gz);
    const out = await applyRtkCompression(decoded, dbFile, (m) => logs.push(m));
    expect(logs.join("\n")).not.toContain("RTK error");
    expect(JSON.parse(out.toString())).toEqual(body);
  });
});
