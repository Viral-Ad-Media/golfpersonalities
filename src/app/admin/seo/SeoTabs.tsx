import Link from "next/link";

const TABS = [
  ["analysis", "/admin/seo", "SEO Analysis"],
  ["titles", "/admin/seo/titles", "Titles & Meta"],
  ["sitemap", "/admin/seo/sitemap", "Sitemap Settings"],
  ["redirections", "/admin/seo/redirections", "Redirections"],
] as const;

export function SeoTabs({ current }: { current: (typeof TABS)[number][0] }) {
  return (
    <nav className="nav-tab-wrapper" aria-label="SEO sections">
      {TABS.map(([k, href, label]) => (
        <Link key={k} href={href} className={`nav-tab ${current === k ? "nav-tab-active" : ""}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
