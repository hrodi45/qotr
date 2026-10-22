import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseArgs, run, USAGE, type CliOptions } from "../src/adapters/cli.ts";
import { createConsoleIo } from "../src/adapters/consoleIo.ts";
import { createNodeFs } from "../src/adapters/nodeFs.ts";
import * as legacyCli from "../src/cli.ts";
import type { CorpusFs } from "../src/shared/contracts.ts";

const VALID = [
  "标题",
  "",
  "更新时间：09-24 2026-09-24 16:22(UTC+8)",
  "",
  "栏目：AI Builders Digest　主题：主题",
  "",
  "摘要",
  "摘要内容",
  "",
  "正文",
  "正文内容",
  "(完)",
  "",
  "新闻标题",
  "| 来源：https://github.com/acme/repo/commit/abc123",
].join("\r\n");

const fs: CorpusFs = {
  readdir: () => ["AAAAA11111.md"],
  readFile: () => VALID,
  exists: () => true,
};

describe("adapters/cli", () => {
  it("parses commands, roots and help flags", () => {
    assert.equal(parseArgs(["inventory"]).command, "inventory");
    assert.equal(parseArgs(["validate", "/tmp/corpus"]).root, "/tmp/corpus");
    assert.equal(parseArgs(["report", "--experimental-strip-types"]).command, "report");
    assert.equal(parseArgs(["--help"]).help, true);
    assert.equal(parseArgs(["-h"]).help, true);
    assert.throws(() => parseArgs([]), /Unknown command/);
    assert.throws(() => parseArgs(["bogus"]), /Unknown command/);
    assert.throws(() => parseArgs(["inventory", "a", "b"]), /Too many arguments/);
    assert.throws(() => parseArgs(["inventory", "--unknown"]), /Unknown option/);
  });

  it("routes output lines and errors through the CliIo adapter", () => {
    const out: string[] = [];
    const err: string[] = [];
    const options: CliOptions = { command: "inventory", root: "/corpus", help: false };
    assert.equal(run(options, fs, { out: (m) => out.push(m), err: (m) => err.push(m) }), 0);
    assert.equal(out.length, 1);
    assert.equal(err.length, 0);

    const brokenFs: CorpusFs = { ...fs, readdir: () => { throw new Error("EIO"); } };
    assert.equal(run(options, brokenFs, { out: () => {}, err: (m) => err.push(m) }), 2);
    assert.match(err[0], /EIO/);
  });

  it("keeps the legacy function-argument run signature working", () => {
    const out: string[] = [];
    const err: string[] = [];
    const options: CliOptions = { command: "validate", root: "/corpus", help: false };
    assert.equal(run(options, fs, (m) => out.push(m), (m) => err.push(m)), 0);
    assert.equal(out[0], "Validation passed: 0 diagnostics");
  });

  it("exports real Node adapters and matches the legacy wrapper", () => {
    assert.equal(typeof createNodeFs().readdir, "function");
    assert.equal(typeof createNodeFs().readFile, "function");
    assert.equal(typeof createNodeFs().exists, "function");
    assert.equal(typeof createConsoleIo().out, "function");
    assert.equal(legacyCli.run, run);
    assert.equal(legacyCli.parseArgs, parseArgs);
    assert.equal(legacyCli.USAGE, USAGE);
  });
});
