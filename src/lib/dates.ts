// Dates are plain "YYYY-MM-DD" strings, which sort and compare correctly and
// never shift with the viewer's time zone.

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const pad = (n: number) => String(n).padStart(2, "0");

export const toDateString = (year: number, month: number, day: number) =>
  `${year}-${pad(month)}-${pad(day)}`;

const toUTC = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};

// Both ends count: July 1 to July 3 is 3 days.
export const countDays = (start: string, end: string) =>
  Math.round((toUTC(end) - toUTC(start)) / 86_400_000) + 1;

export const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

// 0 = Sunday
export const firstWeekday = (year: number, month: number) =>
  new Date(Date.UTC(year, month - 1, 1)).getUTCDay();

export const formatDate = (date: string) => {
  const [, month, day] = date.split("-").map(Number);
  return `${MONTHS[month - 1].slice(0, 3)} ${day}`;
};

export const formatRange = (start: string, end: string) =>
  start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`;

// Current Eastern time as "YYYY-MM-DDTHH:mm", matching the database rules.
export const easternNow = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
};
