import { useCallback, useEffect, useRef, useState } from "react";
import { deepLinkPath, markDeepLinkUsed } from "../../../utils/deepLink";
import { hasPermission, isSuperAdmin } from "../../../utils/adminAccess";
import AdminManagement from "../../../Pages/AdminManagement";
import AdminHeader from "../AdminHeader/AdminHeader";
import AdminPageContent from "../AdminPageContent/AdminPageContent";
import AdminSidebar from "../AdminSidebar/AdminSidebar";
import CourseManagement from "../CourseManagement/CourseManagement";
import CareerGuidanceManagement from "../CareerGuidance/CareerGuidanceManagement";
import Dashboard from "../Dashboard/Dashboard";
import EnquiriesManagement from "../Enquiries/EnquiriesManagement";
import PageHeroesManagement from "../PageHeroes/PageHeroesManagement";
import LegalManagement from "../LegalManagement/LegalManagement";
import NewsletterManagement from "../Publishing/NewsletterManagement";
import PublishingManagement from "../Publishing/PublishingManagement";
import LearnerReviewsManagement from "../LearnerReviews/LearnerReviewsManagement";
import { getAdminBadges } from "../../../services/courseManagementService";
import SessionGuard from "../SessionGuard/SessionGuard";

const COURSE_PERMISSIONS = [
  "courses:list",
  "courses:enrollments:view",
  "courses:enrollments:details",
  "courses:notifications:view",
  "courses:notifications:retry",
  "courses:payments:view",
  "courses:analytics:view",
  "courses:refunds:view",
];

const GUIDANCE_PERMISSIONS = ["guidance:view", "guidance:manage", "guidance:settings", "guidance:refund"];

const PUBLISHING_PERMISSIONS = [
  "publishing:articles:list",
  "publishing:articles:view",
  "publishing:articles:create",
  "publishing:articles:edit",
  "publishing:articles:publish",
  "publishing:articles:schedule",
  "publishing:articles:archive",
  "publishing:articles:uploadImage",
  "publishing:campaigns:create",
];

const HOME_HERO_PERMISSIONS = ["home:hero:view", "home:hero:edit"];
const PAGE_HERO_PERMISSIONS = ["pages:heroes:view", "pages:heroes:edit"];
/* Page Heroes also holds the Home Hero editor (Home is its first page). */
const ALL_HERO_PERMISSIONS = [...HOME_HERO_PERMISSIONS, ...PAGE_HERO_PERMISSIONS];

const REVIEW_PERMISSIONS = ["reviews:learner:view", "reviews:learner:edit"];

const NEWSLETTER_PERMISSIONS = [
  "newsletter:subscribers:view",
  "newsletter:subscribers:retry",
  "newsletter:campaigns:view",
  "newsletter:campaigns:retry",
  "newsletter:campaigns:cancel",
];

const pageInformation = {
  "/dashboard": {
    title: "Welcome to ProJenius Admin",
    description: "Your central workspace for contact activity and available operational summaries.",
  },
  "/enquiries": {
    title: "Enquiries Management",
    description: "Review and manage enquiries received by ProJenius.",
  },
  "/courses": {
    title: "Course Management",
    description: "Manage course content, publication, enrollments and payment records.",
  },
  "/publishing": {
    title: "News & Insights",
    description: "Create and publish all company editorial content.",
  },
  "/newsletter": {
    title: "Newsletter",
    description: "Review subscribers, campaigns and delivery outcomes.",
  },
  "/learner-reviews": {
    title: "Course Reviews",
    description: "Learner reviews shown in the sliding Reviews section of the website's Courses page.",
  },
  "/page-heroes": {
    title: "Page Heroes",
    description: "Edit the first section of every website page, Home included.",
  },
  "/registrations": {
    title: "Registration Management",
    description: "This module is unavailable until its backend features are implemented.",
  },
  "/content": {
    title: "Website Content",
    description: "This module is unavailable until its backend features are implemented.",
  },
  "/media": {
    title: "Media Library",
    description: "This module is unavailable until its backend features are implemented.",
  },
  "/career-guidance": {
    title: "Career Guidance",
    description: "1:1 guidance calls, fee and Meet link",
  },
  "/administrators": {
    title: "Users & Activity",
    description: "Create Admin and Staff accounts and see every sign-in and change.",
  },
  "/legal/terms": {
    title: "Terms & Conditions",
    description: "Edit the public Terms document.",
  },
  "/legal/privacy-policy": {
    title: "Privacy Policy",
    description: "Edit the public Privacy Policy document.",
  },
  "/legal/cookie-policy": {
    title: "Cookie Policy",
    description: "Edit the public Cookie Policy document.",
  },
  "/legal/course-terms": {
    title: "Course Terms",
    description: "Edit the terms and version used by course checkout.",
  },
};

function hasAnyPermission(admin, permissions) {
  return permissions.some((permission) => hasPermission(admin, permission));
}

/* Who may open which page — used by the sidebar and by email deep links. */
function canOpen(admin, path) {
  if (!pageInformation[path]) return false;
  if (path.startsWith("/legal/")) return hasPermission(admin, "legal:documents:view");
  if (path === "/page-heroes") return hasAnyPermission(admin, ALL_HERO_PERMISSIONS);
  if (path === "/learner-reviews") return hasAnyPermission(admin, REVIEW_PERMISSIONS);
  if (path === "/administrators") return isSuperAdmin(admin);
  if (path === "/enquiries") return hasPermission(admin, "enquiries:list") || hasPermission(admin, "careerApplications:list");
  if (path === "/dashboard") return hasPermission(admin, "dashboard:view");
  if (path === "/courses") return hasAnyPermission(admin, COURSE_PERMISSIONS);
  if (path === "/career-guidance") return hasAnyPermission(admin, GUIDANCE_PERMISSIONS);
  if (path === "/publishing") return hasAnyPermission(admin, PUBLISHING_PERMISSIONS);
  if (path === "/newsletter") return hasAnyPermission(admin, NEWSLETTER_PERMISSIONS);
  return true;
}

export default function AdminWorkspace({ admin, onLogout }) {
  // A link from a notification email (e.g. /enquiries?search=PJ-INC-…) opens
  // that page, if this admin may see it.
  /* Sidebar badges: new items per section. Reloaded when a page opens, every
     minute, and right after "Clear all" on the dashboard bell. */
  const [badges, setBadges] = useState({});
  const loadBadges = useCallback(() => getAdminBadges()
    .then((result) => setBadges(result.item || {}))
    .catch(() => {}), []);
  useEffect(() => {
    const timer = window.setInterval(loadBadges, 60_000);
    const refresh = () => { void loadBadges(); };
    window.addEventListener("pj-badges-refresh", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("pj-badges-refresh", refresh); };
  }, [loadBadges]);

  const [activePath, setActivePath] = useState(() => {
    const linked = deepLinkPath();
    return canOpen(admin, linked) ? linked : "/dashboard";
  });
  // The address bar follows the open page, so a refresh stays here.
  useEffect(() => {
    markDeepLinkUsed();
    // The link's ?search is used once; drop it so a refresh starts clean.
    if (window.location.pathname !== activePath || window.location.search) window.history.replaceState(null, "", activePath);
  }, [activePath]);
  // Fresh badge counts whenever a page opens (also the first one).
  useEffect(() => { void loadBadges(); }, [activePath, loadBadges]);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const legalDirtyRef = useRef(false);
  const registerLegalDirty = useCallback((dirty) => {
    legalDirtyRef.current = dirty;
  }, []);
  const pageHeroDirtyRef = useRef(false);
  const registerPageHeroDirty = useCallback((dirty) => {
    pageHeroDirtyRef.current = dirty;
  }, []);
  const currentPage = pageInformation[activePath] || pageInformation["/dashboard"];

  function handleNavigation(path) {
    const shouldConfirmLeave = activePath.startsWith("/legal/")
      && legalDirtyRef.current;
    if (
      shouldConfirmLeave
      && !window.confirm("You have unsaved legal content changes. Leave this editor and discard them?")
    ) {
      return;
    }
    if (
      activePath === "/page-heroes"
      && path !== "/page-heroes"
      && pageHeroDirtyRef.current
      && !window.confirm("You have unsaved page hero changes. Leave and discard them?")
    ) {
      return;
    }
    if (path !== "/page-heroes") pageHeroDirtyRef.current = false;

    if (!canOpen(admin, path)) return;

    setActivePath(path);
    setMobileOpen(false);
  }

  function renderActivePage() {
    if (activePath === "/dashboard") {
      return (
        <Dashboard
          title={currentPage.title}
          description={currentPage.description}
          admin={admin}
          onNavigate={handleNavigation}
        />
      );
    }

    if (activePath === "/enquiries") {
      return (
        <EnquiriesManagement
          admin={admin}
          title={currentPage.title}
          description={currentPage.description}
        />
      );
    }

    if (activePath === "/administrators" && isSuperAdmin(admin)) {
      return <AdminManagement />;
    }

    if (activePath === "/career-guidance" && hasAnyPermission(admin, GUIDANCE_PERMISSIONS)) {
      return <CareerGuidanceManagement admin={admin} />;
    }

    if (activePath === "/courses" && hasAnyPermission(admin, COURSE_PERMISSIONS)) {
      return <CourseManagement admin={admin} onNavigate={handleNavigation} />;
    }

    if (
      activePath === "/publishing"
      && hasAnyPermission(admin, PUBLISHING_PERMISSIONS)
    ) {
      return <PublishingManagement admin={admin} />;
    }

    if (
      activePath === "/newsletter"
      && hasAnyPermission(admin, NEWSLETTER_PERMISSIONS)
    ) {
      return <NewsletterManagement admin={admin} />;
    }

    if (activePath === "/learner-reviews" && hasAnyPermission(admin, REVIEW_PERMISSIONS)) {
      return <LearnerReviewsManagement canEdit={hasPermission(admin, "reviews:learner:edit")} />;
    }

    if (activePath === "/page-heroes" && hasAnyPermission(admin, ALL_HERO_PERMISSIONS)) {
      return (
        <PageHeroesManagement
          canViewHome={hasAnyPermission(admin, HOME_HERO_PERMISSIONS)}
          canEditHome={hasPermission(admin, "home:hero:edit")}
          canViewPages={hasAnyPermission(admin, PAGE_HERO_PERMISSIONS)}
          canEdit={hasPermission(admin, "pages:heroes:edit")}
          onDirtyChange={registerPageHeroDirty}
        />
      );
    }

    if (
      activePath.startsWith("/legal/")
      && hasPermission(admin, "legal:documents:view")
    ) {
      return (
        <LegalManagement
          activePath={activePath}
          canEdit={hasPermission(admin, "legal:documents:edit")}
          onDirtyChange={registerLegalDirty}
        />
      );
    }

    return (
      <AdminPageContent
        activePath={activePath}
        title={currentPage.title}
        description={currentPage.description}
      />
    );
  }

  return (
    <>
      <AdminSidebar
        activePath={activePath}
        admin={admin}
        badges={badges}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onNavigate={handleNavigation}
        onClose={() => setMobileOpen(false)}
        onToggleCollapse={() => setCollapsed((value) => !value)}
      />

      <div className={[
        "pa-admin-workspace",
        collapsed ? "pa-admin-workspace--collapsed" : "",
      ].filter(Boolean).join(" ")}>
        <AdminHeader
          activePath={activePath}
          admin={admin}
          onMenuClick={() => setMobileOpen(true)}
          onLogout={onLogout}
        />

        <main className="pa-admin-main">{renderActivePage()}</main>
      </div>
      <SessionGuard admin={admin} onSignOut={onLogout} />
    </>
  );
}
