import { DEMO_PROJECT_PATH, scanDemoProject } from "@/lib/scanner/demoProject";
import { scanProject } from "@/lib/scanner/scanProject";

export const runtime = "nodejs";

type ScanRequest = {
  projectPath?: unknown;
};

export async function POST(request: Request) {
  let body: ScanRequest;

  try {
    body = (await request.json()) as ScanRequest;
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (typeof body.projectPath !== "string" || body.projectPath.trim().length === 0) {
    return Response.json({ error: "projectPath is required." }, { status: 400 });
  }

  const projectPath = body.projectPath.trim();

  if (projectPath === DEMO_PROJECT_PATH) {
    return Response.json(scanDemoProject());
  }

  if (!isLocalRequest(request)) {
    return Response.json(
      {
        error:
          "Hosted LaunchGuard can only run the safe demo scan. Use demo:broken-next-app, or run locally to scan a real project path.",
      },
      { status: 403 },
    );
  }

  try {
    const report = await scanProject(projectPath);
    return Response.json(report);
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "LaunchGuard could not scan that project path.",
      },
      { status: 400 },
    );
  }
}

function isLocalRequest(request: Request) {
  const hostHeader = request.headers.get("host") ?? "";
  const host = hostHeader.startsWith("[")
    ? hostHeader.slice(1, hostHeader.indexOf("]"))
    : hostHeader.split(":")[0];

  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}
