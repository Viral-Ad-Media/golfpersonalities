import type { Metadata } from "next";
import { eq, ilike, or, sql } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { post, user } from "@/db/schema";
import { ROLES, requireAdmin } from "@/lib/session";
import { bulkUsers, deleteUser } from "../_actions/users";
import { CheckAll } from "../_components/CheckAll";
import { DoneNotice, Notice, PageHeader } from "../_components/ui";

export const metadata: Metadata = { title: "Users" };

export default async function Users({ searchParams }: PageProps<"/admin/users">) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const role = typeof sp.role === "string" ? sp.role : "";
  const s = typeof sp.s === "string" ? sp.s : "";
  const rows = await db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt, posts: sql<number>`count(${post.id})::int` })
    .from(user)
    .leftJoin(post, eq(post.authorId, user.id))
    .where(s ? or(ilike(user.name, `%${s}%`), ilike(user.email, `%${s}%`)) : undefined)
    .groupBy(user.id)
    .orderBy(user.name);
  const shown = role ? rows.filter((r) => r.role === role) : rows;
  const formId = "users-list";

  return (
    <>
      <PageHeader title="Users" action={{ href: "/admin/users/new", label: "Add New User" }} />
      <DoneNotice done={sp.done} noun="user" />
      {sp.error === "self" && <Notice type="error">You can&apos;t delete the account you&apos;re signed in with.</Notice>}
      <ul className="subsubsub">
        <li>
          <Link href="/admin/users" className={!role ? "current" : ""}>
            All <span className="count">({rows.length})</span>
          </Link>
        </li>
        {Object.entries(ROLES).map(([k, label]) => {
          const n = rows.filter((r) => r.role === k).length;
          return n ? (
            <li key={k}>
              <Link href={`/admin/users?role=${k}`} className={role === k ? "current" : ""}>
                {label} <span className="count">({n})</span>
              </Link>
            </li>
          ) : null;
        })}
      </ul>
      <form className="search-box" method="get" action="/admin/users" role="search">
        <input type="search" name="s" defaultValue={s} aria-label="Search users" />
        <button className="button">Search Users</button>
      </form>
      <form id={formId} action={bulkUsers} />
      <div className="tablenav top">
        <div className="actions">
          <select name="action" form={formId} defaultValue="" aria-label="Bulk actions">
            <option value="">Bulk actions</option>
            <option value="delete">Delete</option>
            <option value="logout">Sign out everywhere</option>
          </select>
          <button className="button" form={formId}>Apply</button>
        </div>
        <div className="actions">
          <select name="newRole" form={formId} defaultValue="" aria-label="Change role to">
            <option value="">Change role to…</option>
            {Object.entries(ROLES).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
          <button className="button" form={formId}>Change</button>
        </div>
        <div className="tablenav-pages">{shown.length} items</div>
      </div>
      <table className="widefat striped">
        <thead>
          <tr>
            <td className="check-column"><CheckAll formId={formId} /></td>
            <th>Username</th>
            <th className="hide-sm">Name</th>
            <th>Email</th>
            <th>Role</th>
            <th style={{ width: 60, textAlign: "center" }}>Posts</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((u) => (
            <tr key={u.id}>
              <th className="check-column">
                {u.id !== me.user.id && <input type="checkbox" name="ids" value={u.id} form={formId} aria-label={`Select ${u.email}`} />}
              </th>
              <td className="column-name">
                <strong style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span className="wpa-avatar" style={{ width: 32, height: 32, borderRadius: 3, background: "#72aee6", display: "inline-grid", placeItems: "center", color: "#1d2327" }}>{(u.name || u.email)[0].toUpperCase()}</span>
                  <Link href={u.id === me.user.id ? "/admin/profile" : `/admin/users/${u.id}`}>{u.email.split("@")[0]}</Link>
                </strong>
                <div className="row-actions">
                  <span><Link href={u.id === me.user.id ? "/admin/profile" : `/admin/users/${u.id}`}>Edit</Link></span>
                  {u.id !== me.user.id && (
                    <span className="delete">
                      <button form={formId} formAction={deleteUser.bind(null, u.id)}>Delete</button>
                    </span>
                  )}
                </div>
              </td>
              <td className="hide-sm">{u.name}</td>
              <td><a href={`mailto:${u.email}`}>{u.email}</a></td>
              <td>{ROLES[u.role as keyof typeof ROLES] ?? u.role}</td>
              <td style={{ textAlign: "center" }}>{u.posts ? <Link href={`/admin/posts?s=`}>{u.posts}</Link> : 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="postbox" style={{ marginTop: 20, padding: 12 }}>
        <strong>What each role can do</strong>
        <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
          <li><strong>Administrator</strong>: everything, including users, settings, SEO and tools.</li>
          <li><strong>Editor</strong>: publish and manage all posts and pages, categories, tags, comments, media and SEO.</li>
          <li><strong>Author</strong>: write, publish and upload media for their own posts.</li>
          <li><strong>Contributor</strong>: write their own posts and submit them for review. Can&apos;t publish or upload.</li>
          <li><strong>Subscriber</strong>: can sign in but has no dashboard access.</li>
        </ul>
      </div>
    </>
  );
}
