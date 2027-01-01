"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/components/ConfirmDialog";
import { createClient } from "@/lib/supabase/client";
import { getErrorMessage } from "@/lib/errors";
import type { CabinPage, ChecklistItem } from "@/lib/cabins";

type ChecklistProps = {
  title: string;
  list: ChecklistItem["list"];
  cabinId: string;
  items: ChecklistItem[];
};

const Checklist = ({ title, list, cabinId, items }: ChecklistProps) => {
  const router = useRouter();
  const [tasks, setTasks] = useState(items);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [removing, setRemoving] = useState<ChecklistItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Take the latest list whenever the page reloads its data.
  useEffect(() => setTasks(items), [items]);

  const showError = (err: unknown) => {
    setError(`That didn't save: ${getErrorMessage(err)}`);
    router.refresh();
  };

  const handleAdd = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!text.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      const { data, error: saveError } = await createClient()
        .from("checklist_items")
        .insert({ cabin_id: cabinId, list, text: text.trim() })
        .select("id, list, text, is_done")
        .single();
      if (saveError) throw new Error(saveError.message);
      setTasks((current) => [...current, data]);
      setText(""); // stays open, so several can be added in a row
    } catch (err) {
      showError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (task: ChecklistItem) => {
    const is_done = !task.is_done;
    setError("");
    setTasks((current) => current.map((t) => (t.id === task.id ? { ...t, is_done } : t)));
    try {
      const { error: saveError } = await createClient()
        .from("checklist_items")
        .update({ is_done })
        .eq("id", task.id);
      if (saveError) throw new Error(saveError.message);
    } catch (err) {
      setTasks((current) =>
        current.map((t) => (t.id === task.id ? { ...t, is_done: task.is_done } : t))
      );
      showError(err);
    }
  };

  const handleRemove = async (task: ChecklistItem) => {
    setSaving(true);
    setError("");
    try {
      const { error: deleteError } = await createClient()
        .from("checklist_items")
        .delete()
        .eq("id", task.id);
      if (deleteError) throw new Error(deleteError.message);
      setTasks((current) => current.filter((t) => t.id !== task.id));
    } catch (err) {
      showError(err);
    } finally {
      setSaving(false);
      setRemoving(null);
    }
  };

  const doneCount = tasks.filter((t) => t.is_done).length;

  return (
    <section className="section" aria-label={title}>
      <div className="section-header">
        <h2 className="booking-month">{title}</h2>
        {tasks.length > 0 && (
          <span className="checklist-count">{doneCount} of {tasks.length} done</span>
        )}
      </div>

      {error && <div className="auth-error" role="alert">{error}</div>}

      {tasks.length === 0 && !adding && (
        <p className="section-body muted">Nothing on the list yet.</p>
      )}

      <ul className="checklist">
        {tasks.map((task) => (
          <li key={task.id}>
            <label>
              <input
                type="checkbox"
                checked={task.is_done}
                onChange={() => handleToggle(task)}
              />
              <span>{task.text}</span>
            </label>
            <button
              className="btn-link btn-link--danger"
              type="button"
              aria-label={`Remove ${task.text}`}
              onClick={() => setRemoving(task)}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>

      <div className="section-body">
        {adding ? (
          <form className="checklist-add" onSubmit={handleAdd}>
            <input
              className="input"
              aria-label={`New ${title.toLowerCase()} task`}
              placeholder="What needs to be done?"
              maxLength={200}
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoFocus
            />
            <button className="btn" type="submit" disabled={saving || !text.trim()}>Add</button>
            <button
              className="btn btn--secondary"
              type="button"
              onClick={() => {
                setAdding(false);
                setText("");
              }}
            >
              Done
            </button>
          </form>
        ) : (
          <button
            className="btn"
            type="button"
            aria-label={`Add to ${title.toLowerCase()}`}
            onClick={() => setAdding(true)}
          >
            Add
          </button>
        )}
      </div>

      {removing && (
        <ConfirmDialog
          title="Remove this task?"
          keepLabel="Keep it"
          confirmLabel="Yes, remove it"
          busyLabel="Removing..."
          danger
          busy={saving}
          onKeep={() => setRemoving(null)}
          onConfirm={() => handleRemove(removing)}
        >
          <p className="confirm-dialog-dates">{removing.text}</p>
          <p>It will be removed from the list for everyone.</p>
        </ConfirmDialog>
      )}
    </section>
  );
};

type OpeningClosingProps = { page: CabinPage; cabinId: string; items: ChecklistItem[] };

const OpeningClosing = ({ page, cabinId, items }: OpeningClosingProps) => {
  const router = useRouter();

  // Pick up other people's changes when someone comes back to the page.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [router]);

  const [opening, closing] = useMemo(
    () => [
      items.filter((item) => item.list === "opening"),
      items.filter((item) => item.list === "closing"),
    ],
    [items]
  );

  return (
    <>
      <div className="checklists">
        <Checklist title="Opening" list="opening" cabinId={cabinId} items={opening} />
        <Checklist title="Closing" list="closing" cabinId={cabinId} items={closing} />
      </div>
      {page.body && (
        <div className="section">
          <div className="section-header">Notes</div>
          <div className="section-body booking-notes">{page.body}</div>
        </div>
      )}
    </>
  );
};

export default OpeningClosing;
