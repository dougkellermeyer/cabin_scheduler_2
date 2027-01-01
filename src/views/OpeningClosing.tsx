"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { CabinPage } from "@/lib/cabins";

type Task = { id: string; text: string; done: boolean };

// UI preview: lists are kept in this browser only. Move them to a Supabase table
// once the design is settled, so checks are shared with everyone.
const Checklist = ({ title, storageKey }: { title: string; storageKey: string }) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");

  useEffect(() => {
    try {
      setTasks(JSON.parse(localStorage.getItem(storageKey) ?? "[]"));
    } catch {
      // storage unavailable or unreadable: start with an empty list
    }
  }, [storageKey]);

  const save = (next: Task[]) => {
    setTasks(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // storage unavailable: the list still works for this visit
    }
  };

  const handleAdd = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!text.trim()) return;
    save([...tasks, { id: `${Date.now()}`, text: text.trim(), done: false }]);
    setText(""); // stays open, so several can be added in a row
  };

  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <section className="section" aria-label={title}>
      <div className="section-header">
        <h2 className="booking-month">{title}</h2>
        {tasks.length > 0 && (
          <span className="checklist-count">{doneCount} of {tasks.length} done</span>
        )}
      </div>

      {tasks.length === 0 && !adding && (
        <p className="section-body muted">Nothing on the list yet.</p>
      )}

      <ul className="checklist">
        {tasks.map((task) => (
          <li key={task.id}>
            <label>
              <input
                type="checkbox"
                checked={task.done}
                onChange={() =>
                  save(tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)))
                }
              />
              <span>{task.text}</span>
            </label>
            <button
              className="btn-link btn-link--danger"
              type="button"
              aria-label={`Remove ${task.text}`}
              onClick={() => save(tasks.filter((t) => t.id !== task.id))}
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
            <button className="btn" type="submit" disabled={!text.trim()}>Add</button>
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
    </section>
  );
};

const OpeningClosing = ({ page }: { page: CabinPage }) => (
  <>
    <p className="checklist-preview">
      Preview: these lists are only saved on this device for now. Nobody else can see them yet.
    </p>
    <div className="checklists">
      <Checklist title="Opening" storageKey={`checklist:${page.id}:opening`} />
      <Checklist title="Closing" storageKey={`checklist:${page.id}:closing`} />
    </div>
    {page.body && (
      <div className="section">
        <div className="section-header">Notes</div>
        <div className="section-body booking-notes">{page.body}</div>
      </div>
    )}
  </>
);

export default OpeningClosing;
