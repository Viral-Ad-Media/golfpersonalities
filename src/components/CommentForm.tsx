"use client";

import { useActionState, useEffect, useRef } from "react";
import { submitComment, type CommentState } from "@/app/(site)/_actions/comments";

export function CommentForm({ postId, loggedInAs }: { postId: number; loggedInAs?: string | null }) {
  const [state, action, pending] = useActionState<CommentState, FormData>(submitComment, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state.ok, state.at]);

  return (
    <form ref={form} action={action} className="mt-6 space-y-4 rounded-2xl bg-brand-50/60 p-5 ring-1 ring-brand-100 sm:p-6">
      <h3 className="font-display text-xl font-bold">Leave a reply</h3>
      {loggedInAs ? (
        <p className="text-sm text-muted">Logged in as {loggedInAs}.</p>
      ) : (
        <p className="text-sm text-muted">Your email address will not be published. Comments are reviewed before they appear.</p>
      )}
      <input type="hidden" name="postId" value={postId} />
      <div aria-hidden="true" className="hidden">
        <label>
          Leave this empty <input name="hp_website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <label className="block">
        <span className="text-sm font-medium">Comment</span>
        <textarea name="content" required rows={5} maxLength={5000} className="input mt-1" />
      </label>
      {!loggedInAs && (
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="text-sm font-medium">Name</span>
            <input name="name" required autoComplete="name" className="input mt-1" />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Email</span>
            <input name="email" type="email" required autoComplete="email" className="input mt-1" />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Website</span>
            <input name="url" type="url" autoComplete="url" className="input mt-1" />
          </label>
        </div>
      )}
      {state.error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p role="status" className="text-sm font-medium text-brand-700">
          {state.ok === "approved" ? "Thanks, your comment is live." : "Thanks! Your comment is awaiting moderation."}
        </p>
      )}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Posting…" : "Post Comment"}
      </button>
    </form>
  );
}
