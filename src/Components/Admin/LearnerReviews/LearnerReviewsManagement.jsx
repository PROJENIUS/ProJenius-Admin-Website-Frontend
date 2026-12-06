import { useCallback, useEffect, useState } from "react";
import {
  createLearnerReview,
  deleteLearnerReview,
  listLearnerReviews,
  updateLearnerReview,
} from "../../../services/learnerReviewService";
import "./LearnerReviewsManagement.css";
import StatusToast from "../Common/StatusToast";

/* =============================================================================
   COURSE REVIEWS — Admin → Management → Course Reviews
   Reviews written here appear in the sliding "Reviews" section after the
   FAQ on the website's Courses page. Only reviews marked Published are
   shown there, in the order of the Order number (smallest first).
   ============================================================================= */

const LIMITS = { name: 80, role: 100, course: 120, textMin: 20, textMax: 600 };
const EMPTY = { name: "", role: "", course: "", rating: 5, text: "", reviewDate: "", published: true, order: 0 };

const toForm = (item) => ({
  name: item.name || "",
  role: item.role || "",
  course: item.course || "",
  rating: item.rating || 5,
  text: item.text || "",
  reviewDate: item.reviewDate ? String(item.reviewDate).slice(0, 10) : "",
  published: Boolean(item.published),
  order: item.order ?? 0,
});

/* Same rules as the server, shown next to each field before saving. */
function fieldErrors(form) {
  const errors = {};
  const name = form.name.trim();
  if (name.length < 2) errors.name = "Enter the learner's name (at least 2 characters).";
  if (name.length > LIMITS.name) errors.name = `At most ${LIMITS.name} characters.`;
  if (form.role.trim().length > LIMITS.role) errors.role = `At most ${LIMITS.role} characters.`;
  if (form.course.trim().length > LIMITS.course) errors.course = `At most ${LIMITS.course} characters.`;
  const text = form.text.trim();
  if (text.length < LIMITS.textMin) errors.text = `Write at least ${LIMITS.textMin} characters.`;
  if (text.length > LIMITS.textMax) errors.text = `At most ${LIMITS.textMax} characters.`;
  const order = Number(form.order);
  if (!Number.isInteger(order) || order < 0 || order > 9999) errors.order = "A whole number from 0 to 9999.";
  if (form.reviewDate && form.reviewDate > new Date().toISOString().slice(0, 10)) errors.reviewDate = "The date cannot be in the future.";
  return errors;
}

function Stars({ value }) {
  return <span className="pa-lr__stars" aria-label={`${value} out of 5`}>{"★★★★★".slice(0, value)}<span className="pa-lr__stars-off">{"★★★★★".slice(value)}</span></span>;
}

export default function LearnerReviewsManagement({ canEdit }) {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  /* Fetches the list; state changes only after the request finishes. */
  const fetchItems = useCallback(() => listLearnerReviews()
    .then((data) => { setItems(data.items || []); setStatus("ready"); })
    .catch((loadError) => { setError(loadError.message); setStatus("error"); }), []);

  const load = useCallback(() => {
    setStatus("loading");
    setError("");
    return fetchItems();
  }, [fetchItems]);

  useEffect(() => { void fetchItems(); }, [fetchItems]);

  const errors = fieldErrors(form);
  const showErrors = touched ? errors : {};
  const set = (key) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [key]: value }));
    setNotice("");
  };

  const startNew = () => { setEditingId("new"); setForm(EMPTY); setTouched(false); setError(""); setNotice(""); };
  const startEdit = (item) => { setEditingId(item.id); setForm(toForm(item)); setTouched(false); setError(""); setNotice(""); };
  const cancel = () => { setEditingId(null); setForm(EMPTY); setTouched(false); };

  async function save(event) {
    event.preventDefault();
    setTouched(true);
    if (Object.keys(errors).length) return;
    setSaving(true);
    setError("");
    const body = { ...form, name: form.name.trim(), role: form.role.trim(), course: form.course.trim(), text: form.text.trim(), rating: Number(form.rating), order: Number(form.order), reviewDate: form.reviewDate || null };
    try {
      if (editingId === "new") await createLearnerReview(body);
      else await updateLearnerReview(editingId, body);
      setNotice(editingId === "new" ? "Review added." : "Review saved.");
      cancel();
      await load();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function togglePublished(item) {
    setError("");
    try {
      await updateLearnerReview(item.id, { ...toForm(item), reviewDate: item.reviewDate ? String(item.reviewDate).slice(0, 10) : null, published: !item.published });
      setNotice(item.published ? "Review hidden from the website." : "Review published on the website.");
      await load();
    } catch (toggleError) { setError(toggleError.message); }
  }

  async function remove(item) {
    if (!window.confirm(`Delete the review by ${item.name}? This cannot be undone.`)) return;
    setError("");
    try {
      await deleteLearnerReview(item.id);
      if (editingId === item.id) cancel();
      setNotice("Review deleted.");
      await load();
    } catch (deleteError) { setError(deleteError.message); }
  }

  const published = items.filter((item) => item.published).length;

  return (
    <section className="pa-lr" aria-labelledby="pa-lr-title">
      <header className="pa-lr__toolbar">
        <div>
          <h2 id="pa-lr-title">Course Reviews</h2>
          <p>Shown as sliding cards in the Reviews section after the FAQ on the website&rsquo;s Courses page. {published} of {items.length} published.</p>
        </div>
        {canEdit && editingId === null && <button type="button" className="pa-lr__primary" onClick={startNew}>+ Add review</button>}
      </header>

      {error && <p className="pa-lr__error" role="alert">{error}</p>}
      {notice && <p className="pa-lr__notice" role="status">{notice}</p>}{(error || notice) && <StatusToast key={error || notice} message={error || notice} tone={error ? "problem" : "done"} onClose={() => { setNotice(""); setError(""); }} />}
      {!canEdit && <p className="pa-lr__muted">You can view reviews. Ask a Super Admin for edit access to change them.</p>}

      {editingId !== null && (
        <form className="pa-lr__form" onSubmit={save} noValidate>
          <h3>{editingId === "new" ? "New review" : "Edit review"}</h3>
          <div className="pa-lr__grid">
            <label>Learner name *
              <input value={form.name} onChange={set("name")} maxLength={LIMITS.name} aria-invalid={Boolean(showErrors.name)} autoComplete="off" />
              {showErrors.name && <small className="pa-lr__field-error">{showErrors.name}</small>}
            </label>
            <label>Role / college <span className="pa-lr__hint">(optional, e.g. B.E. ECE, Madurai)</span>
              <input value={form.role} onChange={set("role")} maxLength={LIMITS.role} aria-invalid={Boolean(showErrors.role)} />
              {showErrors.role && <small className="pa-lr__field-error">{showErrors.role}</small>}
            </label>
            <label>Course <span className="pa-lr__hint">(optional)</span>
              <input value={form.course} onChange={set("course")} maxLength={LIMITS.course} aria-invalid={Boolean(showErrors.course)} />
              {showErrors.course && <small className="pa-lr__field-error">{showErrors.course}</small>}
            </label>
            <label>Rating *
              <select value={form.rating} onChange={set("rating")}>
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({n})</option>)}
              </select>
            </label>
            <label>Review date <span className="pa-lr__hint">(optional)</span>
              <input type="date" value={form.reviewDate} onChange={set("reviewDate")} max={new Date().toISOString().slice(0, 10)} aria-invalid={Boolean(showErrors.reviewDate)} />
              {showErrors.reviewDate && <small className="pa-lr__field-error">{showErrors.reviewDate}</small>}
            </label>
            <label>Order <span className="pa-lr__hint">(smallest shows first)</span>
              <input type="number" min="0" max="9999" step="1" value={form.order} onChange={set("order")} aria-invalid={Boolean(showErrors.order)} />
              {showErrors.order && <small className="pa-lr__field-error">{showErrors.order}</small>}
            </label>
          </div>
          <label className="pa-lr__full">Review text *
            <textarea rows={4} value={form.text} onChange={set("text")} maxLength={LIMITS.textMax} aria-invalid={Boolean(showErrors.text)} />
            <small className={form.text.trim().length > LIMITS.textMax || (touched && form.text.trim().length < LIMITS.textMin) ? "pa-lr__field-error" : "pa-lr__hint"}>
              {showErrors.text || `${form.text.trim().length} / ${LIMITS.textMax} characters (at least ${LIMITS.textMin})`}
            </small>
          </label>
          <label className="pa-lr__check">
            <input type="checkbox" checked={form.published} onChange={set("published")} /> Published (show on the website)
          </label>
          <p className="pa-lr__muted">Only add real reviews you have the learner&rsquo;s permission to publish.</p>
          <div className="pa-lr__actions">
            <button type="submit" className="pa-lr__primary" disabled={saving}>{saving ? "Saving…" : "Save review"}</button>
            <button type="button" onClick={cancel} disabled={saving}>Cancel</button>
          </div>
        </form>
      )}

      {status === "loading" && (
        <div className="pa-lr__list" aria-hidden="true">{[0, 1].map((i) => <div key={i} className="pa-lr__skeleton" />)}</div>
      )}
      {status === "error" && (
        <div className="pa-lr__empty">
          <p>The reviews could not be loaded.</p>
          <button type="button" onClick={load}>Try again</button>
        </div>
      )}
      {status === "ready" && items.length === 0 && editingId === null && (
        <div className="pa-lr__empty">
          <p><strong>No reviews yet.</strong> Until you publish one, the Courses page shows Google reviews in this section.</p>
          {canEdit && <button type="button" className="pa-lr__primary" onClick={startNew}>Add the first review</button>}
        </div>
      )}
      {status === "ready" && items.length > 0 && (
        <ul className="pa-lr__list">
          {items.map((item) => (
            <li key={item.id} className={`pa-lr__item${item.published ? "" : " is-hidden"}`}>
              <div className="pa-lr__item-main">
                <div className="pa-lr__item-top">
                  <strong>{item.name}</strong>
                  <Stars value={item.rating} />
                  <span className={`pa-lr__badge${item.published ? " is-on" : ""}`}>{item.published ? "Published" : "Hidden"}</span>
                  <span className="pa-lr__muted">Order {item.order}</span>
                </div>
                <p className="pa-lr__meta">{[item.role, item.course, item.reviewDate && new Date(item.reviewDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })].filter(Boolean).join(" · ") || "—"}</p>
                <p className="pa-lr__text">&ldquo;{item.text}&rdquo;</p>
              </div>
              {canEdit && (
                <div className="pa-lr__item-actions">
                  <button type="button" onClick={() => startEdit(item)}>Edit</button>
                  <button type="button" onClick={() => togglePublished(item)}>{item.published ? "Hide" : "Publish"}</button>
                  <button type="button" className="is-danger" onClick={() => remove(item)}>Delete</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
