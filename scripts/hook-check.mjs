// Maintainer PostToolUse hook: runs offline check.mjs after edits under plugin/ or .claude-plugin/.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PLUGIN_PATH_RE = /(^|\/)(plugin|\.claude-plugin)\//;

export function shouldRunCheck(filePath) {
  if (typeof filePath !== "string" || !filePath) return false;
  return PLUGIN_PATH_RE.test(filePath.replaceAll("\\", "/"));
}

function defaultRunCheck() {
  const result = spawnSync(process.execPath, [join(__dirname, "check.mjs")], {
    stdio: "inherit",
  });
  return result.status ?? 1;
}

export function runHook(stdinText, runCheck = defaultRunCheck) {
  if (typeof stdinText !== "string") return 0;
  const trimmed = stdinText.replace(/^\uFEFF/, "").trim();
  if (!trimmed) return 0;
  let payload;
  try {
    payload = JSON.parse(trimmed);
  } catch {
    return 0;
  }
  const filePath = payload?.tool_input?.file_path;
  if (!shouldRunCheck(filePath)) return 0;
  return runCheck();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let stdinText = "";
  try {
    stdinText = readFileSync(0, "utf8");
  } catch {
    stdinText = "";
  }
  process.exit(runHook(stdinText));
}
