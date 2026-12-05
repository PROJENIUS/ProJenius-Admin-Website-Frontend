/* =========================================================
   HOME PAGE HIGHLIGHTS — WHAT VISITORS SEE NOW
   The exact order of the home page "Highlights & Updates" row:
   the newest 10 published articles (from the public News API,
   the same call the website makes), then the four built-in cards
   that are part of the website. Keep in step with the website's
   HighlightsAndUpdates.jsx and homeUpdates.js (EXPLORE_FALLBACK).
========================================================= */

import { useEffect, useState } from "react";
import { adminApiUrl, normalizeAdminApiBase } from "../../../utils/apiUrl.js";
import milestonesImg from "../../../assets/homeHighlights/HighlightsAndUpdates_1.webp";
import coursesImg from "../../../assets/homeHighlights/HighlightsAndUpdates_2.webp";
import workshopsImg from "../../../assets/homeHighlights/HighlightsAndUpdates_3.webp";
import startupImg from "../../../assets/homeHighlights/HighlightsAndUpdates_4.webp";

const API = normalizeAdminApiBase(import.meta.env.VITE_ADMIN_API_URL?.trim(), import.meta.env.DEV);
const LIMIT = 10;

const BUILT_IN = [
  { id: "explore-news", title: "Company Milestones & Innovation Updates", category: "Milestones", image: milestonesImg, link: "/news-insights" },
  { id: "explore-courses", title: "Industry Technology Courses", category: "Learning", image: coursesImg, link: "/services/courses" },
  { id: "explore-workshops", title: "Institutional Workshops", category: "Workshops", image: workshopsImg, link: "/workshop" },
  { id: "explore-startup", title: "Startup & Venture Support", category: "Innovation", image: startupImg, link: "/startup-and-innovation" },
];

function coverUrl(item) {
  const value = String(item.thumbnailUrl || item.thumbnailFilename || "");
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return adminApiUrl(value.startsWith("/") ? value : `/api/news/assets/${encodeURIComponent(value)}`, API);
}

const formatDate = (value) => (value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

/* version: anything that changes after a publish, unpublish or delete, so the row reloads. */
export default function HomeHighlightsQueue({ version }) {
  const [state, setState] = useState({ status: "loading", articles: [] });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${adminApiUrl("/api/news", API)}?page=1&limit=${LIMIT}`, { signal: controller.signal, cache: "no-store", headers: { Accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("unavailable"))))
      .then((body) => setState({
        status: "ready",
        articles: (body.items || []).filter((item) => item?.title && ["news", "blog"].includes(item.contentType)).slice(0, LIMIT),
      }))
      .catch((error) => { if (error.name !== "AbortError") setState({ status: "error", articles: [] }); });
    return () => controller.abort();
  }, [version]);

  const cards = [
    ...state.articles.map((item) => ({ key: item._id || item.slug, kind: "article", title: item.title, category: item.category || (item.contentType === "blog" ? "Insight" : "News"), image: coverUrl(item), date: formatDate(item.publishedAt) })),
    ...BUILT_IN.map((card) => ({ key: card.id, kind: "built-in", title: card.title, category: card.category, image: card.image, date: "" })),
  ];

  return (
    <section className="pa-hq" aria-labelledby="pa-hq-title">
      <header className="pa-hq__head">
        <div>
          <p className="pa-hq__eyebrow">HOME PAGE · HIGHLIGHTS &amp; UPDATES</p>
          <h3 id="pa-hq-title">What visitors see now <span>{cards.length} cards</span></h3>
          <p className="pa-hq__note">
            Your newest {LIMIT} published articles come first, then the 4 built-in cards, which always stay.
            Four cards show at a time and the row moves one card every 5 seconds.
          </p>
        </div>
      </header>
      {state.status === "loading" && <p className="pa-hq__status">Loading the home page row…</p>}
      {state.status === "error" && <p className="pa-hq__status pa-hq__status--error">Could not load the published articles. The built-in cards are shown below.</p>}
      <ol className="pa-hq__list">
        {cards.map((card, index) => (
          <li key={card.key} className={`pa-hq__card pa-hq__card--${card.kind}`}>
            <span className="pa-hq__num">{String(index + 1).padStart(2, "0")}</span>
            <span className="pa-hq__thumb">{card.image ? <img src={card.image} alt="" loading="lazy" /> : <span>No cover</span>}</span>
            <span className="pa-hq__text">
              <strong>{card.title}</strong>
              <small>
                <span className={`pa-hq__tag pa-hq__tag--${card.kind}`}>{card.kind === "article" ? "Article" : "Built-in"}</span>
                {card.category}{card.date && ` · ${card.date}`}
              </small>
            </span>
          </li>
        ))}
      </ol>
      <p className="pa-hq__foot">Built-in cards are part of the website design; to change them, ask the developer. Articles appear here as soon as they are published, and leave when unpublished, archived or deleted.</p>
    </section>
  );
}
