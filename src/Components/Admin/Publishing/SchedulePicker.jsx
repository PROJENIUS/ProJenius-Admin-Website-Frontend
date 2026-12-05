/* =========================================================
   SCHEDULE PICKER — date + 12-hour time (AM / PM), India time.
   Opens under an article row so the row itself stays one line.
========================================================= */

import { useState } from "react";

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));

const todayISO = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/* "2026-12-06", "9", "30", "PM" → "2026-12-06T21:30" */
function toLocalValue(date, hour, minute, half) {
  if (!date) return "";
  const h24 = (Number(hour) % 12) + (half === "PM" ? 12 : 0);
  return `${date}T${String(h24).padStart(2, "0")}:${minute}`;
}

function describe(date, hour, minute, half) {
  if (!date) return "Pick a date to see when it goes live.";
  const [y, m, d] = date.split("-").map(Number);
  const day = new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  return `Goes live on ${day} at ${hour}:${minute} ${half} (India time).`;
}

export default function SchedulePicker({ busy, onSave, onCancel }) {
  const [date, setDate] = useState("");
  const [hour, setHour] = useState("10");
  const [minute, setMinute] = useState("00");
  const [half, setHalf] = useState("AM");

  return (
    <div className="pa-schedule" role="group" aria-label="Schedule publication">
      <label>Date<input type="date" min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <span className="pa-schedule__field" role="group" aria-labelledby="pa-schedule-time">
        <span id="pa-schedule-time" className="pa-schedule__label">Time</span>
        <span className="pa-schedule__time">
          <select aria-label="Hour" value={hour} onChange={(e) => setHour(e.target.value)}>{HOURS.map((h) => <option key={h}>{h}</option>)}</select>
          <span aria-hidden="true">:</span>
          <select aria-label="Minute" value={minute} onChange={(e) => setMinute(e.target.value)}>{MINUTES.map((m) => <option key={m}>{m}</option>)}</select>
          <span className="pa-schedule__half" role="radiogroup" aria-label="AM or PM">
            {["AM", "PM"].map((value) => (
              <button key={value} type="button" role="radio" aria-checked={half === value} className={half === value ? "is-on" : ""} onClick={() => setHalf(value)}>{value}</button>
            ))}
          </span>
        </span>
      </span>
      <p className="pa-schedule__note">{describe(date, hour, minute, half)}</p>
      <span className="pa-schedule__actions">
        <button type="button" disabled={busy || !date} onClick={() => onSave(toLocalValue(date, hour, minute, half))}>Save schedule</button>
        <button type="button" className="pa-schedule__cancel" onClick={onCancel}>Cancel</button>
      </span>
    </div>
  );
}
