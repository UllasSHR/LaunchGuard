import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildHtmlReport, buildReportFileName } from "../src/lib/report/htmlReport";
import { isGitHubRepoTarget, scanGitHubRepo } from "../src/lib/scanner/githubRepo";
import { scanProject } from "../src/lib/scanner/scanProject";
import type { Finding, Severity } from "../src/lib/scanner/types";

type ExpectedFinding = {
  name: string;
  title: string;
  severity: Severity;
  category: string;
  file?: string;
  evidenceIncludes?: string;
};

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const fixturePath = path.resolve(scriptDir, "../../fixtures/broken-next-app");

const expectedFindings: ExpectedFinding[] = [
  {
    name: "client OpenAI secret",
    title: "Secret-looking value in client code",
    severity: "critical",
    category: "Secrets",
    file: "src/components/ClientWidget.tsx",
    evidenceIncludes: "[redacted]",
  },
  {
    name: "client Supabase service role",
    title: "Supabase service role appears outside server-only code",
    severity: "critical",
    category: "Supabase",
    file: "src/components/ClientWidget.tsx",
    evidenceIncludes: "[redacted]",
  },
  {
    name: "admin route without auth",
    title: "Mutating API route has no obvious auth check",
    severity: "warning",
    category: "API Auth",
    file: "src/app/api/admin/delete-user/route.ts",
  },
  {
    name: "AI route without auth",
    title: "Mutating API route has no obvious auth check",
    severity: "warning",
    category: "API Auth",
    file: "src/app/api/ai/chat/route.ts",
  },
  {
    name: "unsigned Stripe webhook",
    title: "Stripe webhook does not verify its signature",
    severity: "critical",
    category: "Payments",
    file: "src/app/api/stripe/webhook/route.ts",
  },
  {
    name: "AI route without cost controls",
    title: "AI API route is missing cost controls",
    severity: "critical",
    category: "AI Cost",
    file: "src/app/api/ai/chat/route.ts",
    evidenceIncludes: "Missing: auth, rate limit, token cap",
  },
];

async function main() {
  const report = await scanProject(fixturePath);

  assertEqual(report.fileCount, 6, "fixture scanned file count");
  assertAtLeast(report.summary.critical, 4, "critical finding count");
  assertAtLeast(report.summary.warning, 2, "warning finding count");
  assertEqual(report.score, 0, "broken fixture launch score");

  for (const expected of expectedFindings) {
    const finding = findExpectedFinding(report.findings, expected);
    assert(
      finding !== undefined,
      `missing expected finding: ${expected.name}`,
      summarizeFindings(report.findings),
    );

    if (expected.evidenceIncludes) {
      assert(
        finding.evidence?.includes(expected.evidenceIncludes) === true,
        `expected evidence for ${expected.name} to include ${expected.evidenceIncludes}`,
        finding.evidence ?? "No evidence returned.",
      );
    }
  }

  assert(
    report.findings.every((finding) => !finding.evidence?.includes("sk-proj-")),
    "secret evidence should be redacted",
    summarizeFindings(report.findings),
  );
  evalHtmlReport(report);

  console.log("LaunchGuard scanner eval passed");
  console.log(
    `Scanned ${report.fileCount} files, found ${report.summary.critical} critical and ${report.summary.warning} warning findings.`,
  );

  evalGitHubInputRecognition();
  await evalGitHubRepoScan();
}

function evalGitHubInputRecognition() {
  const acceptedTargets = [
    "https://github.com/example/risky-saas",
    "github.com/example/risky-saas",
    "github:example/risky-saas",
  ];

  for (const target of acceptedTargets) {
    assert(
      isGitHubRepoTarget(target),
      `GitHub-style input should be accepted: ${target}`,
    );
  }

  const rejectedTargets = [
    "/Users/ullassrivastava/Projects/LaunchGuard",
    "https://gitlab.com/example/risky-saas",
    "not-a-repo",
  ];

  for (const target of rejectedTargets) {
    assert(
      !isGitHubRepoTarget(target),
      `non-GitHub input should not be routed as GitHub: ${target}`,
    );
  }

  console.log("LaunchGuard GitHub input recognition eval passed");
}

async function evalGitHubRepoScan() {
  const report = await scanGitHubRepo("https://github.com/example/risky-saas", mockFetch);

  assertStringEqual(
    report.projectPath,
    "https://github.com/example/risky-saas",
    "GitHub report root",
  );
  assertEqual(report.fileCount, 2, "GitHub scanned file count");
  assertAtLeast(report.summary.critical, 2, "GitHub critical finding count");
  assertAtLeast(report.summary.warning, 1, "GitHub warning finding count");
  assertEqual(report.limits.maxFiles, 60, "GitHub hosted file limit");

  const secretFinding = report.findings.find(
    (finding) =>
      finding.title === "Secret-looking value in client code" &&
      finding.file === "src/components/ClientWidget.tsx",
  );

  assert(
    secretFinding !== undefined,
    "GitHub scan should detect client secret fixture",
    summarizeFindings(report.findings),
  );
  assert(
    secretFinding.evidence?.includes("[redacted]") === true,
    "GitHub scan should redact secret evidence",
    secretFinding.evidence ?? "No evidence returned.",
  );

  console.log("LaunchGuard GitHub repo eval passed");
}

function evalHtmlReport(report: Awaited<ReturnType<typeof scanProject>>) {
  const html = buildHtmlReport(report);
  const fileName = buildReportFileName(report);

  assertStringIncludes(html, "LaunchGuard report", "HTML report title");
  assertStringIncludes(html, "Fix First", "HTML report fix-first section");
  assertStringIncludes(html, "Secret-looking value in client code", "HTML report finding");
  assertStringIncludes(html, "Fix prompt:", "HTML report fix prompt");
  assertStringIncludes(html, "[redacted]", "HTML report redacted evidence");
  assert(
    !html.includes("sk-proj-"),
    "HTML report should not include unredacted fixture secret",
  );
  assert(
    fileName.endsWith(".html"),
    `HTML report filename should end in .html, got ${fileName}`,
  );

  console.log("LaunchGuard HTML report eval passed");
}

async function mockFetch(input: string) {
  const url = input.toString();

  if (url === "https://api.github.com/repos/example/risky-saas") {
    return jsonResponse({
      default_branch: "main",
      full_name: "example/risky-saas",
      html_url: "https://github.com/example/risky-saas",
      private: false,
    });
  }

  if (
    url ===
    "https://api.github.com/repos/example/risky-saas/git/trees/main?recursive=1"
  ) {
    return jsonResponse({
      tree: [
        {
          path: "src/app/api/ai/chat/route.ts",
          type: "blob",
          size: githubFixtureFiles.aiRoute.length,
        },
        {
          path: "src/components/ClientWidget.tsx",
          type: "blob",
          size: githubFixtureFiles.clientWidget.length,
        },
        {
          path: "node_modules/noise/index.js",
          type: "blob",
          size: 100,
        },
      ],
      truncated: false,
    });
  }

  if (
    url ===
    "https://raw.githubusercontent.com/example/risky-saas/main/src/app/api/ai/chat/route.ts"
  ) {
    return textResponse(githubFixtureFiles.aiRoute);
  }

  if (
    url ===
    "https://raw.githubusercontent.com/example/risky-saas/main/src/components/ClientWidget.tsx"
  ) {
    return textResponse(githubFixtureFiles.clientWidget);
  }

  return new Response("Not found", { status: 404 });
}

const githubFixtureFiles = {
  aiRoute: `import OpenAI from "openai";

const openai = new OpenAI();

export async function POST(request: Request) {
  const { prompt } = await request.json();
  const response = await openai.chat.completions.create({
    model: "gpt-4.1",
    messages: [{ role: "user", content: prompt }],
  });

  return Response.json({ text: response.choices[0]?.message.content });
}
`,
  clientWidget: `"use client";

const openAiKey = "sk-proj-githubfixture000000000000000000000000";

export function ClientWidget() {
  return <p>{openAiKey.slice(0, 8)}</p>;
}
`,
};

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    headers: {
      "content-type": "application/json",
    },
  });
}

function textResponse(body: string) {
  return new Response(body);
}

function findExpectedFinding(findings: Finding[], expected: ExpectedFinding) {
  return findings.find(
    (finding) =>
      finding.title === expected.title &&
      finding.severity === expected.severity &&
      finding.category === expected.category &&
      finding.file === expected.file,
  );
}

function assert(condition: boolean, message: string, detail?: string): asserts condition {
  if (condition) {
    return;
  }

  console.error(`Scanner eval failed: ${message}`);
  if (detail) {
    console.error(detail);
  }
  process.exit(1);
}

function assertEqual(actual: number, expected: number, label: string) {
  assert(actual === expected, `${label}: expected ${expected}, got ${actual}`);
}

function assertStringEqual(actual: string, expected: string, label: string) {
  assert(actual === expected, `${label}: expected ${expected}, got ${actual}`);
}

function assertStringIncludes(actual: string, expected: string, label: string) {
  assert(
    actual.includes(expected),
    `${label}: expected output to include ${expected}`,
  );
}

function assertAtLeast(actual: number, expected: number, label: string) {
  assert(actual >= expected, `${label}: expected at least ${expected}, got ${actual}`);
}

function summarizeFindings(findings: Finding[]) {
  return findings
    .map(
      (finding) =>
        `- ${finding.severity} | ${finding.category} | ${finding.file ?? "project"} | ${finding.title}`,
    )
    .join("\n");
}

main().catch((error) => {
  console.error("Scanner eval failed with an unexpected error.");
  console.error(error);
  process.exit(1);
});
