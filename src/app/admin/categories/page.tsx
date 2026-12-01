import type { Metadata } from "next";
import { TermsPage } from "../_components/TermsPage";

export const metadata: Metadata = { title: "Categories" };

export default async function Categories({ searchParams }: PageProps<"/admin/categories">) {
  return <TermsPage tax="category" sp={await searchParams} />;
}
