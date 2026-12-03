import test from "node:test";
import assert from "node:assert/strict";
import { shouldRunCheck, runHook } from "./hook-check.mjs";

test("shouldRunCheck matches POSIX and Windows paths under plugin/ and .claude-plugin/", () => {
  assert.equal(shouldRunCheck("plugin/skills/compare-states/SKILL.md"), true);
  assert.equal(shouldRunCheck("C:\\repo\\plugin\\agents\\multi-state-researcher.md"), true);
  assert.equal(shouldRunCheck("C:\\repo\\.claude-plugin\\marketplace.json"), true);
  assert.equal(shouldRunCheck("README.md"), false);
  assert.equal(shouldRunCheck("docs/architecture.md"), false);
  assert.equal(shouldRunCheck(""), false);
});

test("runHook skips check on non-plugin paths and invalid JSON, propagates failure on plugin edits", () => {
  let called = 0;
  assert.equal(runHook("", () => (++called, 1)), 0);
  assert.equal(runHook("{not-json", () => (++called, 1)), 0);
  assert.equal(runHook("null", () => (++called, 1)), 0);
  assert.equal(runHook(JSON.stringify({ tool_input: { file_path: "README.md" } }), () => (++called, 1)), 0);
  assert.equal(called, 0);
  assert.equal(runHook(JSON.stringify({ tool_input: { file_path: "plugin\\skills\\x\\SKILL.md" } }), () => (++called, 0)), 0);
  assert.equal(called, 1);
  assert.equal(runHook("\uFEFF" + JSON.stringify({ tool_input: { file_path: "plugin/agents/a.md" } }), () => (++called, 0)), 0);
  assert.equal(called, 2);
  assert.equal(runHook(JSON.stringify({ tool_input: { file_path: "plugin/agents/a.md" } }), () => 1), 1);
});
