"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { getErrorMessage } from "@/lib/errors";
import type { CabinPage } from "@/lib/cabins";

const CabinInfo = ({ page }: { page: CabinPage }) => {
  const router = useRouter();
  const [body, setBody] = useState(page.body);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const startEditing = () => {
    setBody(page.body);
    setError("");
    setEditing(true);
  };

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const { error: saveError } = await createClient()
        .from("cabin_pages")
        .update({ body: body.trim() })
        .eq("id", page.id);
      if (saveError) throw new Error(saveError.message);
      setEditing(false);
      router.refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="section">
      <div className="section-header">
        <h1 className="booking-month">{page.title}</h1>
        {!editing && <button className="btn" onClick={startEditing}>Edit</button>}
      </div>

      {editing ? (
        <form className="section-body booking-form" onSubmit={handleSave}>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <textarea
            className="input"
            aria-label={page.title}
            rows={16}
            maxLength={20000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            autoFocus
          />
          <div className="cabin-info-actions">
            <button className="btn" type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </button>
            <button
              className="btn-link"
              type="button"
              onClick={() => setEditing(false)}
              disabled={saving}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="section-body">
          {page.body ? (
            <div className="booking-notes">{page.body}</div>
          ) : (
            <p className="muted">Nothing here yet. Click Edit to add it.</p>
          )}
          {page.updated_at && (
            <p className="item-meta cabin-info-updated">
              Updated{" "}
              {new Date(page.updated_at).toLocaleDateString("en-US", {
                timeZone: "America/New_York",
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
              {page.editor?.full_name && ` by ${page.editor.full_name}`}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default CabinInfo;
