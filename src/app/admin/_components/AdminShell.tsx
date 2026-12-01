"use client";

import {
  ChevronLeft,
  FileText,
  Gauge,
  Paintbrush,
  Wrench,
  Image as ImageIcon,
  Library,
  Menu,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Settings,
  User,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth-client";

type Sub = { href: string; label: string; match?: RegExp };
type Item = { href: string; label: string; icon: ReactNode; match: RegExp; sub?: Sub[]; count?: number; roles?: string[] };

export function AdminShell({
  children,
  user,
  siteTitle,
  pendingComments,
}: {
  children: ReactNode;
  user: { name: string; email: string; role: string };
  siteTitle: string;
  pendingComments: number;
}) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }

  const editor = user.role === "admin" || user.role === "editor";
  const items: Item[] = [
    { href: "/admin", label: "Dashboard", icon: <Gauge />, match: /^\/admin$/, sub: [{ href: "/admin", label: "Home", match: /^\/admin$/ }] },
    { href: "sep", label: "", icon: null, match: /$^/ },
    {
      href: "/admin/posts",
      label: "Posts",
      icon: <Pin />,
      match: /^\/admin\/(posts|categories|tags)/,
      sub: [
        { href: "/admin/posts", label: "All Posts", match: /^\/admin\/posts(\/\d+)?$/ },
        { href: "/admin/posts/new", label: "Add New Post", match: /^\/admin\/posts\/new$/ },
        ...(editor
          ? [
              { href: "/admin/categories", label: "Categories", match: /^\/admin\/categories/ },
              { href: "/admin/tags", label: "Tags", match: /^\/admin\/tags/ },
            ]
          : []),
      ],
    },
    {
      href: "/admin/media",
      label: "Media",
      icon: <ImageIcon />,
      match: /^\/admin\/media/,
      sub: [
        { href: "/admin/media", label: "Library", match: /^\/admin\/media(\/\d+)?$/ },
        { href: "/admin/media/new", label: "Add New Media File", match: /^\/admin\/media\/new$/ },
      ],
    },
    ...(editor
      ? [
          {
            href: "/admin/pages",
            label: "Pages",
            icon: <FileText />,
            match: /^\/admin\/pages/,
            sub: [
              { href: "/admin/pages", label: "All Pages", match: /^\/admin\/pages(\/\d+)?$/ },
              { href: "/admin/pages/new", label: "Add New Page", match: /^\/admin\/pages\/new$/ },
            ],
          },
          { href: "/admin/comments", label: "Comments", icon: <MessageSquare />, match: /^\/admin\/comments/, count: pendingComments },
          { href: "sep2", label: "", icon: null, match: /$^/ },
          {
            href: "/admin/seo",
            label: "SEO",
            icon: <Search />,
            match: /^\/admin\/seo/,
            sub: [
              { href: "/admin/seo", label: "SEO Analysis", match: /^\/admin\/seo$/ },
              { href: "/admin/seo/titles", label: "Titles & Meta", match: /^\/admin\/seo\/titles/ },
              { href: "/admin/seo/sitemap", label: "Sitemap Settings", match: /^\/admin\/seo\/sitemap/ },
              { href: "/admin/seo/redirections", label: "Redirections", match: /^\/admin\/seo\/redirections/ },
            ],
          },
        ]
      : []),
    ...(user.role === "admin"
      ? [
          {
            href: "/admin/appearance/menus",
            label: "Appearance",
            icon: <Paintbrush />,
            match: /^\/admin\/appearance/,
            sub: [
              { href: "/admin/appearance/menus", label: "Menus", match: /^\/admin\/appearance\/menus/ },
              { href: "/admin/appearance/widgets", label: "Widgets", match: /^\/admin\/appearance\/widgets/ },
            ],
          },
          {
            href: "/admin/users",
            label: "Users",
            icon: <Users />,
            match: /^\/admin\/(users|profile)/,
            sub: [
              { href: "/admin/users", label: "All Users", match: /^\/admin\/users(\/[^/]+)?$/ },
              { href: "/admin/users/new", label: "Add New User", match: /^\/admin\/users\/new$/ },
              { href: "/admin/profile", label: "Profile", match: /^\/admin\/profile$/ },
            ],
          },
          {
            href: "/admin/tools/import",
            label: "Tools",
            icon: <Wrench />,
            match: /^\/admin\/tools/,
            sub: [
              { href: "/admin/tools/import", label: "Import", match: /^\/admin\/tools\/import/ },
              { href: "/admin/tools/export", label: "Export", match: /^\/admin\/tools\/export/ },
            ],
          },
          {
            href: "/admin/settings",
            label: "Settings",
            icon: <Settings />,
            match: /^\/admin\/settings/,
            sub: [
              { href: "/admin/settings", label: "General", match: /^\/admin\/settings$/ },
              { href: "/admin/settings/reading", label: "Reading", match: /^\/admin\/settings\/reading/ },
              { href: "/admin/settings/discussion", label: "Discussion", match: /^\/admin\/settings\/discussion/ },
            ],
          },
        ]
      : [{ href: "/admin/profile", label: "Profile", icon: <User />, match: /^\/admin\/profile/ }]),
  ];

  async function signOut() {
    await authClient.signOut();
    router.push("/sign-in?loggedout=1");
    router.refresh();
  }

  const initials = (user.name || user.email).slice(0, 1).toUpperCase();

  return (
    <div className={`wpa ${open ? "menu-open" : ""}`}>
      <div className="wpa-bar" role="navigation" aria-label="Toolbar">
        <div className="wpa-bar-group">
          <button className="wpa-burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <Menu size={20} />
          </button>
          <div className="wpa-bar-dd">
            <Link href="/" title="Visit site">
              <Library size={16} /> <span className="hide-sm">{siteTitle}</span>
            </Link>
            <div className="wpa-bar-menu">
              <Link href="/">Visit Site</Link>
              <Link href="/admin">Dashboard</Link>
            </div>
          </div>
          {editor && (
            <Link href="/admin/comments" title="Comments awaiting moderation" className="hide-sm">
              <MessageSquare size={16} /> {pendingComments}
            </Link>
          )}
          <div className="wpa-bar-dd">
            <Link href="/admin/posts/new">
              <Plus size={16} /> <span className="hide-sm">New</span>
            </Link>
            <div className="wpa-bar-menu">
              <Link href="/admin/posts/new">Post</Link>
              <Link href="/admin/media/new">Media</Link>
              {editor && <Link href="/admin/pages/new">Page</Link>}
              {user.role === "admin" && <Link href="/admin/users/new">User</Link>}
            </div>
          </div>
        </div>
        <div className="wpa-bar-dd right">
          <Link href="/admin/profile">
            <span className="hide-sm">Howdy, {user.name || user.email}</span> <span className="wpa-avatar">{initials}</span>
          </Link>
          <div className="wpa-bar-menu">
            <Link href="/admin/profile">Edit Profile</Link>
            <button onClick={signOut}>Log Out</button>
          </div>
        </div>
      </div>

      <nav className="wpa-menu" aria-label="Main menu">
        <ul>
          {items.map((item) => {
            if (item.href.startsWith("sep")) return <li key={item.href} className="wpa-sep" aria-hidden="true" />;
            const current = item.match.test(path);
            return (
              <li key={item.href} className={`wpa-top ${current ? "current" : ""}`}>
                <Link href={item.href} aria-current={current ? "page" : undefined}>
                  {item.icon}
                  <span className="lbl">
                    {item.label}
                    {item.count ? <span className="wpa-count">{item.count}</span> : null}
                  </span>
                </Link>
                {item.sub && (
                  <ul className="wpa-sub">
                    {item.sub.map((s) => (
                      <li key={s.href}>
                        <Link href={s.href} className={s.match?.test(path) ? "current" : ""}>
                          {s.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
        <Link href="/" className="wpa-collapse" style={{ textDecoration: "none" }}>
          <ChevronLeft size={18} /> <span>Back to site</span>
        </Link>
      </nav>

      <div className="wpa-body">
        <div className="wpa-wrap">{children}</div>
      </div>
      <footer className="wpa-footer">
        <span>Thank you for creating with {siteTitle}.</span>
        <span>Next.js dashboard</span>
      </footer>
    </div>
  );
}
