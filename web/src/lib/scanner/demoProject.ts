import { createScanReport } from "./scanProject";
import type { FileScanResult, ScanReport, SourceFile } from "./types";

export const DEMO_PROJECT_PATH = "demo:broken-next-app";

const demoFiles: Array<Pick<SourceFile, "relativePath" | "content">> = [
  {
    relativePath: "package.json",
    content: `{
  "name": "broken-next-app",
  "private": true,
  "scripts": {
    "dev": "next dev"
  },
  "dependencies": {
    "next": "16.2.7",
    "openai": "^6.10.0",
    "react": "19.2.4",
    "react-dom": "19.2.4",
    "stripe": "^21.0.0"
  }
}
`,
  },
  {
    relativePath: "src/app/api/admin/delete-user/route.ts",
    content: `export async function POST(request: Request) {
  const { userId } = await request.json();

  return Response.json({
    deleted: userId,
  });
}
`,
  },
  {
    relativePath: "src/app/api/ai/chat/route.ts",
    content: `import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export async function POST(request: Request) {
  const { prompt } = await request.json();
  const response = await openai.chat.completions.create({
    model: "gpt-4.1",
    messages: [{ role: "user", content: prompt }],
  });

  return Response.json({ text: response.choices[0]?.message.content });
}
`,
  },
  {
    relativePath: "src/app/api/stripe/webhook/route.ts",
    content: `import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(request: Request) {
  const event = await request.json();

  if (event.type === "checkout.session.completed") {
    await stripe.customers.retrieve(event.data.object.customer);
  }

  return Response.json({ received: true });
}
`,
  },
  {
    relativePath: "src/app/page.tsx",
    content: `import { ClientWidget } from "../components/ClientWidget";

export default function Page() {
  return <ClientWidget />;
}
`,
  },
  {
    relativePath: "src/components/ClientWidget.tsx",
    content: `"use client";

const openAiKey = "sk-proj-launchguardfixture000000000000000000000000";
const supabaseServiceRole = "service_role_fixture_should_never_be_public";

export function ClientWidget() {
  return (
    <main>
      <h1>Broken launch fixture</h1>
      <p>{openAiKey.slice(0, 8)}</p>
      <p>{supabaseServiceRole}</p>
    </main>
  );
}
`,
  },
];

export function scanDemoProject(): ScanReport {
  const files = demoFiles.map(toSourceFile);
  const scanResult: FileScanResult = {
    root: DEMO_PROJECT_PATH,
    files,
    skipped: [],
    scannedBytes: files.reduce((total, file) => total + file.size, 0),
  };

  return createScanReport(scanResult);
}

function toSourceFile(file: Pick<SourceFile, "relativePath" | "content">): SourceFile {
  return {
    absolutePath: `/demo/${file.relativePath}`,
    relativePath: file.relativePath,
    content: file.content,
    size: Buffer.byteLength(file.content, "utf8"),
    lines: file.content.split(/\r?\n/),
  };
}
