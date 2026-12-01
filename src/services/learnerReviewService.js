import { adminApiUrl, normalizeAdminApiBase } from "../utils/apiUrl.js";
import { getAdminCsrfToken } from "./adminAuth";

/* Admin → Learner Reviews: list, add, edit and delete the reviews shown on
   the website's Courses page. */

const API_BASE_URL = normalizeAdminApiBase(import.meta.env.VITE_ADMIN_API_URL?.trim(), import.meta.env.DEV);

async function request(path, { method = "GET", body } = {}) {
  if (!API_BASE_URL) throw new Error("The admin API is not configured.");
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["X-CSRF-Token"] = await getAdminCsrfToken();
  let response;
  try {
    response = await fetch(adminApiUrl(`/api/learner-reviews/admin${path}`, API_BASE_URL), {
      method,
      credentials: "include",
      cache: "no-store",
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error("Could not reach the server. Check your internet connection and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "The review request could not be completed.");
  return data;
}

export const listLearnerReviews = () => request("");
export const createLearnerReview = (review) => request("", { method: "POST", body: review });
export const updateLearnerReview = (id, review) => request(`/${encodeURIComponent(id)}`, { method: "PUT", body: review });
export const deleteLearnerReview = (id) => request(`/${encodeURIComponent(id)}`, { method: "DELETE" });
