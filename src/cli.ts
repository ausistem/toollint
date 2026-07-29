#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { pathToFileURL } from "node:url";
import { defaultOptions, lintDocument, type Finding, type LintOptions } from "./lint.ts";
import { formatJson, formatText, summarize, type FileFindings } from "./report.ts";

export interface Args {
  paths: string[];
  options: LintOptions;
  json: boolean;
  help: boolean;
}

const USAGE = [
  "usage: toollint [options] <tools.json ...>",
  "",
  "options:",
  "  --strict               treat unknown schema keywords as errors",
  "  --json                 print findings as JSON",
  "  --max-description <n>  description length budget (default 400)",
  "  --help                 show this message",
].join("\n");

export function parseArgs(argv: string[]): Args {
  const args: Args = { paths: [], options: { ...defaultOptions }, json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      args.help = true;
    } else if (arg === "--json") {
      args.json = true;
    } else if (arg === "--strict") {
      args.options.strict = true;
    } else if (arg === "--max-description") {
      const value = argv[i + 1];
      const parsed = Number(value);
      if (value === undefined || !Number.isInteger(parsed) || parsed <= 0) {
        throw new Error("--max-description expects a positive integer");
      }
      args.options.maxDescription = parsed;
      i += 1;
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown flag: ${arg}`);
    } else {
      args.paths.push(arg);
    }
  }
  return args;
}

export function run(argv: string[]): number {
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(`toollint: ${(error as Error).message}`);
    return 2;
  }
  if (args.help) {
    console.log(USAGE);
    return 0;
  }
  if (args.paths.length === 0) {
    console.error(USAGE);
    return 2;
  }
  const blocks: FileFindings[] = [];
  for (const path of args.paths) {
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(path, "utf8"));
    } catch (error) {
      console.error(`toollint: cannot read ${path}: ${(error as Error).message}`);
      return 2;
    }
    const findings: Finding[] = lintDocument(raw, args.options);
    blocks.push({ file: basename(path), findings });
  }
  if (args.json) {
    console.log(formatJson(blocks));
  } else {
    console.log(formatText(blocks));
  }
  return summarize(blocks).errors > 0 ? 1 : 0;
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  process.exitCode = run(process.argv.slice(2));
}
