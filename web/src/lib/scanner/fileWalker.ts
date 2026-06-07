import { lstat, readdir, readFile } from "node:fs/promises";
import path from "node:path";

import type { FileScanResult, SourceFile } from "./types";

export const SCAN_LIMITS = {
  maxFiles: 500,
  maxFileBytes: 180_000,
  maxTotalBytes: 3_000_000,
};

const IGNORED_DIRS = new Set([
  ".git",
  ".next",
  ".turbo",
  ".vercel",
  "build",
  "coverage",
  "dist",
  "node_modules",
  "out",
  "storybook-static",
]);

const SCANNABLE_EXTENSIONS = new Set([
  ".cjs",
  ".css",
  ".html",
  ".js",
  ".json",
  ".jsx",
  ".mjs",
  ".md",
  ".mts",
  ".sql",
  ".ts",
  ".tsx",
  ".yml",
  ".yaml",
]);

export async function collectSourceFiles(inputPath: string): Promise<FileScanResult> {
  const root = path.resolve(inputPath);
  const stats = await lstat(root);

  if (!stats.isDirectory()) {
    throw new Error("Project path must point to a directory.");
  }

  const files: SourceFile[] = [];
  const skipped: FileScanResult["skipped"] = [];
  let scannedBytes = 0;

  async function walk(directory: string) {
    if (files.length >= SCAN_LIMITS.maxFiles) {
      return;
    }

    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      if (files.length >= SCAN_LIMITS.maxFiles) {
        skipped.push({
          relativePath: normalizeRelativePath(root, path.join(directory, entry.name)),
          reason: "File limit reached",
        });
        return;
      }

      const absolutePath = path.join(directory, entry.name);
      const relativePath = normalizeRelativePath(root, absolutePath);

      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) {
          await walk(absolutePath);
        }
        continue;
      }

      if (entry.isSymbolicLink()) {
        skipped.push({ relativePath, reason: "Symlink skipped" });
        continue;
      }

      if (!entry.isFile() || !isScannableFile(entry.name)) {
        continue;
      }

      const fileStats = await lstat(absolutePath);
      if (fileStats.size > SCAN_LIMITS.maxFileBytes) {
        skipped.push({ relativePath, reason: "File too large" });
        continue;
      }

      if (scannedBytes + fileStats.size > SCAN_LIMITS.maxTotalBytes) {
        skipped.push({ relativePath, reason: "Total byte limit reached" });
        continue;
      }

      const content = await readFile(absolutePath, "utf8");
      scannedBytes += fileStats.size;
      files.push({
        absolutePath,
        relativePath,
        content,
        size: fileStats.size,
        lines: content.split(/\r?\n/),
      });
    }
  }

  await walk(root);

  return {
    root,
    files,
    skipped,
    scannedBytes,
  };
}

export function isScannableFile(fileName: string) {
  if (fileName === ".env" || fileName.startsWith(".env.")) {
    return true;
  }

  return SCANNABLE_EXTENSIONS.has(path.extname(fileName));
}

export function hasIgnoredDirectory(relativePath: string) {
  return relativePath.split(/[\\/]/).some((part) => IGNORED_DIRS.has(part));
}

function normalizeRelativePath(root: string, absolutePath: string) {
  return path.relative(root, absolutePath).split(path.sep).join("/");
}
