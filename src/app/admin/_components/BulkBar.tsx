"use client";

import { useState } from "react";

type Opt = { value: string; label: string };

/**
 * Bulk actions dropdown. Choosing "Edit" opens the bulk edit panel, like the
 * WordPress posts screen.
 */
export function BulkBar({
  options,
  categories,
  formId,
}: {
  options: Opt[];
  categories?: { id: number; name: string }[];
  formId: string;
}) {
  const [action, setAction] = useState("");
  return (
    <>
      <div className="actions">
        <label className="sr-only" htmlFor={`${formId}-bulk`}>
          Select bulk action
        </label>
        <select id={`${formId}-bulk`} name="action" value={action} onChange={(e) => setAction(e.target.value)} form={formId}>
          <option value="">Bulk actions</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {action !== "edit" && (
          <button className="button" form={formId} type="submit">
            Apply
          </button>
        )}
      </div>
      {action === "edit" && categories && (
        <fieldset
          className="postbox"
          style={{ width: "100%", padding: 12, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", margin: 0 }}
        >
          <legend className="sr-only">Bulk edit</legend>
          <div>
            <strong>Add to categories</strong>
            <div className="categorydiv" style={{ marginTop: 6 }}>
              {categories.map((c) => (
                <label key={c.id}>
                  <input type="checkbox" name="addCategory" value={c.id} form={formId} /> {c.name}
                </label>
              ))}
            </div>
          </div>
          <div>
            <strong>Remove from categories</strong>
            <div className="categorydiv" style={{ marginTop: 6 }}>
              {categories.map((c) => (
                <label key={c.id}>
                  <input type="checkbox" name="removeCategory" value={c.id} form={formId} /> {c.name}
                </label>
              ))}
            </div>
          </div>
          <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
            <label>
              <strong>Add tags</strong>
              <input type="text" name="addTags" placeholder="Comma separated" className="large-text" form={formId} />
            </label>
            <label>
              <strong>Remove tags</strong>
              <input type="text" name="removeTags" placeholder="Comma separated" className="large-text" form={formId} />
            </label>
          </div>
          <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
            <label>
              <strong>Status</strong>{" "}
              <select name="bulkStatus" form={formId} defaultValue="">
                <option value="">— No Change —</option>
                <option value="published">Published</option>
                <option value="private">Private</option>
                <option value="pending">Pending Review</option>
                <option value="draft">Draft</option>
              </select>
            </label>
            <label>
              <strong>Comments</strong>{" "}
              <select name="bulkComments" form={formId} defaultValue="">
                <option value="">— No Change —</option>
                <option value="open">Allow</option>
                <option value="closed">Do not allow</option>
              </select>
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="button button-primary" type="submit" form={formId} name="bulkEdit" value="1">
                Update
              </button>
              <button className="button" type="button" onClick={() => setAction("")}>
                Cancel
              </button>
            </div>
          </div>
        </fieldset>
      )}
    </>
  );
}
