"use client";

/** Header checkbox that selects every row checkbox in the same form. */
export function CheckAll({ formId }: { formId: string }) {
  return (
    <input
      type="checkbox"
      aria-label="Select all"
      onChange={(e) => {
        document
          .querySelectorAll<HTMLInputElement>(`input[type=checkbox][name=ids][form="${formId}"]`)
          .forEach((cb) => (cb.checked = e.currentTarget.checked));
      }}
    />
  );
}
