/* =============================================================================
   ADMIN DEEP LINKS
   Links in notification emails open a page directly, e.g.
     /enquiries?search=PJ-INC-20261128-1A2B3C4D
   The address the admin panel was opened with is read once, when the app
   loads. After the workspace first appears it is marked as used, so moving
   between pages later never re-applies an old search.
   ============================================================================= */

const opened = typeof window === "undefined"
  ? { path: "", search: "" }
  : {
    path: window.location.pathname.replace(/\/+$/, "") || "/",
    search: (new URLSearchParams(window.location.search).get("search") || "").trim().slice(0, 100),
  };
let used = false;

/* The page path the panel was opened with (until the link is used). */
export function deepLinkPath() {
  return used ? "" : opened.path;
}

/* The search term from the link, for the page it was meant for. */
export function deepLinkSearch(path) {
  return !used && opened.path === path ? opened.search : "";
}

export function markDeepLinkUsed() {
  used = true;
}

/* Career application references go to the Career applications tab. */
export const isCareerReference = (value) => /^PJ-JOB-/i.test(String(value || ""));
