import { Search } from "lucide-react";
import Link from "next/link";
import { getMenus } from "@/lib/appearance";
import { Logo } from "./Logo";

export async function SiteHeader() {
  const { header } = await getMenus();
  return (
    <header className="sticky top-0 z-30 border-b border-black/5 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <Link href="/" className="text-brand-600" aria-label="Golf Personalities home">
          <Logo className="text-ink [&_svg]:text-brand-500" />
        </Link>
        <nav aria-label="Main" className="-mx-3 overflow-x-auto sm:mx-0 sm:-mr-2">
          <ul className="flex items-center gap-1 text-sm font-medium whitespace-nowrap">
            {header.map((item) => (
              <li key={`${item.url}-${item.label}`}>
                <Link
                  href={item.url}
                  target={item.newTab ? "_blank" : undefined}
                  rel={item.newTab ? "noopener" : undefined}
                  className="rounded-full px-3 py-2 text-muted transition hover:bg-brand-50 hover:text-brand-700"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/blog#search" aria-label="Search articles" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-brand-50 hover:text-brand-700">
                <Search size={18} aria-hidden="true" />
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
