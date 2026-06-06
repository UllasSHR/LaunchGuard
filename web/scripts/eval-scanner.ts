import path from "node:path";
import { fileURLToPath } from "node:url";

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

  console.log("LaunchGuard scanner eval passed");
  console.log(
    `Scanned ${report.fileCount} files, found ${report.summary.critical} critical and ${report.summary.warning} warning findings.`,
  );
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
