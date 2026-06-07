import path from "node:path";

import { runLaunchChecks } from "./checks";
import { collectSourceFiles, SCAN_LIMITS } from "./fileWalker";
import type {
  FileScanResult,
  ScanReport,
  Severity,
  SeverityCounts,
} from "./types";

const severityPenalty: Record<Severity, number> = {
  critical: 25,
  warning: 10,
  info: 0,
  pass: 0,
};

export async function scanProject(projectPath: string): Promise<ScanReport> {
  const startedAt = Date.now();
  const resolvedPath = path.isAbsolute(projectPath)
    ? projectPath
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), projectPath);
  const scanResult = await collectSourceFiles(resolvedPath);

  return createScanReport(scanResult, startedAt);
}

export function createScanReport(
  scanResult: FileScanResult,
  startedAt = Date.now(),
  limits = SCAN_LIMITS,
): ScanReport {
  const findings = runLaunchChecks(scanResult.files);
  const summary = countBySeverity(findings);
  const score = Math.max(
    0,
    100 -
      findings.reduce((total, finding) => total + severityPenalty[finding.severity], 0),
  );

  return {
    projectPath: scanResult.root,
    scannedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    score,
    fileCount: scanResult.files.length,
    skippedFileCount: scanResult.skipped.length,
    scannedBytes: scanResult.scannedBytes,
    summary,
    findings,
    limits,
  };
}

function countBySeverity(findings: ScanReport["findings"]): SeverityCounts {
  return findings.reduce<SeverityCounts>(
    (counts, finding) => {
      counts[finding.severity] += 1;
      return counts;
    },
    {
      critical: 0,
      warning: 0,
      info: 0,
      pass: 0,
    },
  );
}
