import { getSettings } from "@/lib/settings";
import { taxonomyUrls, urlset, xmlResponse } from "@/lib/sitemap";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await getSettings()).sitemapIncludeCategories) return new Response("Not found", { status: 404 });
  return xmlResponse(urlset(await taxonomyUrls("category")));
}
