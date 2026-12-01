"use client";

import { useActionState, useEffect, useRef } from "react";
import { saveRedirect } from "../../_actions/seo";

export function RedirectForm() {
  const [state, action, pending] = useActionState(saveRedirect, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto auto", gap: 8, alignItems: "end" }}>
      <label>
        Source URL
        <input type="text" name="source" placeholder="/old-post-url" className="large-text" required />
      </label>
      <label>
        Destination URL
        <input type="text" name="destination" placeholder="/new-post-url or https://…" className="large-text" />
      </label>
      <label>
        Type
        <select name="statusCode" defaultValue="301">
          <option value="301">301 Permanent</option>
          <option value="302">302 Temporary</option>
          <option value="307">307 Temporary</option>
          <option value="410">410 Content Deleted</option>
        </select>
      </label>
      <button className="button button-primary" disabled={pending}>Add Redirect</button>
      {state.error && <p style={{ color: "#b32d2e", gridColumn: "1 / -1", margin: 0 }}>{state.error}</p>}
      {state.ok && <p style={{ gridColumn: "1 / -1", margin: 0 }}>Redirect saved.</p>}
    </form>
  );
}
