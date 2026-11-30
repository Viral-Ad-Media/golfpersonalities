"use client";

import { useActionState, useEffect, useRef } from "react";
import { quickDraft, type SaveState } from "../_actions/posts";

export function QuickDraft() {
  const [state, action, pending] = useActionState<SaveState, FormData>(quickDraft, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state.ok, state.at]);
  return (
    <form ref={form} action={action} style={{ display: "grid", gap: 8 }}>
      <label>
        Title
        <input type="text" name="title" className="large-text" autoComplete="off" />
      </label>
      <label>
        Content
        <textarea name="content" rows={3} className="large-text" placeholder="What's on your mind?" />
      </label>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button className="button button-primary" disabled={pending}>
          Save Draft
        </button>
        {state.error && <span style={{ color: "#b32d2e" }}>{state.error}</span>}
        {state.ok && <span>{state.message}</span>}
      </div>
    </form>
  );
}
