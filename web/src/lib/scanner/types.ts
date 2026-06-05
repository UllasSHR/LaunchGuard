export type Severity = "critical" | "warning" | "info" | "pass";

export type SourceFile = {
  absolutePath: string;
  relativePath: string;
  content: string;
  size: number;
  lines: string[];
};

export type Finding = {
  id: string;
  title: string;
  severity: Severity;
  category: string;
  file?: string;
  line?: number;
  evidence?: string;
  impact: string;
  fixPrompt: string;
};

export type SeverityCounts = Record<Severity, number>;

export type ScanReport = {
  projectPath: string;
  scannedAt: string;
  durationMs: number;
  score: number;
  fileCount: number;
  skippedFileCount: number;
  scannedBytes: number;
  summary: SeverityCounts;
  findings: Finding[];
  limits: {
    maxFiles: number;
    maxFileBytes: number;
    maxTotalBytes: number;
  };
};

export type SkippedFile = {
  relativePath: string;
  reason: string;
};

export type FileScanResult = {
  root: string;
  files: SourceFile[];
  skipped: SkippedFile[];
  scannedBytes: number;
};
