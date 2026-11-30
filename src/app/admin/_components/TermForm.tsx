"use client";

import { useActionState, useEffect, useRef } from "react";

type State = { error?: string; ok?: boolean };

export function TermForm({
  action,
  parents,
  one,
  initial,
}: {
  action: (prev: State, fd: FormData) => Promise<State>;
  parents?: { id: number; name: string }[];
  one: string;
  initial?: { name: string; slug: string; description: string | null; parentId?: number | null; id?: number };
}) {
  const [state, formAction, pending] = useActionState<State, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && !initial) ref.current?.reset();
  }, [state, initial]);
  return (
    <form ref={ref} action={formAction} style={{ display: "grid", gap: 14 }}>
      {state.error && <div className="wpa-notice error"><p>{state.error}</p></div>}
      {state.ok && !initial && <div className="wpa-notice success"><p>{one} added.</p></div>}
      <label>
        Name
        <input type="text" name="name" className="large-text" required defaultValue={initial?.name} />
        <span className="wpa-desc" style={{ display: "block" }}>The name is how it appears on your site.</span>
      </label>
      <label>
        Slug
        <input type="text" name="slug" className="large-text" defaultValue={initial?.slug} />
        <span className="wpa-desc" style={{ display: "block" }}>The “slug” is the URL-friendly version of the name. It is usually all lowercase and contains only letters, numbers, and hyphens.</span>
      </label>
      {parents && (
        <label>
          Parent {one}
          <select name="parentId" defaultValue={initial?.parentId ?? ""} className="large-text">
            <option value="">None</option>
            {parents.filter((p) => p.id !== initial?.id).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Description
        <textarea name="description" rows={5} className="large-text" defaultValue={initial?.description ?? ""} />
        <span className="wpa-desc" style={{ display: "block" }}>Shown on the {one.toLowerCase()} archive page and used as its meta description.</span>
      </label>
      <div>
        <button className="button button-primary" disabled={pending}>
          {initial ? "Update" : `Add New ${one}`}
        </button>
      </div>
    </form>
  );
}
