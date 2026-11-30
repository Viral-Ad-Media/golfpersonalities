import Link from "next/link";
import { getMenus, getWidgets } from "@/lib/appearance";
import { Logo } from "./Logo";
import { WidgetArea } from "./Widgets";

export async function SiteFooter() {
  const [{ footer }, widgets] = await Promise.all([getMenus(), getWidgets()]);
  return (
    <footer className="mt-24 bg-brand-900 text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1.2fr_2fr]">
        <div className="space-y-4">
          <Logo className="[&_span_span]:text-sun" />
          <p className="max-w-sm text-sm text-white/80">
            Stories about the people who make golf interesting: the pros, their families, the legends, and the gear and traditions around the game.
          </p>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/90">
              {footer.map((item) => (
                <li key={`${item.url}-${item.label}`}>
                  <Link className="hover:underline" href={item.url} target={item.newTab ? "_blank" : undefined} rel={item.newTab ? "noopener" : undefined}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <WidgetArea widgets={widgets.footer} dark className="grid gap-8 sm:grid-cols-2" />
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/60">© {new Date().getFullYear()} Golf Personalities. All rights reserved.</div>
    </footer>
  );
}
