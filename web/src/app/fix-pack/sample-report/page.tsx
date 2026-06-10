import type { Metadata } from "next";

import { SampleFixPackReport } from "./sample-report-view";

export const metadata: Metadata = {
  title: "Sample Fix Pack Report | LaunchGuard",
  description:
    "An example of the interactive HTML report delivered with the LaunchGuard Fix Pack.",
};

export default function SampleFixPackReportPage() {
  return <SampleFixPackReport />;
}
