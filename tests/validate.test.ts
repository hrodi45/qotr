import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatDiagnostics, groupDiagnostics, validateCorpus, validateDocument } from "../src/core/validate.ts";
import { parseDocument } from "../src/core/parser.ts";
import { executeCommand, USAGE } from "../src/core/workflow.ts";
import * as legacyValidate from "../src/validate.ts";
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
