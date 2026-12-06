export const COURSE_EDITOR_SECTIONS = [
  { id: "hero", number: "01", title: "Course Hero", description: "Main information students see first." },
  { id: "purchase", number: "02", title: "Price & Certificate", description: "Price, discount and certificate." },
  { id: "about", number: "03", title: "About & Highlights", description: "Course overview shown at the top of the page." },
  { id: "syllabus", number: "04", title: "Curriculum & Projects", description: "Modules, topics, activities and projects." },
  { id: "outcomes", number: "05", title: "What You Will Learn", description: "The learning outcomes list." },
  { id: "delivery", number: "06", title: "Online / Offline", description: "How the classes happen and whether registration is open." },
  { id: "reviews", number: "07", title: "Reviews", description: "Optional student reviews." },
  { id: "related", number: "08", title: "Related Courses", description: "Optional courses to recommend." },
  { id: "faqs", number: "09", title: "FAQs", description: "Optional course-specific questions." },
];

/* Short "missing" labels for the section list. */
const SHORT = { title: "Course title", category: "Category", shortDescription: "Short description", duration: "Course duration", coverImage: "Course thumbnail", customBadgeLabel: "Badge label", priceMinor: "Offer price", listPriceMinor: "Original price", certificate: "Certificate choice", aboutContent: "About This Course", curriculum: "A module with a topic", learningOutcomes: "Learning outcomes", deliveryMode: "Online or Offline" };

const plain = (value = "") => String(value).replace(/<[^>]*>/g, "").trim();
const nonempty = (value) => typeof value === "string" && value.trim().length > 0;

export function validateCourseForPublish(form, { image, savedCover } = {}) {
  const errors = [];
  const add = (section, field, message, invalid = false) => errors.push({ section, field, message, invalid, short: SHORT[field] && !invalid ? SHORT[field] : undefined });
  if (!nonempty(form.category)) add("hero", "category", "Choose a category (up to 30 characters)."); else if (form.category.trim().length > 30) add("hero", "category", "Category must be 30 characters or fewer.", true);
  if (!nonempty(form.title)) add("hero", "title", "Enter a course title (up to 70 characters)."); else if (form.title.trim().length > 70) add("hero", "title", "Course title must be 70 characters or fewer.", true);
  if (!nonempty(form.shortDescription)) add("hero", "shortDescription", "Enter a short description (up to 250 characters)."); else if (form.shortDescription.trim().length > 250) add("hero", "shortDescription", "Short description must be 250 characters or fewer.", true);
  if (!nonempty(form.duration)) add("hero", "duration", "Enter the course duration."); else if (form.duration.trim().length > 100) add("hero", "duration", "Course duration must be 100 characters or fewer.", true);
  if (!image && !savedCover?.mediaId && !savedCover?.filename) add("hero", "coverImage", "Upload a course thumbnail.");
  if (form.badgeType === "other" && !nonempty(form.customBadgeLabel)) add("hero", "customBadgeLabel", "Enter a custom badge label.");
  if (String(form.customBadgeLabel || "").trim().length > 32) add("hero", "customBadgeLabel", "Custom badge labels must be 32 characters or fewer.", true);

  const offer = form.priceMinor === "" || form.priceMinor == null ? NaN : Number(form.priceMinor);
  const original = form.listPriceMinor == null || form.listPriceMinor === "" ? NaN : Number(form.listPriceMinor);
  if (!Number.isSafeInteger(offer)) add("purchase", "priceMinor", "Enter the offer price.", form.priceMinor !== "" && form.priceMinor != null); else if (offer < 0) add("purchase", "priceMinor", "Offer price cannot be negative.", true);
  if (!Number.isSafeInteger(original)) add("purchase", "listPriceMinor", "Enter a valid original price.", form.listPriceMinor != null && form.listPriceMinor !== "");
  else if (original < 0 || (Number.isSafeInteger(offer) && original < offer)) add("purchase", "listPriceMinor", "Original price must be non-negative and at least the offer price.", true);
  if (typeof form.certificate?.available !== "boolean") add("purchase", "certificate", "Choose whether a certificate is available.");

  const about = plain(form.aboutContent);
  if (!about) add("about", "aboutContent", "Add meaningful About This Course content (up to 3,000 characters)."); else if (about.length > 3000) add("about", "aboutContent", "About This Course must be 3,000 characters or fewer.", true);

  const modules = Array.isArray(form.curriculum) ? form.curriculum : [];
  const validModule = modules.some((module) => nonempty(module.title) && [module.topics, module.practicalActivities, module.lessons].some((items) => Array.isArray(items) && items.some((item) => nonempty(item.title))));
  const invalidChildren = modules.some((module) => [module.topics, module.practicalActivities, module.lessons].some((items) => Array.isArray(items) && items.some((item) => !nonempty(item.title))));
  if (!validModule || modules.some((module) => !nonempty(module.title)) || invalidChildren) add("syllabus", "curriculum", "Add at least one titled module with a topic, practical activity or lesson; complete every module and curriculum item title.");
  if ((form.learningOutcomes || []).length === 0 && !nonempty(form.learningOutcomesText)) add("outcomes", "learningOutcomes", "Add at least one learning outcome.");
  const outcomes = form.learningOutcomesText !== undefined ? form.learningOutcomesText.split("\n").map((value) => value.trim()).filter(Boolean) : (form.learningOutcomes || []);
  if (outcomes.some((value) => value.length > 200)) add("outcomes", "learningOutcomes", "Each learning outcome must be 200 characters or fewer.", true);

  if (!["online", "in-person"].includes(form.deliveryMode)) add("delivery", "deliveryMode", "Choose Online or Offline.");

  if ((form.reviews || []).some((review) => !nonempty(review.studentName) || !nonempty(review.testimonial) || !review.reviewDate || !Number.isFinite(Number(review.rating)) || Number(review.rating) < 1 || Number(review.rating) > 5)) add("reviews", "reviews", "Complete or remove every review entry.");
  if ((form.projects || []).some((project) => !nonempty(project.title))) add("syllabus", "projects", "Complete or remove every project title.");
  if ((form.faqs || []).some((faq) => !nonempty(faq.question) || !nonempty(faq.answer))) add("faqs", "faqs", "Complete or remove every FAQ entry.");
  if ((form.relatedCourseIds || []).some((id) => !/^[a-f\d]{24}$/i.test(String(id)))) add("related", "relatedCourseIds", "One related course selection is invalid.");

  return errors;
}

export function getCourseEditorSectionStatuses(form, options) {
  const errors = validateCourseForPublish(form, options);
  const required = new Set(["hero", "purchase", "about", "syllabus", "outcomes", "delivery"]);
  return COURSE_EDITOR_SECTIONS.map((section) => {
    if (!required.has(section.id)) {
      const values = { reviews: form.reviews, related: form.relatedCourseIds, faqs: form.faqs }[section.id] || [];
      const invalidOptional = section.id === "reviews" ? values.some((item) => !nonempty(item.studentName) || !nonempty(item.testimonial) || !item.reviewDate || Number(item.rating) < 1 || Number(item.rating) > 5) : section.id === "faqs" ? values.some((item) => !nonempty(item.question) || !nonempty(item.answer)) : false;
      const hasIssue = invalidOptional || errors.some((error) => error.section === section.id);
      return { ...section, status: hasIssue ? "Needs attention" : values.length ? "Complete" : "Optional", missing: errors.filter((error) => error.section === section.id).map((error) => error.short || error.message) };
    }
    const missingSharedDuration = false;
    const sectionErrors = errors.filter((error) => error.section === section.id);
    const status = sectionErrors.some((error) => error.invalid) ? "Needs attention" : sectionErrors.length || missingSharedDuration ? "Incomplete" : "Complete";
    // What is still missing, so "Incomplete" always says why.
    return { ...section, status, missing: sectionErrors.map((error) => error.short || error.message) };
  });
}

/* Boxes inside lists (modules, topics, projects, reviews, FAQs) that the server
   rejects when empty. Checked before every save so the editor can open the
   right section and mark each box in red, instead of a general error.
   Each problem: { section, key, message } — key names one input, e.g. "curriculum.0.topics.2". */
export function findCourseEntryProblems(form) {
  const problems = [];
  const blank = (value) => !String(value ?? "").trim();
  const add = (section, key, message) => problems.push({ section, key, message });
  (Array.isArray(form.curriculum) ? form.curriculum : []).forEach((module, m) => {
    if (blank(module.title)) add("syllabus", `curriculum.${m}.title`, `Module ${m + 1}: enter the module title.`);
    [["topics", "Topic"], ["practicalActivities", "Practical activity"]].forEach(([list, label]) => (module[list] || []).forEach((item, i) => {
      if (blank(item.title)) add("syllabus", `curriculum.${m}.${list}.${i}`, `Module ${m + 1}: ${label.toLowerCase()} ${i + 1} is empty. Type it or remove the line.`);
    }));
    (module.lessons || []).forEach((lesson, i) => { if (blank(lesson.title)) add("syllabus", `curriculum.${m}.lessons.${i}`, `Module ${m + 1}: lesson ${i + 1} needs a title.`); });
  });
  (Array.isArray(form.projects) ? form.projects : []).forEach((project, i) => {
    if (blank(project.title)) add("syllabus", `projects.${i}.title`, `Project ${i + 1}: enter a title, or remove the project.`);
  });
  (Array.isArray(form.reviews) ? form.reviews : []).forEach((review, i) => {
    if (blank(review.studentName)) add("reviews", `reviews.${i}.studentName`, `Review ${i + 1}: enter the student name.`);
    if (blank(review.testimonial)) add("reviews", `reviews.${i}.testimonial`, `Review ${i + 1}: enter the testimonial.`);
    if (blank(review.reviewDate)) add("reviews", `reviews.${i}.reviewDate`, `Review ${i + 1}: choose the review date.`);
  });
  (Array.isArray(form.faqs) ? form.faqs : []).forEach((faq, i) => {
    if (blank(faq.question)) add("faqs", `faqs.${i}.question`, `FAQ ${i + 1}: enter the question.`);
    if (blank(faq.answer)) add("faqs", `faqs.${i}.answer`, `FAQ ${i + 1}: enter the answer.`);
  });
  return problems;
}

/* Best guess at which editor section a server error message is about. */
export function sectionForServerError(message = "") {
  const text = String(message);
  if (/FAQ/i.test(text)) return "faqs";
  if (/review|testimonial/i.test(text)) return "reviews";
  if (/curriculum|module|lesson|topic|activit|project/i.test(text)) return "syllabus";
  if (/outcome|skill|tool/i.test(text)) return "outcomes";
  if (/price|certificate|paise/i.test(text)) return "purchase";
  if (/about this course|highlight/i.test(text)) return "about";
  if (/delivery|session|batch|deadline|timezone|start date|enrol/i.test(text)) return "delivery";
  if (/related/i.test(text)) return "related";
  if (/title|slug|category|duration|description|badge|thumbnail|image/i.test(text)) return "hero";
  return "";
}
