import { useEffect, useRef, useState } from "react";
import "./EditorAids.css";

/* =============================================================================
   EDITOR AIDS — shared by the News & Insights, Course and Legal editors
   - ExampleBanner: shown while the form holds "Fill with example" content.
   - PreviewModal: a large framed preview ("exactly as it will look"), with a
     Desktop / Phone switch, Escape to close and focus kept inside.
   - CharCount: "42/70" next to a field label, amber near the limit, red over.
   ============================================================================= */

/* "How to format text" note at the top of pages whose editor has formatting
   buttons. items: [{ keys: "B or Ctrl+B", text: "makes the selected words bold." }] */
export function FormattingNote({ title = "How to format text", items }) {
  return (
    <aside className="pa-aids__format-note" role="note" aria-label={title}>
      <strong className="pa-aids__format-note-title">{title}</strong>
      <ul>
        {items.map((item) => (
          <li key={item.keys || item.text}>
            {item.keys && <span className="pa-aids__format-note-keys">{item.keys}</span>} {item.text}
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function ExampleBanner({ onClear }) {
  return (
    <div className="pa-aids__example" role="note">
      <strong>EXAMPLE CONTENT</strong>
      <span>
        This is sample text so you can see how a finished entry looks. You can save it as a draft to practise,
        but it can’t be published. Replace every part with your real content first.
      </span>
      {onClear && <button type="button" onClick={onClear}>Clear example</button>}
    </div>
  );
}

export function CharCount({ value, max }) {
  const length = String(value ?? "").trim().length;
  const state = length > max ? " is-over" : length > max * 0.9 ? " is-near" : "";
  return <span className={`pa-aids__count${state}`} aria-label={`${length} of ${max} characters`}>{length}/{max}</span>;
}

const DEVICES = { desktop: { label: "Desktop", width: 1200 }, phone: { label: "Phone", width: 390 } };

export function PreviewModal({ title, note, onClose, children, actions, devices = true }) {
  const dialogRef = useRef(null);
  const [device, setDevice] = useState("desktop");

  useEffect(() => {
    const previous = document.activeElement;
    dialogRef.current?.focus();
    const onKey = (event) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll("button, [href], input, select, textarea, iframe, [tabindex]:not([tabindex='-1'])")].filter((el) => !el.disabled);
      if (!focusable.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; previous?.focus?.(); };
  }, [onClose]);

  return (
    <div className="pa-aids__backdrop" role="presentation" onClick={onClose}>
      <section ref={dialogRef} className="pa-aids__modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onClick={(event) => event.stopPropagation()}>
        <header className="pa-aids__modal-head">
          <div>
            <p className="pa-aids__modal-kicker">FULL PREVIEW · NOT YET PUBLIC</p>
            <h2>{title}</h2>
            {note && <p className="pa-aids__modal-note">{note}</p>}
          </div>
          <div className="pa-aids__modal-tools">
            {devices && (
              <div className="pa-aids__devices" role="group" aria-label="Preview size">
                {Object.entries(DEVICES).map(([key, { label }]) => (
                  <button key={key} type="button" aria-pressed={device === key} onClick={() => setDevice(key)}>{label}</button>
                ))}
              </div>
            )}
            <button type="button" className="pa-aids__close" onClick={onClose}>Close</button>
          </div>
        </header>
        <div className="pa-aids__stage">
          <div className={`pa-aids__frame pa-aids__frame--${devices ? device : "desktop"}`} style={{ maxWidth: devices ? DEVICES[device].width : undefined }}>
            {children}
          </div>
        </div>
        {actions && <footer className="pa-aids__modal-actions">{actions}</footer>}
      </section>
    </div>
  );
}
