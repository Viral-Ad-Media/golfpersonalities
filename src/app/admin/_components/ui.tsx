import Link from "next/link";
import type { ReactNode } from "react";
import { ratingFor } from "@/lib/seo/analyzer";

export function PageHeader({ title, action, children }: { title: string; action?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <>
      <h1 className="wpa-title">{title}</h1>
      {action && (
        <Link href={action.href} className="wpa-page-title-action">
          {action.label}
        </Link>
      )}
      {children}
      <hr className="wpa-end" />
    </>
  );
}

export function Notice({ type = "success", children }: { type?: "success" | "error" | "warning" | "info"; children: ReactNode }) {
  return (
    <div className={`wpa-notice ${type}`} role={type === "error" ? "alert" : "status"}>
      <p>{children}</p>
    </div>
  );
}

export function Postbox({ title, children, className = "", headerExtra }: { title: ReactNode; children: ReactNode; className?: string; headerExtra?: ReactNode }) {
  return (
    <div className={`postbox ${className}`}>
      <div className="postbox-header">
        <h2>{title}</h2>
        {headerExtra}
      </div>
      <div className="inside">{children}</div>
    </div>
  );
}

export function SeoBadge({ score, keyword }: { score: number | null | undefined; keyword?: string | null }) {
  if (score == null) return <span className="seo-badge" title="No focus keyword">N/A</span>;
  return (
    <span>
      <span className={`seo-badge ${ratingFor(score)}`}>{score} / 100</span>
      {keyword && <span className="seo-kw">Keyword: {keyword.split(",")[0]}</span>}
    </span>
  );
}

export function wpDate(d: Date | null | undefined) {
  if (!d) return "—";
  const date = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "UTC" }).format(d).replace(/-/g, "/");
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(d).toLowerCase();
  return `${date} at ${time}`;
}

export const STATUS_LABEL: Record<string, string> = {
  published: "Published",
  draft: "Draft",
  pending: "Pending",
  private: "Private",
  trash: "Trash",
};

export function Pagination({ total, page, perPage, href }: { total: number; page: number; perPage: number; href: (p: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  return (
    <div className="tablenav-pages">
      <span>{total} item{total === 1 ? "" : "s"}</span>
      {pages > 1 && (
        <>
          {page > 1 ? <Link className="button" href={href(1)} aria-label="First page">«</Link> : <span className="button" aria-hidden>«</span>}
          {page > 1 ? <Link className="button" href={href(page - 1)} aria-label="Previous page">‹</Link> : <span className="button" aria-hidden>‹</span>}
          <span>
            {page} of {pages}
          </span>
          {page < pages ? <Link className="button" href={href(page + 1)} aria-label="Next page">›</Link> : <span className="button" aria-hidden>›</span>}
          {page < pages ? <Link className="button" href={href(pages)} aria-label="Last page">»</Link> : <span className="button" aria-hidden>»</span>}
        </>
      )}
    </div>
  );
}

export function DoneNotice({ done, noun = "post" }: { done?: string | string[]; noun?: string }) {
  if (typeof done !== "string") return null;
  const [action, n] = done.split(":");
  const count = Number(n) || 0;
  const plural = `${noun}${count === 1 ? "" : "s"}`;
  const text: Record<string, string> = {
    trash: `${count} ${plural} moved to the Trash.`,
    restore: `${count} ${plural} restored from the Trash.`,
    delete: `${count} ${plural} permanently deleted.`,
    publish: `${count} ${plural} published.`,
    draft: `${count} ${plural} switched to draft.`,
    rescore: `SEO score recalculated for ${count} ${plural}.`,
    edit: `${count} ${plural} updated.`,
    approve: `${count} ${plural} approved.`,
    unapprove: `${count} ${plural} unapproved.`,
    spam: `${count} ${plural} marked as spam.`,
    saved: `Saved.`,
  };
  return <Notice>{text[action] ?? "Done."}</Notice>;
}
