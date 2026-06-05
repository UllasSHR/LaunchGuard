import path from "node:path";

import type { Finding, SourceFile } from "./types";

type SecretPattern = {
  label: string;
  pattern: RegExp;
};

const SECRET_PATTERNS: SecretPattern[] = [
  {
    label: "OpenAI-style API key",
    pattern: /\bsk-(?:proj-)?[A-Za-z0-9_-]{16,}\b/g,
  },
  {
    label: "Stripe secret key",
    pattern: /\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b/g,
  },
  {
    label: "Google API key",
    pattern: /\bAIza[0-9A-Za-z_-]{20,}\b/g,
  },
  {
    label: "hard-coded secret variable",
    pattern:
      /\b(?:NEXT_PUBLIC_)?(?:OPENAI|ANTHROPIC|STRIPE|SUPABASE|GOOGLE|GEMINI|API)[A-Z0-9_]*(?:SECRET|KEY|TOKEN)[A-Z0-9_]*\s*[:=]\s*["'][^"']{12,}["']/g,
  },
];

const serviceRolePattern =
  /\b(?:SUPABASE_SERVICE_ROLE|SERVICE_ROLE|service_role|supabaseServiceRole)\b/;

const authPattern =
  /\b(?:getServerSession|currentUser|requireAuth|verifyAuth|auth\s*\(|getUser\s*\(|supabase\.auth\.getUser|Authorization|Bearer|session|clerk|verifyIdToken)\b/i;

const rateLimitPattern =
  /\b(?:rateLimit|rateLimiter|limiter|throttle|upstash|rl\.limit|checkLimit)\b/i;

const tokenGuardPattern =
  /\b(?:max_tokens|maxTokens|maxOutputTokens|max_completion_tokens|tokenLimit|maxToken|prompt\.length|input\.length|truncate)\b/i;

const aiPattern =
  /\b(?:openai|anthropic|gemini|generativeai|responses\.create|chat\.completions|generateContent)\b/i;

export function runLaunchChecks(files: SourceFile[]): Finding[] {
  const findings: Finding[] = [];
  const routeFiles = files.filter(isApiRouteFile);

  findings.push(...findClientSecrets(files));
  findings.push(...findSupabaseServiceRoleRisk(files));
  findings.push(...findUnauthenticatedApiRoutes(routeFiles));
  findings.push(...findStripeWebhookRisk(routeFiles));
  findings.push(...findAiCostControls(routeFiles));

  return findings;
}

function findClientSecrets(files: SourceFile[]) {
  const findings: Finding[] = [];

  for (const file of files) {
    if (!isClientFacingFile(file)) {
      continue;
    }

    for (const secretPattern of SECRET_PATTERNS) {
      secretPattern.pattern.lastIndex = 0;
      for (const match of file.content.matchAll(secretPattern.pattern)) {
        const line = lineNumberAt(file.content, match.index ?? 0);
        findings.push(
          finding({
            id: `client-secret:${file.relativePath}:${line}:${secretPattern.label}`,
            title: "Secret-looking value in client code",
            severity: "critical",
            category: "Secrets",
            file: file.relativePath,
            line,
            evidence: sanitizeLine(file.lines[line - 1] ?? ""),
            impact:
              "Client code can ship to the browser. A real secret here could let someone spend your API credits or access private services.",
            fixPrompt:
              "Move this secret into a server-only environment variable. Replace the client code with a call to a protected API route that uses the secret on the server.",
          }),
        );
      }
    }
  }

  if (findings.length === 0) {
    findings.push(
      finding({
        id: "client-secret:pass",
        title: "No client-side secret patterns detected",
        severity: "pass",
        category: "Secrets",
        impact:
          "The scanned client-facing files did not contain the simple secret patterns LaunchGuard checks in V1.",
        fixPrompt:
          "Keep secrets in server-only environment variables and avoid NEXT_PUBLIC_ names for private values.",
      }),
    );
  }

  return findings;
}

function findSupabaseServiceRoleRisk(files: SourceFile[]) {
  const findings: Finding[] = [];
  const serviceRoleFiles = files.filter((file) => serviceRolePattern.test(file.content));

  for (const file of serviceRoleFiles) {
    const line = firstMatchingLine(file, serviceRolePattern);
    const serverSafe = isServerOnlyFile(file);
    findings.push(
      finding({
        id: `supabase-service-role:${file.relativePath}:${line}`,
        title: serverSafe
          ? "Supabase service role appears in server-only code"
          : "Supabase service role appears outside server-only code",
        severity: serverSafe ? "pass" : "critical",
        category: "Supabase",
        file: file.relativePath,
        line,
        evidence: sanitizeLine(file.lines[line - 1] ?? ""),
        impact: serverSafe
          ? "Service role usage looks confined to code that should run on the server."
          : "A Supabase service role key bypasses row-level security. If it reaches browser code, user data can be exposed or modified.",
        fixPrompt: serverSafe
          ? "Keep service role access in server-only modules or route handlers, and never expose it through NEXT_PUBLIC_ environment variables."
          : "Move all service role usage into a server-only route or module. Use user-scoped Supabase clients in browser code and keep RLS enabled.",
      }),
    );
  }

  return findings;
}

function findUnauthenticatedApiRoutes(routeFiles: SourceFile[]) {
  const findings: Finding[] = [];

  for (const file of routeFiles) {
    const isWebhook = isWebhookFile(file);
    const mutates = declaresMutatingHandler(file.content);

    if (!mutates || isWebhook) {
      continue;
    }

    if (!hasAuthCheck(file.content)) {
      findings.push(
        finding({
          id: `api-auth:${file.relativePath}`,
          title: "Mutating API route has no obvious auth check",
          severity: "warning",
          category: "API Auth",
          file: file.relativePath,
          evidence: firstHandlerEvidence(file),
          impact:
            "Routes that create, update, delete, send email, charge cards, or call paid APIs usually need to know who is making the request.",
          fixPrompt:
            "Add an explicit auth check at the top of this route. Reject unauthenticated requests before reading input or performing side effects.",
        }),
      );
    } else {
      findings.push(
        finding({
          id: `api-auth:pass:${file.relativePath}`,
          title: "Mutating API route includes an auth signal",
          severity: "pass",
          category: "API Auth",
          file: file.relativePath,
          evidence: "Auth-related code was detected in this route.",
          impact:
            "This route has at least one recognizable auth guard or user/session lookup.",
          fixPrompt:
            "Confirm the auth check rejects invalid users before any side effect runs.",
        }),
      );
    }
  }

  return findings;
}

function findStripeWebhookRisk(routeFiles: SourceFile[]) {
  const findings: Finding[] = [];

  for (const file of routeFiles) {
    const lowerPath = file.relativePath.toLowerCase();
    const lowerContent = file.content.toLowerCase();
    const handlesStripeWebhook =
      (lowerPath.includes("stripe") || lowerContent.includes("stripe")) &&
      (lowerPath.includes("webhook") || lowerContent.includes("webhook"));

    if (!handlesStripeWebhook) {
      continue;
    }

    const verifiesSignature =
      /webhooks\.constructEvent|constructEvent|Stripe-Signature/i.test(file.content);

    findings.push(
      finding({
        id: `stripe-webhook:${file.relativePath}`,
        title: verifiesSignature
          ? "Stripe webhook verifies its signature"
          : "Stripe webhook does not verify its signature",
        severity: verifiesSignature ? "pass" : "critical",
        category: "Payments",
        file: file.relativePath,
        evidence: verifiesSignature
          ? "Signature verification signal detected."
          : firstHandlerEvidence(file),
        impact: verifiesSignature
          ? "Signed webhooks reduce the chance of accepting fake payment events."
          : "Unsigned webhook JSON can be forged. A fake checkout event could grant access without a real payment.",
        fixPrompt: verifiesSignature
          ? "Keep the raw request body and Stripe-Signature header flow covered by a regression test."
          : "Use stripe.webhooks.constructEvent with the raw request body, the Stripe-Signature header, and STRIPE_WEBHOOK_SECRET before trusting the event.",
      }),
    );
  }

  return findings;
}

function findAiCostControls(routeFiles: SourceFile[]) {
  const findings: Finding[] = [];

  for (const file of routeFiles) {
    if (!aiPattern.test(file.content)) {
      continue;
    }

    const hasAuth = hasAuthCheck(file.content);
    const hasRateLimit = rateLimitPattern.test(file.content);
    const hasTokenGuard = tokenGuardPattern.test(file.content);
    const missing = [
      !hasAuth ? "auth" : "",
      !hasRateLimit ? "rate limit" : "",
      !hasTokenGuard ? "token cap" : "",
    ].filter(Boolean);

    if (missing.length > 0) {
      findings.push(
        finding({
          id: `ai-cost:${file.relativePath}`,
          title: "AI API route is missing cost controls",
          severity: missing.length === 3 ? "critical" : "warning",
          category: "AI Cost",
          file: file.relativePath,
          evidence: `Missing: ${missing.join(", ")}`,
          impact:
            "Unauthenticated or uncapped AI routes can turn one public endpoint into a surprise bill.",
          fixPrompt:
            "Add auth, a per-user or per-IP rate limit, and a max token or input-length cap before calling the AI provider.",
        }),
      );
    } else {
      findings.push(
        finding({
          id: `ai-cost:pass:${file.relativePath}`,
          title: "AI route includes basic cost-control signals",
          severity: "pass",
          category: "AI Cost",
          file: file.relativePath,
          evidence: "Auth, rate-limit, and token-cap signals were detected.",
          impact:
            "This route has the basic controls LaunchGuard expects before a paid AI call.",
          fixPrompt:
            "Confirm the rate limit is enforced before the provider call and that token caps match your pricing model.",
        }),
      );
    }
  }

  return findings;
}

function finding(input: Finding): Finding {
  return input;
}

function isClientFacingFile(file: SourceFile) {
  const relativePath = file.relativePath.toLowerCase();
  const extension = path.extname(relativePath);
  const isCode = [".js", ".jsx", ".ts", ".tsx"].includes(extension);

  if (!isCode || isApiRouteFile(file) || relativePath.includes(".server.")) {
    return false;
  }

  return (
    file.content.includes('"use client"') ||
    file.content.includes("'use client'") ||
    relativePath.includes("/components/") ||
    relativePath.startsWith("components/") ||
    (relativePath.includes("/pages/") && !relativePath.includes("/pages/api/")) ||
    relativePath.startsWith("public/")
  );
}

function isServerOnlyFile(file: SourceFile) {
  const relativePath = file.relativePath.toLowerCase();

  return (
    isApiRouteFile(file) ||
    relativePath.includes("/server/") ||
    relativePath.includes(".server.") ||
    relativePath.includes("/lib/server/") ||
    relativePath === "middleware.ts" ||
    relativePath === "middleware.js"
  );
}

function isApiRouteFile(file: SourceFile) {
  const relativePath = file.relativePath.toLowerCase();

  return (
    /(^|\/)app\/api\/.+\/route\.(ts|tsx|js|jsx|mjs|cjs)$/.test(relativePath) ||
    /(^|\/)pages\/api\/.+\.(ts|tsx|js|jsx|mjs|cjs)$/.test(relativePath)
  );
}

function isWebhookFile(file: SourceFile) {
  const relativePath = file.relativePath.toLowerCase();
  return relativePath.includes("webhook") || /\bwebhook\b/i.test(file.content);
}

function declaresMutatingHandler(content: string) {
  return /export\s+(?:async\s+)?function\s+(?:POST|PUT|PATCH|DELETE)\b/.test(
    content,
  );
}

function hasAuthCheck(content: string) {
  return authPattern.test(content);
}

function lineNumberAt(content: string, index: number) {
  return content.slice(0, index).split(/\r?\n/).length;
}

function firstMatchingLine(file: SourceFile, pattern: RegExp) {
  const lineIndex = file.lines.findIndex((line) => pattern.test(line));
  return lineIndex >= 0 ? lineIndex + 1 : 1;
}

function firstHandlerEvidence(file: SourceFile) {
  const line =
    file.lines.find((candidate) =>
      /export\s+(?:async\s+)?function\s+(?:GET|POST|PUT|PATCH|DELETE)/.test(
        candidate,
      ),
    ) ?? file.lines[0] ?? "";

  return sanitizeLine(line);
}

function sanitizeLine(line: string) {
  let sanitized = line.trim();

  for (const secretPattern of SECRET_PATTERNS) {
    secretPattern.pattern.lastIndex = 0;
    sanitized = sanitized.replace(secretPattern.pattern, "[redacted]");
  }

  return sanitized
    .replace(/(["'=:\s])([A-Za-z0-9_./+=-]{20,})(["']?)/g, "$1[redacted]$3")
    .slice(0, 220);
}
