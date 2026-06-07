import { hasIgnoredDirectory, isScannableFile, SCAN_LIMITS } from "./fileWalker";
import { createScanReport } from "./scanProject";
import type { FileScanResult, ScanReport, SourceFile } from "./types";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

type GitHubRepoTarget = {
  owner: string;
  repo: string;
};

type GitHubRepoResponse = {
  default_branch?: string;
  full_name?: string;
  html_url?: string;
  private?: boolean;
};

type GitHubTreeResponse = {
  tree?: Array<{
    path?: string;
    type?: string;
    size?: number;
  }>;
  truncated?: boolean;
};

const GITHUB_SCAN_LIMITS = {
  ...SCAN_LIMITS,
  maxFiles: 60,
  maxTotalBytes: 1_200_000,
};

const githubHeaders = {
  Accept: "application/vnd.github+json",
  "User-Agent": "LaunchGuard",
  "X-GitHub-Api-Version": "2022-11-28",
};

export function isGitHubRepoTarget(input: string) {
  return parseGitHubRepoTarget(input) !== null;
}

export async function scanGitHubRepo(
  input: string,
  fetchImpl: FetchLike = fetch,
): Promise<ScanReport> {
  const startedAt = Date.now();
  const target = parseGitHubRepoTarget(input);

  if (!target) {
    throw new Error("Enter a public GitHub repository URL.");
  }

  const repo = await fetchGitHubJson<GitHubRepoResponse>(
    `https://api.github.com/repos/${target.owner}/${target.repo}`,
    fetchImpl,
  );

  if (repo.private) {
    throw new Error("Private repositories need GitHub App access. V1 supports public repositories.");
  }

  const defaultBranch = repo.default_branch;
  if (!defaultBranch) {
    throw new Error("GitHub did not return a default branch for this repository.");
  }

  const tree = await fetchGitHubJson<GitHubTreeResponse>(
    `https://api.github.com/repos/${target.owner}/${target.repo}/git/trees/${encodeURIComponent(
      defaultBranch,
    )}?recursive=1`,
    fetchImpl,
  );

  const scanResult = await collectGitHubSourceFiles({
    defaultBranch,
    fetchImpl,
    owner: target.owner,
    repo: target.repo,
    repoUrl: repo.html_url ?? `https://github.com/${target.owner}/${target.repo}`,
    tree,
  });

  return createScanReport(scanResult, startedAt, GITHUB_SCAN_LIMITS);
}

function parseGitHubRepoTarget(input: string): GitHubRepoTarget | null {
  const trimmed = input.trim();

  if (trimmed.startsWith("github:")) {
    return parseOwnerRepo(trimmed.slice("github:".length));
  }

  const urlInput = trimmed.startsWith("github.com/")
    ? `https://${trimmed}`
    : trimmed;

  let url: URL;
  try {
    url = new URL(urlInput);
  } catch {
    return null;
  }

  if (url.hostname !== "github.com" && url.hostname !== "www.github.com") {
    return null;
  }

  return parseOwnerRepo(url.pathname);
}

function parseOwnerRepo(pathname: string): GitHubRepoTarget | null {
  const [owner, repo] = pathname
    .replace(/^\/+/, "")
    .split("/")
    .filter(Boolean);

  if (!owner || !repo) {
    return null;
  }

  const normalizedRepo = repo.replace(/\.git$/, "");
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(normalizedRepo)) {
    return null;
  }

  return {
    owner,
    repo: normalizedRepo,
  };
}

async function collectGitHubSourceFiles({
  defaultBranch,
  fetchImpl,
  owner,
  repo,
  repoUrl,
  tree,
}: {
  defaultBranch: string;
  fetchImpl: FetchLike;
  owner: string;
  repo: string;
  repoUrl: string;
  tree: GitHubTreeResponse;
}): Promise<FileScanResult> {
  const files: SourceFile[] = [];
  const skipped: FileScanResult["skipped"] = [];
  let scannedBytes = 0;

  if (tree.truncated) {
    skipped.push({
      relativePath: "(repository)",
      reason: "GitHub tree response was truncated",
    });
  }

  const candidates = (tree.tree ?? [])
    .filter((item) => item.type === "blob" && item.path)
    .map((item) => ({
      relativePath: item.path as string,
      size: item.size ?? 0,
    }))
    .filter((item) => !hasIgnoredDirectory(item.relativePath))
    .filter((item) => isScannableFile(item.relativePath))
    .sort((a, b) => a.relativePath.localeCompare(b.relativePath));

  for (const candidate of candidates) {
    if (files.length >= GITHUB_SCAN_LIMITS.maxFiles) {
      skipped.push({
        relativePath: candidate.relativePath,
        reason: "GitHub file limit reached",
      });
      continue;
    }

    if (candidate.size > GITHUB_SCAN_LIMITS.maxFileBytes) {
      skipped.push({
        relativePath: candidate.relativePath,
        reason: "File too large",
      });
      continue;
    }

    if (scannedBytes + candidate.size > GITHUB_SCAN_LIMITS.maxTotalBytes) {
      skipped.push({
        relativePath: candidate.relativePath,
        reason: "Total byte limit reached",
      });
      continue;
    }

    const content = await fetchRawFile({
      defaultBranch,
      fetchImpl,
      owner,
      path: candidate.relativePath,
      repo,
    });
    const size = Buffer.byteLength(content, "utf8");

    if (scannedBytes + size > GITHUB_SCAN_LIMITS.maxTotalBytes) {
      skipped.push({
        relativePath: candidate.relativePath,
        reason: "Total byte limit reached",
      });
      continue;
    }

    scannedBytes += size;
    files.push({
      absolutePath: `github://${owner}/${repo}/${candidate.relativePath}`,
      relativePath: candidate.relativePath,
      content,
      size,
      lines: content.split(/\r?\n/),
    });
  }

  return {
    root: repoUrl,
    files,
    skipped,
    scannedBytes,
  };
}

async function fetchRawFile({
  defaultBranch,
  fetchImpl,
  owner,
  path,
  repo,
}: {
  defaultBranch: string;
  fetchImpl: FetchLike;
  owner: string;
  path: string;
  repo: string;
}) {
  const response = await fetchImpl(
    `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(
      defaultBranch,
    )}/${path.split("/").map(encodeURIComponent).join("/")}`,
  );

  if (!response.ok) {
    throw new Error(`Could not fetch ${path} from GitHub.`);
  }

  return response.text();
}

async function fetchGitHubJson<T>(url: string, fetchImpl: FetchLike): Promise<T> {
  const headers = new Headers(githubHeaders);
  const token = process.env.GITHUB_TOKEN;

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetchImpl(url, { headers });

  if (!response.ok) {
    const rateLimitRemaining = response.headers.get("x-ratelimit-remaining");
    if (response.status === 403 && rateLimitRemaining === "0") {
      throw new Error(
        "GitHub API rate limit reached. Set GITHUB_TOKEN for higher hosted scan limits.",
      );
    }

    if (response.status === 404) {
      throw new Error("GitHub repository not found or not public.");
    }

    throw new Error(`GitHub API request failed with status ${response.status}.`);
  }

  return response.json() as Promise<T>;
}
