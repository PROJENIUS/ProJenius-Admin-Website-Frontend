/* =========================================================
   STATUS TOAST — a pop-up in the corner after Save, Publish and
   other actions, so the result shows wherever the page is
   scrolled. Green for done, red for a problem. Closes itself.
========================================================= */

import { useEffect } from "react";
import "./StatusToast.css";

const PROBLEM = /fill in|can[’']t|cannot|could not|couldn[’']t|failed|error|not published|expired|invalid|must|denied|not allowed|too |unavailable|choose up to|only /i;

export default function StatusToast({ message, onClose }) {
  const problem = PROBLEM.test(message);

  useEffect(() => {
    const timer = window.setTimeout(onClose, problem ? 10000 : 6000);
    return () => window.clearTimeout(timer);
  }, [message, problem, onClose]);

  return (
    <div className={`pa-toast ${problem ? "pa-toast--problem" : "pa-toast--done"}`} role={problem ? "alert" : "status"}>
      <span className="pa-toast__icon" aria-hidden="true">{problem ? "!" : "✓"}</span>
      <p>{message}</p>
      <button type="button" onClick={onClose} aria-label="Close message">×</button>
    </div>
  );
}
