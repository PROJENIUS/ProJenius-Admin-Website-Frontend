import { useEffect, useMemo, useState } from "react";
import { SESSION_EXPIRED_MESSAGE, isSessionExpired, useDraftAutosave } from "../../../utils/draftAutosave.js";
import {
  getLegalDocument,
  saveLegalDocument,
} from "../../../services/legalManagementService";
import { CharCount, FormattingNote, PreviewModal } from "../Common/EditorAids";
/* Shown at the top of the page: how the section text is formatted. */
const FORMAT_TIPS = [
  { keys: "B Bold or Ctrl+B", text: "makes the selected words bold (or type **words**)." },
  { keys: "Blank line", text: "starts a new paragraph." },
  { keys: "• or -", text: "at the start of each line makes a bullet list." },
  { keys: "3.1 Title", text: "a line on its own like this becomes a sub-heading." },
  { keys: "a. Label: text", text: "shows the label in bold." },
  { keys: "Preview", text: "panel shows the page as visitors will see it while you type." },
];
import { isExampleText } from "../../../utils/exampleContent";
import StatusToast from "../Common/StatusToast";

/* Same numbers as the backend (projenius-backend
   src/modules/legal/legalDocument.limits.js). Generous: these pages protect
   ProJenius and grow with every new service. */
const LIMITS = { title: 200, introduction: 20000, heading: 300, body: 30000, maxSections: 100 };
const MAX_TOTAL = 1000000;

/* Same formatting as the public legal page (website LegalDocumentView):
   a blank line starts a new paragraph; a paragraph whose lines all start
   with "• " is a bullet list; other line breaks join into one paragraph. */
/* **bold** → <strong>; an unclosed "**" is left as typed (same as the website). */
function renderInline(text, keyPrefix) {
  return String(text || "").split(/(\*\*[^*\n]+?\*\*)/g).map((piece, index) => (
    /^\*\*[^*\n]+\*\*$/.test(piece) ? <strong key={`${keyPrefix}-${index}`}>{piece.slice(2, -2)}</strong> : piece
  ));
}

const BULLET = /^(?:•|-)\s+/;
/* Same rules as the website (ProJenius-Official-Website-Frontend
   src/Components/Legal/legalText.jsx). */
const SUBHEADING = /^(\d+(?:\.\d+)+)\.?\s+(.{2,140}?[^.])$/;
const HASH_HEADING = /^#{2,4}\s+()(.{2,140})$/;
const LETTERED = /^(\(?(?:[a-z]|[ivx]{1,4})[.)])\s+([^:*]{2,80}):\s+([\s\S]+)$/;

function LegalBody({ text, fallback }) {
  const blocks = String(text || "").split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  if (!blocks.length) return <p className="pa-legal-editor__placeholder">{fallback}</p>;
  return blocks.map((block, index) => {
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    const sub = lines.length === 1 && (lines[0].match(SUBHEADING) || lines[0].match(HASH_HEADING));
    if (sub) return <h3 key={index} className="pa-legal-preview__subhead">{sub[1] && <span>{sub[1]}</span>} {renderInline(sub[2], index)}</h3>;
    if (lines.every((line) => BULLET.test(line))) return <ul key={index}>{lines.map((line, i) => <li key={i}>{renderInline(line.replace(BULLET, ""), `${index}-${i}`)}</li>)}</ul>;
    const paragraph = lines.join(" ");
    const lettered = paragraph.match(LETTERED);
    if (lettered) return <p key={index}><strong>{lettered[1]} {lettered[2]}:</strong> {renderInline(lettered[3], index)}</p>;
    return <p key={index}>{renderInline(paragraph, index)}</p>;
  });
}

/* Wrap the selected words in **…** (or insert a placeholder to type over). */
function makeBold(textarea, value, onChange) {
  if (!textarea) return;
  const start = textarea.selectionStart ?? value.length;
  const end = textarea.selectionEnd ?? value.length;
  const selected = value.slice(start, end);
  const inner = selected || "bold text";
  const next = `${value.slice(0, start)}**${inner}**${value.slice(end)}`;
  onChange(next);
  window.requestAnimationFrame(() => {
    textarea.focus();
    textarea.setSelectionRange(start + 2, start + 2 + inner.length);
  });
}

function BoldButton({ targetId, value, onChange, disabled }) {
  return (
    <button
      type="button"
      className="pa-legal-editor__bold"
      disabled={disabled}
      title="Make the selected words bold (Ctrl+B)"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => makeBold(document.getElementById(targetId), value, onChange)}
    >
      <strong>B</strong> Bold
    </button>
  );
}

const boldShortcut = (value, onChange) => (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") {
    event.preventDefault();
    makeBold(event.currentTarget, value, onChange);
  }
};

const FORMAT_HINT = "Blank line = new paragraph. Sub-heading: a line on its own like “3.1 Title”. Bullet list: start each line with “• ” or “- ”. “a. Label: text” shows the label in bold. Bold: select words and press B (or Ctrl+B), or type **words**.";

function LegalPagePreview({ form, status }) {
  return (
    <article className="pa-legal-preview">
      <p className="pa-legal-preview__kicker">PROJENIUS · LEGAL</p>
      <h1>{form.title || "Untitled document"}</h1>
      <p className="pa-legal-preview__date">{status}</p>
      <LegalBody text={form.introduction} fallback="Introduction preview" />
      {form.sections.map((section, index) => (
        <section key={`preview-${index}`}>
          <h2>{index + 1}. {section.heading || "Untitled section"}</h2>
          <LegalBody text={section.body} fallback="Section content preview" />
        </section>
      ))}
    </article>
  );
}

const DOCUMENT_LABELS = {
  terms: "Terms & Conditions",
  "privacy-policy": "Privacy Policy",
  "cookie-policy": "Cookie Policy",
  "course-terms": "Live Training Refund Policy",
};

function editableShape(item) {
  return {
    title: item.title || "",
    introduction: item.introduction || "",
    sections: (item.sections || []).map((section, order) => ({
      heading: section.heading || section.title || "",
      body: section.body || section.content || "",
      order,
    })),
  };
}

function totalLength(form) {
  return form.title.length + form.introduction.length
    + form.sections.reduce((sum, section) => sum + section.heading.length + section.body.length, 0);
}

function formatDate(value) {
  if (!value) return "Not published yet";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return `${new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date)} IST`;
}

function getStatusMessage({ isDraft, isProvisional, lastUpdated }) {
  if (isDraft) {
    return `An existing saved course-terms draft is loaded (${formatDate(lastUpdated)}). Saving here publishes it for future checkouts.`;
  }

  if (isProvisional) {
    return "Provisional starter copy. The public page marks it as provisional until an authorized editor saves it.";
  }

  return `Last saved: ${formatDate(lastUpdated)}`;
}

function getPreviewStatus({ isDraft, isProvisional, lastUpdated }) {
  if (isDraft) return "Saved draft · not public";
  if (isProvisional) return "Provisional · not saved";
  return `Last saved: ${formatDate(lastUpdated)}`;
}

export default function LegalManagement({
  activePath,
  canEdit,
  onDirtyChange,
}) {
  const documentKey = activePath.split("/").at(-1);
  const [form, setForm] = useState(null);
  const [original, setOriginal] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [isProvisional, setIsProvisional] = useState(false);
  const [isDraft, setIsDraft] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadedKey, setLoadedKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);

  const dirty = useMemo(() => (
    Boolean(form && original && JSON.stringify(form) !== JSON.stringify(original))
  ), [form, original]);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  // Unsaved edits are kept on this device, so a sign-in timeout loses nothing.
  const { savedDraft, clearDraft } = useDraftAutosave(`pa-legal-draft:${documentKey}`, form, dirty);
  const draftDiffers = Boolean(savedDraft?.value && form && !dirty && JSON.stringify(savedDraft.value) !== JSON.stringify(form));
  function restoreDraft() {
    setForm(savedDraft.value);
    setError("");
    setNotice("Your unsaved changes are restored. Review and publish them to keep them.");
  }

  useEffect(() => {
    let active = true;

    getLegalDocument(documentKey)
      .then(({ item }) => {
        if (!active) return;

        const next = editableShape(item);
        setForm(next);
        setOriginal(next);
        setLastUpdated(item.lastUpdated || null);
        setIsProvisional(Boolean(item.isProvisional));
        setIsDraft(Boolean(item.isDraft));
        setError("");
        setNotice("");
        setLoadedKey(documentKey);
      })
      .catch((requestError) => {
        if (!active) return;
        setError(requestError.message);
        setLoadedKey(documentKey);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [documentKey]);

  useEffect(() => {
    if (!dirty) return undefined;

    function warnBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [dirty]);

  function updateField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
    setNotice("");
  }

  function updateSection(index, name, value) {
    setForm((current) => ({
      ...current,
      sections: current.sections.map((section, position) => (
        position === index ? { ...section, [name]: value } : section
      )),
    }));
    setNotice("");
  }

  function moveSection(index, offset) {
    setForm((current) => {
      const target = index + offset;
      if (target < 0 || target >= current.sections.length) return current;

      const sections = current.sections.slice();
      [sections[index], sections[target]] = [sections[target], sections[index]];

      return {
        ...current,
        sections: sections.map((section, order) => ({ ...section, order })),
      };
    });
    setNotice("");
  }

  function removeSection(index) {
    const confirmed = window.confirm(
      "Remove this section from the document? It will only be removed from the saved copy after you save.",
    );
    if (!confirmed) return;

    setForm((current) => ({
      ...current,
      sections: current.sections
        .filter((_, position) => position !== index)
        .map((section, order) => ({ ...section, order })),
    }));
    setNotice("");
  }

  async function reload() {
    const discardChanges = dirty && window.confirm(
      "Discard your unsaved legal document changes and reload the saved version?",
    );
    if (dirty && !discardChanges) return;

    setLoading(true);
    setError("");
    setNotice("");

    try {
      const { item } = await getLegalDocument(documentKey);
      const next = editableShape(item);
      setForm(next);
      setOriginal(next);
      setLastUpdated(item.lastUpdated || null);
      setIsProvisional(Boolean(item.isProvisional));
      setIsDraft(Boolean(item.isDraft));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (!canEdit || saving || !form) return;

    const hasEmptyField = !form.title.trim()
      || !form.introduction.trim()
      || !form.sections.length
      || form.sections.some((section) => (
        !section.heading.trim() || !section.body.trim()
      ));

    if (hasEmptyField) {
      setError(
        "Enter a title, introduction, and a heading and body for every section before saving.",
      );
      return;
    }
    if (isExampleText(form.title) || form.sections.some((section) => isExampleText(section.heading))) {
      setError("Replace the “EXAMPLE –” text with the real wording before saving: saving publishes this page.");
      return;
    }
    if (totalLength(form) > MAX_TOTAL) {
      setError(`The whole page is ${totalLength(form).toLocaleString("en-IN")} characters; the limit is ${MAX_TOTAL.toLocaleString("en-IN")}. Shorten some sections.`);
      return;
    }
    setError("");
    setReviewOpen(true);
  }

  async function publishReviewed() {
    if (!canEdit || saving || !form) return;
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const payload = {
        ...form,
        sections: form.sections.map((section, order) => ({
          ...section,
          order,
        })),
      };
      const result = await saveLegalDocument(documentKey, payload);
      const saved = editableShape(result.item);

      setForm(saved);
      setOriginal(saved);
      setLastUpdated(result.item.lastUpdated || null);
      setIsProvisional(false);
      setIsDraft(false);
      setReviewOpen(false);
      clearDraft();
      setNotice(result.unchanged
        ? "No changes to save. The published content and date are unchanged."
        : "Saved successfully. The public legal page now shows this version.");
    } catch (requestError) {
      if (isSessionExpired(requestError)) setReviewOpen(false);
      setError(isSessionExpired(requestError) ? SESSION_EXPIRED_MESSAGE : requestError.message);
    } finally {
      setSaving(false);
    }
  }

  const documentLoading = loading || loadedKey !== documentKey;
  const currentForm = loadedKey === documentKey ? form : null;
  const currentError = loadedKey === documentKey ? error : "";
  const currentNotice = loadedKey === documentKey ? notice : "";
  const statusMessage = getStatusMessage({
    isDraft,
    isProvisional,
    lastUpdated,
  });
  const previewStatus = getPreviewStatus({
    isDraft,
    isProvisional,
    lastUpdated,
  });

  return (
    <section
      className="pa-legal-editor"
      aria-labelledby="pa-legal-editor-title"
    >
      <header className="pa-legal-editor__toolbar">
        <div>
          <h2 id="pa-legal-editor-title">
            {DOCUMENT_LABELS[documentKey] || "Legal document"}
          </h2>
          <p>Saved content is shown publicly after the server confirms a save.</p>
        </div>
        <div className="pa-legal-editor__toolbar-actions">
          <button
            type="button"
            onClick={reload}
            disabled={documentLoading || saving}
          >
            Reload saved version
          </button>
          {canEdit && (
            <button
              type="submit"
              form="pa-legal-editor-form"
              disabled={documentLoading || saving || (!dirty && !isProvisional)}
            >
              {saving ? "Saving…" : "Review & publish"}
            </button>
          )}
        </div>
      </header>

      <FormattingNote title="How to format the text" items={FORMAT_TIPS} />

      <p className={isProvisional
        ? "pa-legal-editor__provisional"
        : "pa-legal-editor__saved-date"}
      >
        {statusMessage}
      </p>
      {documentLoading && <p role="status">Loading saved legal content…</p>}
      {!documentLoading && draftDiffers && (
        <div className="pa-legal-editor__draft" role="status">
          <span>You have unsaved changes to this page from {new Date(savedDraft.at).toLocaleString("en-IN")}.</span>
          <button type="button" onClick={restoreDraft}>Restore draft</button>
          <button type="button" onClick={clearDraft}>Discard</button>
        </div>
      )}
      {currentError && (
        <p className="pa-legal-editor__error" role="alert">{currentError}</p>
      )}
      {currentNotice && (
        <p className="pa-legal-editor__success" role="status">{currentNotice}</p>
      )}
      {(currentError || currentNotice) && <StatusToast key={currentError || currentNotice} message={currentError || currentNotice} tone={currentError ? "problem" : "done"} onClose={() => { setNotice(""); setError(""); }} />}

      {currentForm && (
        <div className="pa-legal-editor__grid">
          <form
            id="pa-legal-editor-form"
            className="pa-legal-editor__form"
            onSubmit={submit}
          >
            <label>
              <span className="pa-legal-editor__label-row">Page title <CharCount value={currentForm.title} max={LIMITS.title} /></span>
              <input
                value={currentForm.title}
                maxLength={LIMITS.title}
                disabled={!canEdit || documentLoading || saving}
                onChange={(event) => updateField("title", event.target.value)}
              />
            </label>
            <label>
              <span className="pa-legal-editor__label-row">Introduction <BoldButton targetId="pa-legal-intro" value={currentForm.introduction} onChange={(next) => updateField("introduction", next)} disabled={!canEdit || documentLoading || saving} /> <CharCount value={currentForm.introduction} max={LIMITS.introduction} /></span>
              <textarea
                id="pa-legal-intro"
                onKeyDown={boldShortcut(currentForm.introduction, (next) => updateField("introduction", next))}
                value={currentForm.introduction}
                maxLength={LIMITS.introduction}
                rows={4}
                disabled={!canEdit || documentLoading || saving}
                onChange={(event) => updateField("introduction", event.target.value)}
              />
              <small>{FORMAT_HINT}</small>
            </label>

            <div className="pa-legal-editor__section-heading">
              <h3>Ordered sections <small className="pa-legal-editor__total">Whole page: <span className={`pa-aids__count${totalLength(currentForm) > MAX_TOTAL ? " is-over" : ""}`}>{totalLength(currentForm).toLocaleString("en-IN")}/{MAX_TOTAL.toLocaleString("en-IN")}</span> · {currentForm.sections.length}/{LIMITS.maxSections} sections</small></h3>
              {canEdit && (
                <button
                  type="button"
                  disabled={currentForm.sections.length >= LIMITS.maxSections || saving}
                  onClick={() => updateField("sections", [
                    ...currentForm.sections,
                    {
                      heading: "",
                      body: "",
                      order: currentForm.sections.length,
                    },
                  ])}
                >
                  Add section
                </button>
              )}
            </div>

            {currentForm.sections.map((section, index) => (
              <fieldset
                className="pa-legal-editor__section"
                key={`edit-${index}`}
                disabled={!canEdit || saving}
              >
                <legend>Section {index + 1}</legend>
                <label>
                  <span className="pa-legal-editor__label-row">Heading <CharCount value={section.heading} max={LIMITS.heading} /></span>
                  <input
                    value={section.heading}
                    maxLength={LIMITS.heading}
                    onChange={(event) => updateSection(
                      index,
                      "heading",
                      event.target.value,
                    )}
                  />
                </label>
                <label>
                  <span className="pa-legal-editor__label-row">Body <BoldButton targetId={`pa-legal-body-${index}`} value={section.body} onChange={(next) => updateSection(index, "body", next)} disabled={!canEdit || saving} /> <CharCount value={section.body} max={LIMITS.body} /></span>
                  <textarea
                    id={`pa-legal-body-${index}`}
                    onKeyDown={boldShortcut(section.body, (next) => updateSection(index, "body", next))}
                    value={section.body}
                    maxLength={LIMITS.body}
                    rows={6}
                    onChange={(event) => updateSection(
                      index,
                      "body",
                      event.target.value,
                    )}
                  />
                  <small>{FORMAT_HINT}</small>
                </label>
                {canEdit && (
                  <div className="pa-legal-editor__section-actions">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveSection(index, -1)}
                    >
                      Move up
                    </button>
                    <button
                      type="button"
                      disabled={index === currentForm.sections.length - 1}
                      onClick={() => moveSection(index, 1)}
                    >
                      Move down
                    </button>
                    <button
                      type="button"
                      className="is-danger"
                      onClick={() => removeSection(index)}
                    >
                      Remove section
                    </button>
                  </div>
                )}
              </fieldset>
            ))}
          </form>

          <aside
            className="pa-legal-editor__preview"
            aria-label="Unsaved legal document preview"
          >
            <h3>Preview</h3>
            <LegalPagePreview form={currentForm} status={previewStatus} />
          </aside>
        </div>
      )}

      {reviewOpen && currentForm && (
        <PreviewModal
          title={`Review before publishing: ${DOCUMENT_LABELS[documentKey] || "Legal document"}`}
          note="This is exactly how the public page will read. Publishing replaces the live page and its “last updated” date right away."
          onClose={() => setReviewOpen(false)}
          actions={<>
            <button type="button" onClick={() => setReviewOpen(false)} disabled={saving}>Keep editing</button>
            <button type="button" className="is-primary" onClick={publishReviewed} disabled={saving}>{saving ? "Publishing…" : "Publish this version"}</button>
          </>}
        >
          {currentError && <p className="pa-legal-editor__error" role="alert">{currentError}</p>}
          <LegalPagePreview form={currentForm} status="Will show today’s date once published" />
        </PreviewModal>
      )}

      {!canEdit && !documentLoading && currentForm && (
        <p className="pa-legal-editor__read-only">
          You can view this document but do not have permission to edit it.
        </p>
      )}
    </section>
  );
}
