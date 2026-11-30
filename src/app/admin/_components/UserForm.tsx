"use client";

import { useActionState } from "react";

type State = { error?: string; ok?: boolean; message?: string };
const ROLE_LIST = [
  ["reader", "Subscriber"],
  ["contributor", "Contributor"],
  ["author", "Author"],
  ["editor", "Editor"],
  ["admin", "Administrator"],
] as const;

export function UserForm({
  action,
  initial,
  canSetRole,
  isNew,
}: {
  action: (p: State, fd: FormData) => Promise<State>;
  initial?: { name: string; email: string; role: string };
  canSetRole: boolean;
  isNew?: boolean;
}) {
  const [state, formAction, pending] = useActionState<State, FormData>(action, {});
  return (
    <form action={formAction}>
      {state.error && <div className="wpa-notice error"><p>{state.error}</p></div>}
      {state.ok && <div className="wpa-notice success"><p>{state.message}</p></div>}
      <h2 className="wpa-h2">Name</h2>
      <table className="form-table" role="presentation">
        <tbody>
          <tr>
            <th><label htmlFor="name">Display name</label></th>
            <td><input id="name" name="name" type="text" className="regular-text" defaultValue={initial?.name} required={!isNew} /></td>
          </tr>
          {canSetRole && (
            <tr>
              <th><label htmlFor="role">Role</label></th>
              <td>
                <select id="role" name="role" defaultValue={initial?.role ?? "author"}>
                  {ROLE_LIST.map(([k, l]) => (
                    <option key={k} value={k}>{l}</option>
                  ))}
                </select>
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <h2 className="wpa-h2">Contact Info</h2>
      <table className="form-table" role="presentation">
        <tbody>
          <tr>
            <th><label htmlFor="email">Email (required)</label></th>
            <td><input id="email" name="email" type="email" className="regular-text" defaultValue={initial?.email} required /></td>
          </tr>
        </tbody>
      </table>
      <h2 className="wpa-h2">Account Management</h2>
      <table className="form-table" role="presentation">
        <tbody>
          <tr>
            <th><label htmlFor="password">{isNew ? "Password" : "New Password"}</label></th>
            <td>
              <input id="password" name="password" type="password" className="regular-text" autoComplete="new-password" required={isNew} minLength={10} />
              <p className="description">At least 10 characters. {isNew ? "" : "Leave empty to keep the current password."}</p>
            </td>
          </tr>
          {!isNew && (
            <tr>
              <th><label htmlFor="confirm">Repeat New Password</label></th>
              <td><input id="confirm" name="confirm" type="password" className="regular-text" autoComplete="new-password" /></td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="submit">
        <button className="button button-primary" disabled={pending}>
          {isNew ? "Add New User" : initial ? "Update User" : "Update Profile"}
        </button>
      </p>
    </form>
  );
}
