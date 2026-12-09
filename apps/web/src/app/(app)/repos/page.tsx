import type { Metadata } from "next";

import { ReposView } from "@/components/repos/repos-view";

export const metadata: Metadata = { title: "Repositories" };

export default function ReposPage() {
  return <ReposView />;
}
