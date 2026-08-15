import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultOptions, lintDocument, lintTool } from "../src/lint.ts";

const validTool = {
  name: "list_endpoints",
  description: "List RPC endpoints registered for a chain id.",
  parameters: {
    type: "object",
    properties: {
      chain_id: { type: "integer", minimum: 1 },
      limit: { type: "integer", default: 25 },
    },
    required: ["chain_id"],
  },
};

function rules(findings: { rule: string }[]): string[] {
  return findings.map((finding) => finding.rule);
}

test("accepts a complete tool definition", () => {
  assert.deepEqual(lintTool(validTool, "tools[0]"), []);
});

test("flags a required property that is not declared", () => {
  const tool = {
    ...validTool,
    parameters: { type: "object", properties: {}, required: ["chain_id"] },
  };
  assert.ok(rules(lintTool(tool, "tools[0]")).includes("schema/required-unknown"));
});

test("flags a missing parameters block", () => {
  const tool = { name: "ping", description: "Ping the endpoint and report latency" };
  assert.ok(rules(lintTool(tool, "tools[0]")).includes("tool/parameters"));
});

test("flags duplicate tool names across a document", () => {
  const findings = lintDocument([validTool, validTool]);
  assert.ok(rules(findings).includes("tool/duplicate-name"));
});

test("walks nested item schemas", () => {
  const tool = {
    ...validTool,
    parameters: {
      type: "object",
      properties: { params: { type: "array", items: { type: "object", required: ["id"] } } },
      required: [],
    },
  };
  assert.ok(rules(lintTool(tool, "tools[0]")).includes("schema/required-unknown"));
});

test("reports unknown keywords as warnings unless strict", () => {
  const tool = {
    ...validTool,
    parameters: {
      type: "object",
      properties: { chain_id: { type: "integer", examples: [1] } },
      required: ["chain_id"],
    },
  };
  const relaxed = lintTool(tool, "tools[0]");
  assert.ok(relaxed.some((finding) => finding.rule === "schema/unknown-keyword" && finding.severity === "warn"));
  const strict = lintTool(tool, "tools[0]", { ...defaultOptions, strict: true });
  assert.ok(strict.some((finding) => finding.rule === "schema/unknown-keyword" && finding.severity === "error"));
});

test("rejects a document without a tools array", () => {
  assert.deepEqual(rules(lintDocument({ items: [] })), ["document/shape"]);
});
