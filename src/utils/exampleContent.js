/* =============================================================================
   EXAMPLE CONTENT — "Fill with example" in the admin editors
   Practice content that shows the team what a finished entry looks like.
   Every title starts with "EXAMPLE –": it can be saved as a draft, but the
   admin and the backend both refuse to publish it (projenius-backend
   src/shared/utilities/exampleContent.js).
   All text fits the real field limits, so the previews show a true result.
   ============================================================================= */

export const EXAMPLE_PREFIX = "EXAMPLE –";

export function isExampleText(value) {
  return /^\s*example\s*[–—-]/i.test(String(value ?? ""));
}

export const EXAMPLE_ARTICLE = {
  contentType: "news",
  title: "EXAMPLE – Hands-on IoT Workshop for 60 Students",
  slug: "example-hands-on-iot-workshop",
  summary: "Students built sensor projects with Arduino and ESP32 in a one-day session, guided by the ProJenius team from first circuit to working demo.",
  body: [
    "This is example text. Replace it with what really happened: where, when, who took part and what they built.",
    "## What students built",
    "- A temperature and humidity monitor with an LCD display\n- A motion-triggered alarm using a PIR sensor\n- A phone-controlled light over Wi-Fi",
    "## What's next",
    "Write one short paragraph about the next event or how readers can take part.",
  ].join("\n\n"),
  category: "Workshops",
  ctaLabel: "Read Update",
  tags: "IoT, Workshop, Students",
};

export const EXAMPLE_COURSE = {
  title: "EXAMPLE – Full Stack Web Development",
  slug: "example-full-stack-web-development",
  shortDescription: "Build and launch real websites with HTML, CSS, JavaScript, React and Node.js in live, mentor-led classes.",
  description: "Example text: a live, project-based course where you build a portfolio of working web apps, from your first web page to a full-stack app with a database.",
  aboutContent: "This is example text for the About section. Explain who the course is for, how classes run and what students leave with.\n\nKeep paragraphs short: two or three sentences each.",
  category: "Web Development",
  language: "English",
  level: "beginner",
  experienceLevel: "beginner-friendly",
  duration: "8 weeks",
  deliveryMode: "online",
  sessionLength: "2 hours",
  sessionCount: "24",
  audience: "College students and freshers who want to build real websites.",
  highlights: ["Live classes with mentors", "Build 3 portfolio projects", "Certificate on completion"],
  learningOutcomes: ["Build responsive pages with HTML and CSS", "Write interactive features in JavaScript", "Create a React front end", "Connect a Node.js API to a database"],
  skills: ["HTML", "CSS", "JavaScript", "React", "Node.js"],
  tools: ["VS Code", "Git", "GitHub", "Postman"],
  instructor: { name: "Example Mentor", designation: "Full Stack Developer", bio: "Example text: two lines about the mentor's experience.", expertise: ["React", "Node.js"], profileUrl: "" },
  certificate: { available: true, description: "Example text: awarded after the final project." },
  curriculum: [
    { title: "Web basics", description: "HTML, CSS and responsive layout.", topics: [{ title: "HTML structure" }, { title: "CSS layout" }], practicalActivities: [{ title: "Build a profile page" }], lessons: [] },
    { title: "JavaScript and React", description: "Interactive pages and components.", topics: [{ title: "DOM and events" }, { title: "React components" }], practicalActivities: [{ title: "Build a to-do app" }], lessons: [] },
  ],
  projects: [{ title: "Portfolio website", description: "Example text: a personal site to show your work.", technologiesText: "HTML\nCSS\nJavaScript", outcome: "A live portfolio link" }],
  faqs: [{ question: "Example question: do I need coding experience?", answer: "Example answer: no, the course starts from the basics.", published: true }],
};
