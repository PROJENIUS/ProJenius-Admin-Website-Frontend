import { useCallback, useEffect, useRef, useState } from "react";
import { getAdminCsrfToken, getAdminSession, loginAdmin } from "../../../services/adminAuth";
import "./SessionGuard.css";

/* =========================================================
   SESSION GUARD
   The server ends a sign-in after 60 minutes without activity
   (24 hours with "Remember me"), e.g. while the laptop sleeps.
   This notices it at once — any admin request answered 401, or
   a check when the tab comes back into view — and shows a
   sign-in box over the page, so nothing typed is lost.
========================================================= */

export const SESSION_ENDED_EVENT = "pj-session-ended";

/* Any admin API call (not the sign-in calls themselves) that comes back
   401 means the sign-in has ended. Installed once. */
let installed = false;
export function installSessionWatch() {
  if (installed || typeof window === "undefined" || typeof window.fetch !== "function") return;
  installed = true;
  const original = window.fetch.bind(window);
  window.fetch = async (...args) => {
    const response = await original(...args);
    if (response.status === 401) {
      const url = String(args[0]?.url || args[0] || "");
      if (/\/api\//.test(url) && !/\/api\/admin\/auth\//.test(url)) window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
    }
    return response;
  };
}

const CHECK_GAP_MS = 30_000;

export default function SessionGuard({ admin, onSignOut }) {
  const [ended, setEnded] = useState(false);
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lastCheck = useRef(Date.now());

  const check = useCallback(async () => {
    if (Date.now() - lastCheck.current < CHECK_GAP_MS) return;
    lastCheck.current = Date.now();
    try { await getAdminSession(); } catch (e) { if (e?.status === 401) setEnded(true); }
  }, []);

  useEffect(() => {
    installSessionWatch();
    const onEnded = () => setEnded(true);
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    window.addEventListener(SESSION_ENDED_EVENT, onEnded);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      window.removeEventListener(SESSION_ENDED_EVENT, onEnded);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [check]);

  async function signIn(event) {
    event.preventDefault();
    if (!password) { setError("Enter your password."); return; }
    setBusy(true); setError("");
    try {
      await getAdminCsrfToken();
      const result = await loginAdmin(admin.email, password, remember);
      if (result?.admin?.id && admin?.id && result.admin.id !== admin.id) { window.location.reload(); return; }
      setPassword(""); setEnded(false); lastCheck.current = Date.now();
      window.dispatchEvent(new Event("pj-badges-refresh"));
    } catch (e) {
      setError(e?.status === 429 ? "Too many sign-in attempts. Please wait 15 minutes and try again." : e?.status >= 500 || !e?.status ? "The server could not be reached. Please try again in a minute." : "That password didn't work. Please try again.");
    } finally { setBusy(false); }
  }

  if (!ended) return null;
  return (
    <div className="pa-session-guard" role="dialog" aria-modal="true" aria-labelledby="pa-session-guard-title">
      <form className="pa-session-guard__box" onSubmit={signIn}>
        <h2 id="pa-session-guard-title">Your sign-in has ended</h2>
        <p>For security, the admin signs you out after 60 minutes without activity. Sign in again here: this page and everything you typed stay exactly as they are. Then press Save again.</p>
        <label>Email<input type="email" value={admin?.email || ""} readOnly /></label>
        <label>Password<input type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <label className="pa-session-guard__remember"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Keep me signed in on this device (24 hours)</label>
        {error && <p className="pa-session-guard__error" role="alert">{error}</p>}
        <div className="pa-session-guard__actions">
          <button type="submit" className="is-primary" disabled={busy}>{busy ? "Signing in…" : "Sign in and continue"}</button>
          <button type="button" onClick={onSignOut} disabled={busy}>Sign out</button>
        </div>
      </form>
    </div>
  );
}
