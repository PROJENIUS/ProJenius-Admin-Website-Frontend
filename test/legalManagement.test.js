import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { hasPermission } from "../src/utils/adminAccess.js";

const readSource = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("legal editors use the existing permission-gated admin workspace", async () => {
  const [sidebar, workspace, editor] = await Promise.all([
    readSource("../src/Components/Admin/AdminSidebar/AdminSidebar.jsx"),
    readSource("../src/Components/Admin/AdminWorkspace/AdminWorkspace.jsx"),
    readSource("../src/Components/Admin/LegalManagement/LegalManagement.jsx"),
  ]);

  assert.match(sidebar, /title: "LEGAL PAGES"/);
  for (const key of ["terms", "privacy-policy", "course-terms"]) {
    assert.ok(sidebar.includes(`/legal/${key}`));
  }
  assert.match(sidebar, /permission: "legal:documents:view"/);
  assert.match(
    workspace,
    /path\.startsWith\("\/legal\/"\).*hasPermission\(admin, "legal:documents:view"\)/s,
  );
  assert.match(workspace, /canEdit=\{hasPermission\(admin, "legal:documents:edit"\)\}/);
  assert.match(editor, /beforeunload/);
  assert.match(editor, /window\.confirm\([\s\S]*?Remove this section/);
  assert.match(editor, /Review & publish/);
  assert.match(editor, /Publish this version/);
  assert.match(editor, /Reload saved version/);
  assert.match(editor, /aria-label="Unsaved legal document preview"/);

  assert.equal(
    hasPermission({ role: "admin", permissions: [] }, "legal:documents:view"),
    false,
  );
  assert.equal(
    hasPermission(
      { role: "admin", permissions: ["legal:documents:view"] },
      "legal:documents:view",
    ),
    true,
  );
});

test("legal admin client uses the authenticated API and CSRF for updates", async () => {
  const service = await readSource("../src/services/legalManagementService.js");

  assert.match(service, /\/api\/legal\/admin\//);
  assert.match(service, /credentials: "include"/);
  assert.match(service, /getAdminCsrfToken\(\)/);
  assert.match(service, /method,\s*credentials/);
  assert.match(service, /method: "PUT"/);
});

test("legal editor limits match the backend's single limits file", async () => {
  const { readFile } = await import("node:fs/promises");
  const editor = await readFile(new URL("../src/Components/Admin/LegalManagement/LegalManagement.jsx", import.meta.url), "utf8");
  const backend = await readFile(new URL("../../projenius-backend/src/modules/legal/legalDocument.limits.js", import.meta.url), "utf8").catch(() => null);
  const editorLimits = Object.fromEntries([...editor.match(/const LIMITS = \{([^}]*)\}/)[1].matchAll(/(\w+): (\d+)/g)].map((m) => [m[1], Number(m[2])]));
  assert.ok(editorLimits.maxSections >= 22, "room for the 22-section Terms & Conditions");
  if (!backend) return; // website-only checkout: nothing to compare
  for (const [key, value] of Object.entries(editorLimits)) {
    assert.match(backend, new RegExp(`${key}: ${value},`), `${key} differs from the backend`);
  }
  assert.match(backend, new RegExp(`totalCharacters: ${editor.match(/const MAX_TOTAL = (\d+);/)[1]},`));
});

test("legal editor offers bold (button, Ctrl+B, **text**) and previews it like the website", async () => {
  const editor = await readSource("../src/Components/Admin/LegalManagement/LegalManagement.jsx");
  assert.match(editor, /function makeBold\(/);
  assert.match(editor, /<BoldButton targetId="pa-legal-intro"/);
  assert.match(editor, /targetId=\{`pa-legal-body-\$\{index\}`\}/);
  assert.match(editor, /event\.key\.toLowerCase\(\) === "b"/);
  assert.match(editor, /<strong key=/);
  assert.doesNotMatch(editor, /dangerouslySetInnerHTML/);
});
