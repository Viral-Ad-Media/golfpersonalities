"use client";

import { useActionState, type ReactNode } from "react";

export type Field =
  | { key: string; label: string; type: "text" | "email" | "url" | "number"; value: string | number; help?: ReactNode; className?: string }
  | { key: string; label: string; type: "checkbox"; value: boolean; text: string; help?: ReactNode }
  | { key: string; label: string; type: "select"; value: string; options: [string, string][]; help?: ReactNode }
  | { key: string; label: string; type: "static"; value: ReactNode; help?: ReactNode };

type State = { ok?: boolean; error?: string };

export function SettingsForm({ fields, action }: { fields: Field[]; action: (p: State, fd: FormData) => Promise<State> }) {
  const [state, formAction, pending] = useActionState<State, FormData>(action, {});
  return (
    <form action={formAction}>
      {state.ok && <div className="wpa-notice success"><p><strong>Settings saved.</strong></p></div>}
      {state.error && <div className="wpa-notice error"><p>{state.error}</p></div>}
      <table className="form-table" role="presentation">
        <tbody>
          {fields.map((f) => (
            <tr key={f.key}>
              <th scope="row">
                <label htmlFor={f.key}>{f.label}</label>
              </th>
              <td>
                {f.type === "checkbox" ? (
                  <label>
                    <input id={f.key} type="checkbox" name={f.key} defaultChecked={f.value} /> {f.text}
                  </label>
                ) : f.type === "select" ? (
                  <select id={f.key} name={f.key} defaultValue={f.value}>
                    {f.options.map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                ) : f.type === "static" ? (
                  <span id={f.key}>{f.value}</span>
                ) : (
                  <input id={f.key} name={f.key} type={f.type} defaultValue={f.value} className={f.type === "number" ? "small-text" : f.className ?? "regular-text"} min={f.type === "number" ? 1 : undefined} />
                )}
                {f.help && <p className="description">{f.help}</p>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="submit">
        <button className="button button-primary" disabled={pending}>Save Changes</button>
      </p>
    </form>
  );
}
