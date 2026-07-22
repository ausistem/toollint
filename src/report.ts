import type { Finding } from "./lint.ts";

export interface FileFindings {
  file: string;
  findings: Finding[];
}

export interface Summary {
  files: number;
  errors: number;
  warnings: number;
}

export function summarize(blocks: FileFindings[]): Summary {
  let errors = 0;
  let warnings = 0;
  for (const block of blocks) {
    for (const finding of block.findings) {
      if (finding.severity === "error") errors += 1;
      else warnings += 1;
    }
  }
  return { files: blocks.length, errors, warnings };
}

export function formatText(blocks: FileFindings[]): string {
  const lines: string[] = [];
  for (const block of blocks) {
    if (block.findings.length === 0) {
      lines.push(`${block.file}: ok`);
      continue;
    }
    lines.push(block.file);
    for (const finding of block.findings) {
      lines.push(`  ${finding.where}  ${finding.severity}  ${finding.rule}  ${finding.message}`);
    }
  }
  const summary = summarize(blocks);
  lines.push("");
  lines.push(`${summary.files} file(s) checked, ${summary.errors} error(s), ${summary.warnings} warning(s)`);
  return lines.join("\n");
}

export function formatJson(blocks: FileFindings[]): string {
  return JSON.stringify({ files: blocks, summary: summarize(blocks) }, null, 2);
}
