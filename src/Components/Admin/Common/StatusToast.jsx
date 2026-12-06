/* =========================================================
   STATUS TOAST — a pop-up in the corner after Save, Publish and
   other actions, so the result shows wherever the page is
   scrolled. Green for done, red for a problem. Closes itself.
========================================================= */

import { useEffect, useRef } from "react";
import "./StatusToast.css";

const PROBLEM = /fill in|can[’']t|cannot|could not|couldn[’']t|failed|error|not published|expired|invalid|must|denied|not allowed|too |unavailable|choose up to|only /i;

/* tone: "done" or "problem" when the caller knows; otherwise guessed from the words. */
export default function StatusToast({ message, onClose, tone }) {
  const problem = tone ? tone === "problem" : PROBLEM.test(message);

  // The latest close handler, so page re-renders never restart the timer.
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const timer = window.setTimeout(() => close.current?.(), problem ? 10000 : 6000);
    return () => window.clearTimeout(timer);
  }, [message, problem]);

  return (
    <div className={`pa-toast ${problem ? "pa-toast--problem" : "pa-toast--done"}`} role={problem ? "alert" : "status"}>
      <span className="pa-toast__icon" aria-hidden="true">{problem ? "!" : "✓"}</span>
      <p>{message}</p>
      <button type="button" onClick={onClose} aria-label="Close message">×</button>
    </div>
  );
}
