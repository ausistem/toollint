import assert from "node:assert/strict";
import { test } from "node:test";
import { parseArgs } from "../src/cli.ts";

test("collects paths and flags", () => {
  const args = parseArgs(["a.json", "b.json", "--strict", "--json"]);
  assert.deepEqual(args.paths, ["a.json", "b.json"]);
  assert.equal(args.options.strict, true);
  assert.equal(args.json, true);
});

test("reads the description budget", () => {
  const args = parseArgs(["--max-description", "120", "tools.json"]);
  assert.equal(args.options.maxDescription, 120);
  assert.deepEqual(args.paths, ["tools.json"]);
});

test("rejects a non-numeric budget", () => {
  assert.throws(() => parseArgs(["--max-description", "wide"]), /positive integer/);
});

test("rejects unknown flags", () => {
  assert.throws(() => parseArgs(["--nope"]), /unknown flag/);
});
