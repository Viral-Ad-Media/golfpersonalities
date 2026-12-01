import type { TocItem } from "@/lib/toc";

export function Toc({ items }: { items: TocItem[] }) {
  if (items.length < 2) return null;
  return (
    <nav aria-label="Table of contents" className="toc not-prose mb-8 rounded-xl border border-brand-100 bg-brand-50/60">
      <details open className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3 font-display font-bold text-ink">
          Table of Contents
          <span className="text-xs font-semibold text-brand-700 group-open:hidden">Show</span>
          <span className="hidden text-xs font-semibold text-brand-700 group-open:inline">Hide</span>
        </summary>
        <ol className="space-y-1.5 border-t border-brand-100 px-5 py-4 text-sm">
          {items.map((i) => (
            <li key={i.id} className={i.level === 3 ? "pl-5" : ""}>
              <a href={`#${i.id}`} className="text-ink/80 hover:text-brand-700 hover:underline">
                {i.text}
              </a>
            </li>
          ))}
        </ol>
      </details>
    </nav>
  );
}
