import { useEffect, useRef } from "react";

/* Search as you type: calls onSearch(trimmed value) once typing pauses for
   `delay` ms, so "ka" already lists every match (names, emails, references…).
   The first render is skipped, so a value that came from a link is not
   searched twice. Enter / the Search button still work as before. */
export default function useLiveSearch(value, onSearch, delay = 300) {
  const callback = useRef(onSearch);
  const first = useRef(true);
  useEffect(() => { callback.current = onSearch; });
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    const timer = window.setTimeout(() => callback.current(String(value ?? "").trim()), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
}
