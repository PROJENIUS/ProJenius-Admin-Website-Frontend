/* =========================================================
   HOME PAGE HIGHLIGHTS — ORDER (what visitors see, and in which order)

   Shows the home page "Highlights & Updates" row exactly as the website
   shows it: card 1 opens first, four cards are on screen at a time.
   Publishers can drag cards (or use the arrows) and save the order; the
   website follows it. A newly published article always opens the row.
   Keep in step with the website's homeUpdates.js (arrangeHomeCards,
   EXPLORE_FALLBACK) and the backend's publishing/homeHighlights.js.
========================================================= */

import { useEffect, useMemo, useRef, useState } from "react";
import { adminApiUrl, normalizeAdminApiBase } from "../../../utils/apiUrl.js";
import { saveHomeHighlightsOrder } from "../../../services/publishingService";
import milestonesImg from "../../../assets/homeHighlights/HighlightsAndUpdates_1.webp";
import coursesImg from "../../../assets/homeHighlights/HighlightsAndUpdates_2.webp";
import workshopsImg from "../../../assets/homeHighlights/HighlightsAndUpdates_3.webp";
import startupImg from "../../../assets/homeHighlights/HighlightsAndUpdates_4.webp";

const API = normalizeAdminApiBase(import.meta.env.VITE_ADMIN_API_URL?.trim(), import.meta.env.DEV);
const LIMIT = 10;
const ON_SCREEN = 4;

const BUILT_IN = [
  { key: "builtin:explore-news", title: "Company Milestones & Innovation Updates", category: "Milestones", image: milestonesImg },
  { key: "builtin:explore-courses", title: "Industry Technology Courses", category: "Learning", image: coursesImg },
  { key: "builtin:explore-workshops", title: "Institutional Workshops", category: "Workshops", image: workshopsImg },
  { key: "builtin:explore-startup", title: "Startup & Venture Support", category: "Innovation", image: startupImg },
];

function coverUrl(item) {
  const value = String(item.thumbnailUrl || item.thumbnailFilename || "");
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return adminApiUrl(value.startsWith("/") ? value : `/api/news/assets/${encodeURIComponent(value)}`, API);
}

const formatDate = (value) => (value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");
const usable = (item) => item?.title && ["news", "blog"].includes(item.contentType);

/* The row from the server: { cards, order, custom }. Falls back to
   "newest articles, then built-in cards" if the backend has no order yet. */
async function loadRow(signal) {
  const ordered = await fetch(adminApiUrl("/api/home-highlights", API), { signal, cache: "no-store", headers: { Accept: "application/json" } });
  let articles; let layout = null; let custom = false;
  if (ordered.ok) {
    const body = await ordered.json();
    articles = (body.items || []).filter(usable);
    layout = Array.isArray(body.layout) ? body.layout : null;
    custom = Boolean(body.custom);
  } else {
    const response = await fetch(`${adminApiUrl("/api/news", API)}?page=1&limit=${LIMIT}`, { signal, cache: "no-store", headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("unavailable");
    articles = ((await response.json()).items || []).filter(usable).slice(0, LIMIT);
  }
  const cards = [
    ...articles.map((item) => ({ key: item.key || `article:${item._id}`, kind: "article", title: item.title, category: item.category || (item.contentType === "blog" ? "Insight" : "News"), image: coverUrl(item), date: formatDate(item.publishedAt) })),
    ...BUILT_IN.map((card) => ({ ...card, kind: "built-in", date: "" })),
  ];
  const byKey = new Map(cards.map((card) => [card.key, card]));
  const order = layout ? layout.filter((key) => byKey.has(key)) : cards.map((card) => card.key);
  for (const card of cards) if (!order.includes(card.key)) order.push(card.key);
  return { byKey, order, custom };
}

const move = (list, from, to) => {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

/* version: changes after a publish, unpublish or delete, so the row reloads.
   onPositions(map): article id → place in the row (1-based), for the article list.
   onMessage(text): shows the result in the page's pop-up. */
export default function HomeHighlightsQueue({ version, canReorder = false, onPositions, onMessage }) {
  const [state, setState] = useState({ status: "loading", byKey: new Map(), saved: [], custom: false });
  const [order, setOrder] = useState([]);
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);
  const dragFrom = useRef(null);
  const [dragOver, setDragOver] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    loadRow(controller.signal)
      .then(({ byKey, order: current, custom }) => { setState({ status: "ready", byKey, saved: current, custom }); setOrder(current); })
      .catch((error) => { if (error.name !== "AbortError") { const byKey = new Map(BUILT_IN.map((card) => [card.key, { ...card, kind: "built-in", date: "" }])); setState({ status: "error", byKey, saved: [...byKey.keys()], custom: false }); setOrder([...byKey.keys()]); } });
    return () => controller.abort();
  }, [version, reload]);

  const shown = state.status === "ready" ? order : state.saved;
  useEffect(() => {
    if (!onPositions || state.status !== "ready") return;
    const map = {};
    state.saved.forEach((key, index) => { if (key.startsWith("article:")) map[key.slice(8)] = index + 1; });
    onPositions(map);
  }, [state.saved, state.status, onPositions]);

  const dirty = useMemo(() => order.join("|") !== state.saved.join("|"), [order, state.saved]);
  const editable = canReorder && state.status === "ready";

  async function save(next) {
    setSaving(true);
    try {
      const result = await saveHomeHighlightsOrder(next);
      onMessage?.(result.message || "Home page order saved.");
      setReload((value) => value + 1);
    } catch (error) {
      onMessage?.(error.status === 404 ? "Could not save the order: the server is still updating. Try again in a few minutes." : `Could not save the order: ${error.message}`);
    } finally { setSaving(false); }
  }

  function reset() {
    if (!window.confirm("Go back to the automatic order: newest articles first, then the 4 built-in cards?")) return;
    save([]);
  }

  return (
    <section className="pa-hq" aria-labelledby="pa-hq-title">
      <header className="pa-hq__head">
        <div>
          <p className="pa-hq__eyebrow">HOME PAGE · HIGHLIGHTS &amp; UPDATES</p>
          <h3 id="pa-hq-title">
            What visitors see, in order <span>{shown.length} cards</span>
            <em className={state.custom ? "is-custom" : ""}>{state.custom ? "Your order" : "Automatic: newest first"}</em>
          </h3>
          <p className="pa-hq__note">
            <strong>1</strong> opens first. Four cards are on screen at a time and the row moves one card every 5 seconds.
            {canReorder ? " Drag a card, or use the arrows, then press Save order." : ""} A newly published article always goes to number 1.
          </p>
        </div>
      </header>
      {state.status === "loading" && <p className="pa-hq__status">Loading the home page row…</p>}
      {state.status === "error" && <p className="pa-hq__status pa-hq__status--error">Could not load the published articles. The built-in cards are shown below.</p>}
      <ol className="pa-hq__list">
        {shown.map((key, index) => {
          const card = state.byKey.get(key);
          if (!card) return null;
          return (
            <li
              key={key}
              className={`pa-hq__card pa-hq__card--${card.kind}${index < ON_SCREEN ? " is-first" : ""}${dragOver === index ? " is-drop" : ""}${editable ? " is-draggable" : ""}`}
              draggable={editable}
              onDragStart={(event) => { dragFrom.current = index; event.dataTransfer.effectAllowed = "move"; }}
              onDragOver={(event) => { if (dragFrom.current === null) return; event.preventDefault(); setDragOver(index); }}
              onDragLeave={() => setDragOver((current) => (current === index ? null : current))}
              onDrop={(event) => { event.preventDefault(); const from = dragFrom.current; dragFrom.current = null; setDragOver(null); if (from !== null) setOrder((list) => move(list, from, index)); }}
              onDragEnd={() => { dragFrom.current = null; setDragOver(null); }}
            >
              <span className="pa-hq__num" aria-label={`Position ${index + 1}`}>{index + 1}</span>
              <span className="pa-hq__thumb">{card.image ? <img src={card.image} alt="" loading="lazy" draggable="false" /> : <span>No cover</span>}</span>
              <span className="pa-hq__text">
                <strong title={card.title}>{card.title}</strong>
                <small>
                  <span className={`pa-hq__tag pa-hq__tag--${card.kind}`}>{card.kind === "article" ? "Article" : "Built-in"}</span>
                  {card.category}{card.date && ` · ${card.date}`}
                </small>
              </span>
              {editable && (
                <span className="pa-hq__move">
                  <button type="button" disabled={saving || index === 0} onClick={() => setOrder((list) => move(list, index, index - 1))} aria-label={`Move “${card.title}” earlier`} title="Move earlier">◀</button>
                  <button type="button" disabled={saving || index === shown.length - 1} onClick={() => setOrder((list) => move(list, index, index + 1))} aria-label={`Move “${card.title}” later`} title="Move later">▶</button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {editable && (
        <div className="pa-hq__actions">
          {dirty && <span className="pa-hq__unsaved">Order changed, not saved yet</span>}
          {dirty && <button type="button" className="pa-hq__secondary" disabled={saving} onClick={() => setOrder(state.saved)}>Undo changes</button>}
          {state.custom && !dirty && <button type="button" className="pa-hq__secondary" disabled={saving} onClick={reset}>Reset to newest first</button>}
          <button type="button" className="pa-hq__primary" disabled={saving || !dirty} onClick={() => save(order)}>{saving ? "Saving…" : "Save order"}</button>
        </div>
      )}
      <p className="pa-hq__foot">Highlighted cards (1–{ON_SCREEN}) are on screen when the page opens. Built-in cards are part of the website design; to change their text or photo, ask the developer. Articles leave the row when unpublished, archived or deleted.</p>
    </section>
  );
}
