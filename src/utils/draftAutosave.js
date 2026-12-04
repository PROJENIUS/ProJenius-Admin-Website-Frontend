import { useCallback, useEffect, useState } from "react";

/* =============================================================================
   DRAFT AUTOSAVE — unsaved editor work survives a session timeout, a closed
   tab or a crash. Kept on this device only (localStorage), never sent
   anywhere, and removed as soon as the work is saved or discarded.
   ============================================================================= */

const read = (key) => {
  try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; }
};

export function useDraftAutosave(key, value, dirty) {
  const [stored, setStored] = useState(() => ({ key, draft: read(key) }));
  // Another document opened: look up its own draft.
  const savedDraft = stored.key === key ? stored.draft : read(key);
  if (stored.key !== key) setStored({ key, draft: savedDraft });

  useEffect(() => {
    if (!dirty || !key) return undefined;
    const timer = setTimeout(() => {
      try { localStorage.setItem(key, JSON.stringify({ value, at: new Date().toISOString() })); } catch { /* storage full or blocked */ }
    }, 600);
    return () => clearTimeout(timer);
  }, [key, value, dirty]);

  const clearDraft = useCallback(() => {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
    setStored({ key, draft: null });
  }, [key]);

  return { savedDraft, clearDraft };
}

/* The message shown when a save fails because the sign-in has expired. */
export const SESSION_EXPIRED_MESSAGE =
  "Your sign-in has expired after a period without activity. Your changes are kept on this device: sign in again, open this page and click “Restore draft”.";

export const isSessionExpired = (error) => error?.status === 401;
