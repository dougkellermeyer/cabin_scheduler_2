"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { createClient } from "@/lib/supabase/client";
import { getErrorMessage } from "@/lib/errors";
import { useToast } from "@/hooks/useToast";
import ConfirmDialog from "@/components/ConfirmDialog";
import type { Booking } from "@/lib/cabins";
import {
  MONTHS,
  countDays,
  daysInMonth,
  firstWeekday,
  easternNow,
  formatRange,
  toDateString,
} from "@/lib/dates";

const FAMILIES = ["Kellermeyer", "Aubrey"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MAX_DAYS = 14; // Display only. The limit is enforced in supabase/schema.sql.

type BookingCalendarProps = {
  cabinId: string;
  bookings: Booking[];
  now: string; // Eastern time, "YYYY-MM-DDTHH:mm"
};

const bookerName = (booking: Booking) => booking.booker?.full_name || booking.family;

const formatStay = (start: string, end: string) => {
  const days = countDays(start, end);
  return `${formatRange(start, end)} (${days} ${days === 1 ? "day" : "days"})`;
};

const BookingCalendar = ({ cabinId, bookings, now: initialNow }: BookingCalendarProps) => {
  const [now, setNow] = useState(initialNow);
  const today = now.slice(0, 10);
  const year = Number(now.slice(0, 4));
  // Past years are view only. Last year is always reachable, older ones if they have stays.
  const firstYear = Math.min(year - 1, ...bookings.map((b) => Number(b.start_date.slice(0, 4))));

  const beforeJune = now < `${year}-06-01T09:00`;

  const { user, userProfile } = useAuth();
  const router = useRouter();
  const { showToast, toastElement } = useToast();

  const [viewYear, setViewYear] = useState(year);
  const [month, setMonth] = useState(Number(now.slice(5, 7)));
  const isPastYear = viewYear < year;
  const limitApplies = !isPastYear && beforeJune;
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [notes, setNotes] = useState("");
  const [pickingEnd, setPickingEnd] = useState(false);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [confirmingEdit, setConfirmingEdit] = useState(false);
  const [canceling, setCanceling] = useState<Booking | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef<HTMLDivElement>(null);

  const stepMonth = (step: 1 | -1) => {
    const next = month + step;
    if (next < 1 || next > 12) {
      setViewYear(viewYear + step);
      setMonth(next < 1 ? 12 : 1);
    } else {
      setMonth(next);
    }
  };

  // Keep the clock live, so the limit lifts on June 1 at 9:00 without a refresh.
  useEffect(() => {
    const tick = () => setNow(easternNow());
    tick();
    const timer = setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, []);

  // Pick up other people's changes when someone comes back to the page.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [router]);

  // On phones the form is off screen, below the calendar.
  useEffect(() => {
    if (editing) formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [editing]);

  const bookingOn = (date: string) =>
    bookings.find((b) => b.start_date <= date && date <= b.end_date);

  const conflict =
    start && end
      ? bookings.find(
          (b) => b.id !== editing?.id && b.start_date <= end && start <= b.end_date
        )
      : undefined;

  const clearForm = () => {
    setStart("");
    setEnd("");
    setNotes("");
    setPickingEnd(false);
    setEditing(null);
    setConfirmingEdit(false);
    setError("");
  };

  const startEditing = (booking: Booking) => {
    setEditing(booking);
    setStart(booking.start_date);
    setEnd(booking.end_date);
    setNotes(booking.notes ?? "");
    setPickingEnd(false);
    setError("");
  };

  // First click picks the first day, a second click on a later day picks the last.
  const pickDay = (date: string) => {
    setError("");
    if (pickingEnd && date >= start) {
      setEnd(date);
      setPickingEnd(false);
    } else {
      setStart(date);
      setEnd(date);
      setPickingEnd(true);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const datesChanged =
      editing && (start !== editing.start_date || end !== editing.end_date);
    if (datesChanged) setConfirmingEdit(true);
    else saveBooking();
  };

  const saveBooking = async () => {
    setSaving(true);
    setError("");

    try {
      const table = createClient().from("bookings");
      const values = { start_date: start, end_date: end, notes: notes.trim() || null };
      const { error: saveError } = editing
        ? await table.update(values).eq("id", editing.id)
        : await table.insert({ ...values, cabin_id: cabinId });

      if (saveError) {
        setError(
          saveError.code === "23P01" // overlap constraint
            ? "Someone else just booked some of those days. Pick different dates."
            : saveError.message
        );
      } else {
        showToast(editing ? "Booking updated" : "Booked!");
        clearForm();
      }
      router.refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
      setConfirmingEdit(false);
    }
  };

  const handleCancelBooking = async (booking: Booking) => {
    setSaving(true);
    try {
      const { error: deleteError } = await createClient()
        .from("bookings")
        .delete()
        .eq("id", booking.id);
      if (deleteError) throw new Error(deleteError.message);
      showToast("Booking canceled");
      if (editing?.id === booking.id) clearForm();
    } catch (err) {
      showToast(getErrorMessage(err), "error");
    } finally {
      setSaving(false);
      setCanceling(null);
      router.refresh();
    }
  };

  const monthStart = toDateString(viewYear, month, 1);
  const monthEnd = toDateString(viewYear, month, daysInMonth(viewYear, month));

  // Days of a stay that fall in one month.
  const daysWithin = (from: string, to: string, y: number, m: number) => {
    const first = toDateString(y, m, 1);
    const last = toDateString(y, m, daysInMonth(y, m));
    if (from > last || to < first) return 0;
    return countDays(from > first ? from : first, to < last ? to : last);
  };

  const daysBooked = (family: string, y: number, m: number, ignoreId?: string) =>
    bookings
      .filter((b) => b.family === family && b.id !== ignoreId)
      .reduce((total, b) => total + daysWithin(b.start_date, b.end_date, y, m), 0);

  const myFamily = userProfile?.family;
  const daysLeft = (m: number) =>
    myFamily && beforeJune ? MAX_DAYS - daysBooked(myFamily, year, m, editing?.id) : Infinity;

  // This family has no days left in the month on screen.
  const monthIsFull = !isPastYear && daysLeft(month) <= 0;

  // The first month where the picked dates go over the family's limit.
  const overLimitMonth =
    start && end
      ? MONTHS.findIndex((_, m) => {
          const picked = daysWithin(start, end, year, m + 1);
          return picked > 0 && picked > daysLeft(m + 1);
        }) + 1
      : 0;
  const overLimitLeft = overLimitMonth ? Math.max(0, daysLeft(overLimitMonth)) : 0;

  // Nothing can be booked in a month that's over.
  const monthIsOver = monthEnd < today;
  const showForm = Boolean(editing || start) || (!monthIsOver && !monthIsFull);

  const listed = bookings.filter((b) =>
    isPastYear ? b.start_date.startsWith(`${viewYear}-`) : b.end_date >= today
  );

  return (
    <div className="booking-layout">
      <div className="section calendar-section">
        <div className="section-header">
          <div className="month-nav">
            <button
              type="button"
              aria-label="Previous month"
              disabled={viewYear === firstYear && month === 1}
              onClick={() => stepMonth(-1)}
            >
              &lsaquo;
            </button>
            <button
              type="button"
              aria-label="Next month"
              disabled={viewYear === year && month === 12}
              onClick={() => stepMonth(1)}
            >
              &rsaquo;
            </button>
            <h1 className="booking-month">{MONTHS[month - 1]} {viewYear}</h1>
          </div>
          <div className="family-totals">
            {FAMILIES.map((family) => {
              const booked = daysBooked(family, viewYear, month);
              const full = limitApplies && booked >= MAX_DAYS;
              return (
                <div
                  key={family}
                  className={`family-total family-${family.toLowerCase()}${full ? " family-total--full" : ""}`}
                >
                  <span>
                    <strong>{family}</strong> {booked}
                    {limitApplies ? ` of ${MAX_DAYS}` : ""} days{full ? ", full" : ""}
                  </span>
                  {limitApplies && (
                    <span className="family-meter">
                      <span style={{ width: `${Math.min(100, (booked / MAX_DAYS) * 100)}%` }} />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="month-picker" role="group" aria-label="Month">
          {MONTHS.map((name, i) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              aria-pressed={month === i + 1}
              onClick={() => setMonth(i + 1)}
            >
              {name.slice(0, 3)}
            </button>
          ))}
        </div>

        <div className="calendar">
          {WEEKDAYS.map((day) => (
            <div key={day} className="calendar-weekday">{day}</div>
          ))}
          {Array.from({ length: firstWeekday(viewYear, month) }, (_, i) => (
            <div key={`before-${i}`} className="calendar-blank" />
          ))}
          {Array.from({ length: daysInMonth(viewYear, month) }, (_, i) => {
            const date = toDateString(viewYear, month, i + 1);
            const booking = bookingOn(date);
            const taken = booking && booking.id !== editing?.id;
            const mine = taken && booking.user_id === user?.id && booking.end_date >= today;
            const selected = start && start <= date && date <= end;
            const className = [
              "calendar-day",
              taken && `family-${booking.family.toLowerCase()}`,
              mine && "calendar-day--mine",
              taken && booking.user_id !== user?.id && "calendar-day--other",
              selected && "calendar-day--selected",
              date === today && "calendar-day--today",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <button
                key={date}
                type="button"
                className={className}
                disabled={!mine && (Boolean(taken) || date < today || monthIsFull)}
                aria-pressed={Boolean(selected)}
                title={taken ? booking.notes ?? undefined : undefined}
                aria-label={`${MONTHS[month - 1]} ${i + 1}${mine ? ", edit your booking" : taken ? `, booked by ${bookerName(booking)}` : ""}`}
                onClick={() => (mine ? startEditing(booking) : pickDay(date))}
              >
                <span className="calendar-day-number">{i + 1}</span>
                {taken && (
                  <span className="calendar-day-name">{bookerName(booking).split(" ")[0]}</span>
                )}
                {taken && booking.notes && (
                  <span className="calendar-note">{booking.notes}</span>
                )}
              </button>
            );
          })}
          {Array.from(
            { length: (7 - ((firstWeekday(viewYear, month) + daysInMonth(viewYear, month)) % 7)) % 7 },
            (_, i) => (
              <div key={`after-${i}`} className="calendar-blank" />
            )
          )}
        </div>
      </div>

      <div>
        {!showForm && !monthIsOver && (
          <div className="section">
            <div className="section-header">No days left in {MONTHS[month - 1]}</div>
            <div className="section-body month-full">
              <p>
                The {myFamily} family has booked all {MAX_DAYS} of its days in {MONTHS[month - 1]}.
              </p>
              <p>
                You can book more starting <strong>June 1 at 9:00 am</strong>, or pick another month
                now.
              </p>
            </div>
          </div>
        )}
        {showForm && (
          <div className="section" ref={formRef}>
            <div className="section-header">{editing ? "Edit your booking" : "Book a stay"}</div>
            <form className="section-body booking-form" onSubmit={handleSubmit}>
              <p className="item-meta">
                {editing
                  ? "Change the dates or notes below, then save. You can also tap a new first and last day on the calendar."
                  : "Tap your first and last day on the calendar, or type the dates. Both days are yours, all day. To change a booking, tap it on the calendar."}
              </p>
              {error && <div className="auth-error" role="alert">{error}</div>}
              <label>
                First day
                <input
                  className="input"
                  type="date"
                  value={start}
                  min={editing && editing.start_date < today ? editing.start_date : today}
                  max={`${year}-12-31`}
                  onChange={(e) => {
                    setStart(e.target.value);
                    if (!end || end < e.target.value) setEnd(e.target.value);
                    setPickingEnd(false);
                  }}
                  required
                />
              </label>
              <label>
                Last day
                <input
                  className="input"
                  type="date"
                  value={end}
                  min={start || today}
                  max={`${year}-12-31`}
                  onChange={(e) => {
                    setEnd(e.target.value);
                    setPickingEnd(false);
                  }}
                  required
                />
              </label>
              <label>
                Notes (optional, everyone can see these)
                <textarea
                  className="input"
                  rows={2}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
              {conflict && (
                <div className="auth-error" role="alert">
                  {bookerName(conflict)} has {formatRange(conflict.start_date, conflict.end_date)}.
                </div>
              )}
              {!conflict && overLimitMonth > 0 && (
                <div className="auth-error" role="alert">
                  {overLimitLeft === 0
                    ? `Your family has no days left in ${MONTHS[overLimitMonth - 1]}.`
                    : `Your family only has ${overLimitLeft} ${overLimitLeft === 1 ? "day" : "days"} left in ${MONTHS[overLimitMonth - 1]}.`}{" "}
                  You can book more starting June 1 at 9:00 am.
                </div>
              )}
              <button className="btn" type="submit" disabled={saving || Boolean(conflict) || overLimitMonth > 0}>
                {saving
                  ? "Saving..."
                  : editing
                    ? "Save changes"
                    : start && end && end >= start
                      ? `Book ${countDays(start, end)} ${start === end ? "day" : "days"}`
                      : "Book"}
              </button>
              {editing ? (
                <>
                  <button
                    className="btn btn--secondary"
                    type="button"
                    onClick={clearForm}
                    disabled={saving}
                  >
                    Stop editing
                  </button>
                  <div className="booking-form-cancel">
                    <button
                      className="btn-link btn-link--danger"
                      type="button"
                      onClick={() => setCanceling(editing)}
                      disabled={saving}
                    >
                      Cancel this booking
                    </button>
                  </div>
                </>
              ) : (
                start && (
                  <button
                    className="btn btn--secondary"
                    type="button"
                    onClick={clearForm}
                    disabled={saving}
                  >
                    Clear and start over
                  </button>
                )
              )}
            </form>
          </div>
        )}

        <div className="section">
          <div className="section-header">{isPastYear ? `Stays in ${viewYear}` : "Upcoming stays"}</div>
          {listed.length === 0 && (
            <div className="section-body muted">
              {isPastYear ? `No stays recorded for ${viewYear}.` : "Nothing booked yet."}
            </div>
          )}
          {listed.map((b) => (
            <div key={b.id} className="list-item">
              <span className={`family-dot family-${b.family.toLowerCase()}`} />
              <div className="item-content">
                <div>{formatRange(b.start_date, b.end_date)}</div>
                <div className="item-meta">{bookerName(b)}</div>
                {b.notes && <div className="item-meta booking-notes">{b.notes}</div>}
              </div>
              {b.user_id === user?.id && !isPastYear && (
                <>
                  <button
                    className="btn-link"
                    onClick={() => {
                      setViewYear(year);
                      setMonth(Number(b.start_date.slice(5, 7)));
                      startEditing(b);
                    }}
                  >
                    Edit
                  </button>
                  <button className="btn-link btn-link--danger" onClick={() => setCanceling(b)}>
                    Cancel
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
      {confirmingEdit && editing && (
        <ConfirmDialog
          title="Change your dates?"
          keepLabel="Keep my original booking"
          confirmLabel="Yes, change my dates"
          busyLabel="Saving..."
          busy={saving}
          onKeep={clearForm}
          onConfirm={saveBooking}
          onDismiss={() => setConfirmingEdit(false)}
        >
          <dl className="confirm-dialog-change">
            <dt>Original</dt>
            <dd>{formatStay(editing.start_date, editing.end_date)}</dd>
            <dt>New</dt>
            <dd className="confirm-dialog-new">{formatStay(start, end)}</dd>
          </dl>
        </ConfirmDialog>
      )}
      {canceling && (
        <ConfirmDialog
          title="Are you sure you want to cancel?"
          keepLabel="Keep my booking"
          confirmLabel="Yes, cancel it"
          busyLabel="Canceling..."
          danger
          busy={saving}
          onKeep={() => setCanceling(null)}
          onConfirm={() => handleCancelBooking(canceling)}
        >
          <p className="confirm-dialog-dates">
            {formatStay(canceling.start_date, canceling.end_date)}
          </p>
          <p>These days will open up for anyone to book.</p>
        </ConfirmDialog>
      )}
      {toastElement}
    </div>
  );
};

export default BookingCalendar;
