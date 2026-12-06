/* =========================================================
   ARTICLE CONTENT EDITOR
   A plain textarea with a small toolbar. Formatting is stored
   as simple marks the website understands (see utils/articleBody.js):
     **bold**   ==highlight==   ## heading   - bullet
   Select text and press a button, or Ctrl+B (bold) / Ctrl+E (highlight).
========================================================= */

import { useRef } from "react";
import { inlineRuns } from "../../../utils/articleBody.js";
import "./ArticleBodyEditor.css";

/* Wraps the selection in marks; with no selection, inserts the marks and a hint. */
function wrapSelection(value, start, end, mark, hint) {
  const selected = value.slice(start, end);
  // Already wrapped: remove the marks (the button works as a toggle).
  if (value.slice(start - mark.length, start) === mark && value.slice(end, end + mark.length) === mark) {
    return { value: value.slice(0, start - mark.length) + selected + value.slice(end + mark.length), start: start - mark.length, end: end - mark.length };
  }
  const inner = selected || hint;
  // Keep spaces the selection picked up outside the marks ("**word** " not "**word **").
  const lead = inner.match(/^\s*/)[0];
  const trail = inner.slice(lead.length).match(/\s*$/)[0];
  const core = inner.slice(lead.length, inner.length - trail.length);
  const next = value.slice(0, start) + lead + mark + core + mark + trail + value.slice(end);
  const from = start + lead.length + mark.length;
  return { value: next, start: from, end: from + core.length };
}

/* Adds (or removes) a prefix at the start of every selected line. */
function prefixLines(value, start, end, prefix) {
  const lineStart = value.lastIndexOf("\n", start - 1) + 1;
  const lineEnd = value.indexOf("\n", end) === -1 ? value.length : value.indexOf("\n", end);
  const lines = value.slice(lineStart, lineEnd).split("\n");
  const allHave = lines.filter((line) => line.trim()).every((line) => line.startsWith(prefix));
  // Empty lines stay empty: they separate paragraphs.
  const changed = lines
    .map((line) => {
      if (allHave) return line.slice(prefix.length);
      return line.trim() ? prefix + line.replace(/^(##+\s+|[-*•]\s+)/, "") : line;
    })
    .join("\n");
  const next = value.slice(0, lineStart) + changed + value.slice(lineEnd);
  return { value: next, start: lineStart, end: lineStart + changed.length };
}

const TOOLS = [
  { id: "bold", label: "B", title: "Bold (Ctrl+B): select the key words first", run: (v, s, e) => wrapSelection(v, s, e, "**", "bold text") },
  { id: "mark", label: "Highlight", title: "Highlight (Ctrl+E): yellow marker on the selected words", run: (v, s, e) => wrapSelection(v, s, e, "==", "highlighted text") },
  { id: "h2", label: "Heading", title: "Section heading for the selected line", run: (v, s, e) => prefixLines(v, s, e, "## ") },
  { id: "list", label: "• List", title: "Bullet list for the selected lines", run: (v, s, e) => prefixLines(v, s, e, "- ") },
];

/* tools: which buttons to show (ids from TOOLS); other pages may allow only bold and highlight. */
export default function ArticleBodyEditor({ value, onChange, maxLength = 50000, tools = ["bold", "mark", "h2", "list"], rows = 12, label = "Article content", invalid = false, placeholder }) {
  const area = useRef(null);
  const shown = TOOLS.filter((tool) => tools.includes(tool.id));

  function apply(tool) {
    const el = area.current;
    if (!el) return;
    const result = tool.run(el.value, el.selectionStart, el.selectionEnd);
    if (result.value.length > maxLength) return;
    onChange(result.value);
    // Keep the edited words selected so the next button applies to them too.
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(result.start, result.end); });
  }

  function onKeyDown(event) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    const tool = key === "b" ? TOOLS[0] : key === "e" ? TOOLS[1] : null;
    if (tool && !tools.includes(tool.id)) return;
    if (!tool) return;
    event.preventDefault();
    apply(tool);
  }

  return (
    <div className="pa-body-editor">
      <div className="pa-body-editor__toolbar" role="toolbar" aria-label="Formatting">
        {shown.map((tool) => (
          <button key={tool.id} type="button" className={`pa-body-editor__tool pa-body-editor__tool--${tool.id}`} title={tool.title} aria-label={tool.title} onMouseDown={(event) => event.preventDefault()} onClick={() => apply(tool)}>
            {tool.label}
          </button>
        ))}
      </div>
      <textarea ref={area} maxLength={maxLength} rows={rows} value={value} placeholder={placeholder} aria-invalid={invalid || undefined} onChange={(event) => onChange(event.target.value)} onKeyDown={onKeyDown} aria-label={label} />
    </div>
  );
}

/* Text with **bold** and ==highlight== marks, as the website shows it. */
export function InlinePreview({ text }) {
  return inlineRuns(text).map((run, i) => (run.bold ? <strong key={i}>{run.text}</strong> : run.mark ? <mark key={i}>{run.text}</mark> : <span key={i}>{run.text}</span>));
}
