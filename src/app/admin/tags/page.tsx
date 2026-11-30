import type { Metadata } from "next";
import { TermsPage } from "../_components/TermsPage";

export const metadata: Metadata = { title: "Tags" };

export default async function Tags({ searchParams }: PageProps<"/admin/tags">) {
  return <TermsPage tax="tag" sp={await searchParams} />;
}
