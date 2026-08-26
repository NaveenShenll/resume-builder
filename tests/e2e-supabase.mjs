/**
 * End-to-end persistence test: browser -> Supabase -> PostgreSQL -> browser.
 *
 * Every assertion about saved data is made against PostgreSQL directly (through
 * the REST endpoint with the service key), never against the screen — a green
 * UI proves nothing about what landed in the database.
 *
 *   npm run dev                 # in one terminal
 *   npm run verify:supabase     # in another
 *
 * Reads .env.local for the project URL and keys. Credentials for the test
 * account come from TEST_EMAIL / TEST_PASSWORD.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.argv[2] || "tests/screenshots/supabase";
fs.mkdirSync(OUT, { recursive: true });

/* ---------------- environment ---------------- */

function readEnvLocal() {
  const file = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(file)) throw new Error(".env.local not found — cannot reach Supabase.");
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const env = readEnvLocal();
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SECRET = env.SUPABASE_SERVICE_ROLE_KEY;
const EMAIL = process.env.TEST_EMAIL;
const PASSWORD = process.env.TEST_PASSWORD;

if (!SUPABASE_URL || !ANON || !SECRET) throw new Error(".env.local is missing a Supabase value.");
if (!EMAIL || !PASSWORD) throw new Error("Set TEST_EMAIL and TEST_PASSWORD.");

/* ---------------- direct database access ---------------- */

/** Reads straight from PostgreSQL with the service key (bypasses RLS). */
async function db(pathAndQuery, { key = SECRET } = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: res.status, body };
}

const rows = async (q) => {
  const { status, body } = await db(q);
  if (status !== 200) throw new Error(`DB read ${q} -> ${status} ${JSON.stringify(body)}`);
  return body;
};

/* ---------------- harness ---------------- */

const problems = [];
const passed = [];
let step = 0;

function check(ok, label, detail = "") {
  if (ok) {
    passed.push(label);
    console.log(`  ✓ ${label}${detail ? ` — ${detail}` : ""}`);
  } else {
    problems.push(`${label}${detail ? ` — ${detail}` : ""}`);
    console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

function head(title) {
  console.log(`\n=== ${title} ===`);
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
const consoleErrors = [];
page.on("console", (m) => {
  if (m.type() === "error") consoleErrors.push(m.text().slice(0, 200));
});
page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${String(e).slice(0, 200)}`));

async function shot(name) {
  step += 1;
  const file = path.join(OUT, `${String(step).padStart(2, "0")}-${name}.png`);
  await page.screenshot({ path: file, fullPage: true }).catch(() => {});
}

try {
  /* ---------------- 1. unauthenticated access ---------------- */
  head("1. Unauthenticated access is refused");

  await page.goto(`${BASE}/resumes`, { waitUntil: "domcontentloaded" });
  check(/\/login/.test(page.url()), "signed-out visit to /resumes redirects to /login", page.url());

  const anonRead = await db("resumes?select=id", { key: ANON });
  check(
    anonRead.status === 200 && Array.isArray(anonRead.body) && anonRead.body.length === 0,
    "anon key reads zero resume rows",
    `HTTP ${anonRead.status}, ${JSON.stringify(anonRead.body).slice(0, 60)}`,
  );

  const anonWrite = await fetch(`${SUPABASE_URL}/rest/v1/clients`, {
    method: "POST",
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${ANON}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id: "cl_e2e_hack", name: "Injected", industry: "none" }),
  });
  check(anonWrite.status >= 400, "anon key cannot insert", `HTTP ${anonWrite.status}`);
  await shot("login-gate");

  /* ---------------- 2. sign in ---------------- */
  head("2. Sign in");

  // In dev the first request compiles the route, so the form can be on screen
  // before React has attached its submit handler. Retry rather than race it.
  let signedIn = false;
  for (let attempt = 1; attempt <= 3 && !signedIn; attempt += 1) {
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.locator("#email").fill(EMAIL);
    await page.locator("#password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    signedIn = await page
      .waitForURL((u) => !/\/login/.test(u.toString()), { timeout: 15000 })
      .then(() => true)
      .catch(() => false);
    if (!signedIn) console.log(`  sign-in attempt ${attempt} did not navigate; retrying`);
  }
  check(signedIn, "sign in lands in the app", page.url());
  await page.waitForTimeout(1500);
  await shot("signed-in");

  /* ---------------- 3. seed, if needed ---------------- */
  head("3. Master data present");

  const needsSeed = await page
    .getByRole("button", { name: "Load starter data" })
    .isVisible()
    .catch(() => false);
  if (needsSeed) {
    console.log("  database empty — loading starter data");
    await page.getByRole("button", { name: "Load starter data" }).click();
    await page
      .getByText("Starter data loaded")
      .waitFor({ state: "visible", timeout: 90000 })
      .catch(() => {});
    await page.waitForTimeout(2500);
  }

  const counts = {};
  for (const t of [
    "employees",
    "clients",
    "skills",
    "project_masters",
    "summary_masters",
    "responsibility_groups",
    "resume_templates",
    "resumes",
  ]) {
    counts[t] = (await rows(`${t}?select=id`)).length;
  }
  console.log(`  row counts: ${JSON.stringify(counts)}`);
  check(counts.employees > 0, "employees seeded", `${counts.employees} rows`);
  check(counts.resume_templates > 0, "templates seeded", `${counts.resume_templates} rows`);
  check(counts.resumes > 0, "demo resumes seeded", `${counts.resumes} rows`);

  const seededResumes = counts.resumes;
  await page.goto(`${BASE}/resumes`, { waitUntil: "domcontentloaded" });
  await page.locator("tbody tr").first().waitFor({ state: "visible", timeout: 30000 });
  const listRows = await page.locator("tbody tr").count();
  check(listRows > 0, "resume list renders rows from the database", `${listRows} on page 1`);
  await shot("resume-list");

  /* ---------------- 4. create a resume ---------------- */
  head("4. Create — full builder flow");

  const DESIGNATION = `E2E Senior Engineer ${Date.now().toString(36)}`;
  await page.goto(`${BASE}/resumes/create`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Select employee" }).waitFor({ timeout: 30000 });

  await page.getByRole("button", { name: "Select employee" }).click();
  await page.waitForTimeout(300);
  await page.locator('button:has-text("Arun Kumar")').last().click();
  await page.waitForTimeout(400);

  await page.getByRole("button", { name: "Select client" }).click();
  await page.waitForTimeout(300);
  await page.locator('button:has-text("ABC Technologies")').last().click();
  await page.waitForTimeout(400);

  await page.locator("#designation").fill(DESIGNATION);
  await page.getByLabel("Experience years").fill("9");
  await page.getByLabel("Experience months").fill("4");
  await page.waitForTimeout(400);
  await shot("step1-filled");

  // Step 2 — summary + skills
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByPlaceholder("Search skill or category").waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Add all" }).first().click();
  await page
    .locator('textarea[aria-label^="Summary point"]')
    .first()
    .waitFor({ state: "visible", timeout: 15000 });
  const summaryPoints = await page.locator('textarea[aria-label^="Summary point"]').count();

  await page.getByPlaceholder("Search skill or category").fill("typescript");
  await page.waitForTimeout(400);
  await page.locator("button", { hasText: /^TypeScript$/ }).first().click();
  await page.waitForTimeout(500);
  await shot("step2-content");

  // Step 3 — a project with its responsibilities
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByPlaceholder("Search project").waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: /^Add$/ }).first().click();
  await page
    .locator('textarea[aria-label^="Responsibility"]')
    .first()
    .waitFor({ state: "visible", timeout: 15000 });
  const RESP = "Wired the resume builder to Supabase Postgres.";
  await page.locator('textarea[aria-label="Responsibility 1"]').first().fill(RESP);
  await page.waitForTimeout(400);
  await shot("step3-project");

  // Save
  await page.getByRole("button", { name: /Save resume/ }).first().click();
  const onView = await page
    .waitForURL(/\/view$/, { timeout: 60000 })
    .then(() => true)
    .catch(() => false);
  check(onView, "Save resume navigates to the view page", page.url());

  let resumeId = page.url().match(/resumes\/([^/]+)\/view/)?.[1] ?? "";
  if (!resumeId) {
    // The save is what matters; if only the redirect stalled, carry on with
    // the row Postgres actually holds so the rest of the run still reports.
    const found = await rows(
      `resumes?designation=eq.${encodeURIComponent(DESIGNATION)}&select=id`,
    );
    resumeId = found[0]?.id ?? "";
    console.log(`  (redirect did not land; id recovered from Postgres: ${resumeId})`);
    if (resumeId) await page.goto(`${BASE}/resumes/${resumeId}/view`);
  }
  console.log(`  new resume id: ${resumeId}`);
  if (!resumeId) throw new Error("no resume row was created — cannot continue");
  await shot("saved-view");

  /* ---------------- 5. verify in PostgreSQL ---------------- */
  head("5. Verify the row in PostgreSQL");

  const [saved] = await rows(`resumes?id=eq.${resumeId}&select=*`);
  check(Boolean(saved), "resume row exists in Postgres", resumeId);
  check(saved?.designation === DESIGNATION, "designation persisted", saved?.designation);
  check(saved?.experience_years === 9 && saved?.experience_months === 4, "experience persisted",
    `${saved?.experience_years}y ${saved?.experience_months}m`);
  check(Boolean(saved?.employee_id && saved?.client_id && saved?.template_id),
    "foreign keys populated",
    `employee=${saved?.employee_id} client=${saved?.client_id} template=${saved?.template_id}`);
  check(Array.isArray(saved?.sections) && saved.sections.length > 0, "sections jsonb persisted",
    `${saved?.sections?.length} entries`);

  const dbSummary = await rows(
    `resume_summary_blocks?resume_id=eq.${resumeId}&select=id,position,source_id,text&order=position`,
  );
  check(dbSummary.length === summaryPoints, "summary blocks persisted",
    `${dbSummary.length} rows (editor showed ${summaryPoints})`);
  check(dbSummary.every((b, i) => b.position === i), "summary block order preserved");
  check(dbSummary.some((b) => b.source_id), "provenance (source_id) recorded");

  const dbSkills = await rows(
    `resume_skill_groups?resume_id=eq.${resumeId}&select=category,skills,position&order=position`,
  );
  check(dbSkills.length > 0, "skill groups persisted", JSON.stringify(dbSkills).slice(0, 90));
  check(dbSkills.some((g) => g.skills.includes("TypeScript")), "the added skill is in the array");

  const dbProjects = await rows(
    `resume_projects?resume_id=eq.${resumeId}&select=id,title,source_id,technologies,position`,
  );
  check(dbProjects.length === 1, "project persisted", dbProjects[0]?.title);
  check(Boolean(dbProjects[0]?.source_id), "project keeps its master provenance");

  const dbResp = await rows(
    `resume_project_responsibilities?resume_id=eq.${resumeId}&select=text,position&order=position`,
  );
  check(dbResp.some((r) => r.text === RESP), "edited responsibility persisted",
    dbResp[0]?.text?.slice(0, 50));

  /* ---------------- 6. refresh and reopen ---------------- */
  head("6. Refresh the browser and reopen");

  await page.goto("about:blank");
  await page.goto(`${BASE}/resumes/${resumeId}/edit`, { waitUntil: "domcontentloaded" });
  await page.locator("#designation").waitFor({ timeout: 30000 });
  const reopened = await page.locator("#designation").inputValue();
  check(reopened === DESIGNATION, "designation survives a full page reload", reopened);
  const reopenedYears = await page.getByLabel("Experience years").inputValue();
  check(reopenedYears === "9", "experience survives a full page reload", `${reopenedYears} years`);
  await shot("reopened-after-refresh");

  /* ---------------- 7. edit + autosave ---------------- */
  head("7. Edit, autosave, verify the UPDATE");

  const EDITED = `${DESIGNATION} (edited)`;
  await page.locator("#designation").fill(EDITED);
  const sawSaving = await page
    .getByText("Saving…")
    .waitFor({ state: "visible", timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  const sawSaved = await page
    .getByText("Saved", { exact: true })
    .waitFor({ state: "visible", timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  check(sawSaving || sawSaved, "autosave reports progress in the header");
  check(sawSaved, "autosave reports Saved");
  await page.waitForTimeout(800);

  const [afterEdit] = await rows(`resumes?id=eq.${resumeId}&select=designation,updated_at`);
  check(afterEdit?.designation === EDITED, "autosave wrote the UPDATE to Postgres",
    afterEdit?.designation);
  check(
    new Date(afterEdit?.updated_at).getTime() > new Date(saved.updated_at).getTime(),
    "updated_at trigger advanced",
  );
  await shot("autosaved-edit");

  /* ---------------- 8. second resume, first untouched ---------------- */
  head("8. A second resume leaves the first alone");

  const DESIGNATION2 = `E2E Second ${Date.now().toString(36)}`;
  await page.goto(`${BASE}/resumes/create`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Select employee" }).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Select employee" }).click();
  await page.waitForTimeout(300);
  await page.locator('button:has-text("Arun Kumar")').last().click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Select client" }).click();
  await page.waitForTimeout(300);
  await page.locator('button:has-text("ABC Technologies")').last().click();
  await page.waitForTimeout(300);
  await page.locator("#designation").fill(DESIGNATION2);
  await page.getByLabel("Experience years").fill("3");
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: /Save as draft/ }).click();
  await page
    .getByText("Draft saved")
    .waitFor({ state: "visible", timeout: 20000 })
    .catch(() => {});
  await page.waitForTimeout(800);

  const second = await rows(
    `resumes?designation=eq.${encodeURIComponent(DESIGNATION2)}&select=id,status`,
  );
  check(second.length === 1, "second resume inserted", second[0]?.id);
  check(second[0]?.status === "Draft", "saved as Draft", second[0]?.status);

  const [firstStill] = await rows(`resumes?id=eq.${resumeId}&select=designation`);
  check(firstStill?.designation === EDITED, "first resume unchanged by the second",
    firstStill?.designation);

  const total = (await rows("resumes?select=id")).length;
  check(total === seededResumes + 2, "resume count grew by exactly two",
    `${seededResumes} -> ${total}`);

  /* ---------------- 9. delete + cascade ---------------- */
  head("9. Delete, and check the children go with it");

  const secondId = second[0].id;
  await page.goto(`${BASE}/resumes/${secondId}/view`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /^Delete/ }).first().click();
  await page.getByRole("dialog").waitFor({ timeout: 15000 });
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Delete resume|Delete/ })
    .last()
    .click();
  await page.waitForTimeout(1500);

  const goneRows = await rows(`resumes?id=eq.${secondId}&select=id`);
  check(goneRows.length === 0, "resume deleted from Postgres", `${goneRows.length} rows left`);
  const orphanSummary = await rows(`resume_summary_blocks?resume_id=eq.${secondId}&select=id`);
  const orphanProjects = await rows(`resume_projects?resume_id=eq.${secondId}&select=id`);
  check(
    orphanSummary.length === 0 && orphanProjects.length === 0,
    "child rows cascade-deleted",
    `${orphanSummary.length} summary, ${orphanProjects.length} project rows`,
  );

  const afterDelete = (await rows("resumes?select=id")).length;
  check(afterDelete === seededResumes + 1, "count back to expected", `${afterDelete}`);
  await shot("after-delete");

  /* ---------------- 10. master data writes ---------------- */
  head("10. Master data persists too");

  const SKILL = `E2E Skill ${Date.now().toString(36)}`;
  await page.goto(`${BASE}/settings/skills`, { waitUntil: "domcontentloaded" });
  await page.getByPlaceholder("e.g. ReactJS, Spring Boot…").waitFor({ timeout: 30000 });
  await page.getByPlaceholder("e.g. ReactJS, Spring Boot…").fill(SKILL);
  await page.getByRole("button", { name: /^Add$/ }).first().click();
  await page.waitForTimeout(1500);

  const dbSkill = await rows(`skills?name=eq.${encodeURIComponent(SKILL)}&select=id,name,category`);
  check(dbSkill.length === 1, "new master skill reached Postgres", dbSkill[0]?.category);

  if (dbSkill.length) {
    // Delete it back out through the UI, and confirm the DELETE landed.
    await page.locator(`button[aria-label="Remove ${SKILL}"]`).first().click();
    await page.waitForTimeout(1500);
    const afterDelete = await rows(`skills?id=eq.${dbSkill[0].id}&select=id`);
    check(afterDelete.length === 0, "deleting a master skill reached Postgres");
    if (afterDelete.length) {
      await fetch(`${SUPABASE_URL}/rest/v1/skills?id=eq.${dbSkill[0].id}`, {
        method: "DELETE",
        headers: { apikey: SECRET, Authorization: `Bearer ${SECRET}` },
      });
    }
  }
  await shot("master-skill");

  /* ---------------- 11. sign out ---------------- */
  head("11. Sign out closes the door");

  await page.goto(`${BASE}/resumes`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1000);
  await page.locator('button[aria-haspopup="menu"]').last().click();
  await page.waitForTimeout(300);
  await page.getByRole("menuitem", { name: /Sign out/ }).click();
  const backToLogin = await page
    .waitForURL(/\/login/, { timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  check(backToLogin, "sign out returns to the login screen", page.url());
  await shot("signed-out");
} catch (error) {
  problems.push(`threw: ${String(error).slice(0, 400)}`);
  await shot("failure");
} finally {
  await browser.close();

  // Remove anything this run created, so repeat runs stay clean and the
  // team's database is not left with test rows.
  const leftovers = await rows("resumes?designation=like.E2E*&select=id,designation").catch(
    () => [],
  );
  for (const r of leftovers) {
    await fetch(`${SUPABASE_URL}/rest/v1/resumes?id=eq.${r.id}`, {
      method: "DELETE",
      headers: { apikey: SECRET, Authorization: `Bearer ${SECRET}` },
    });
  }
  if (leftovers.length) console.log(`
cleaned up ${leftovers.length} test resume(s)`);
}

/* ---------------- report ---------------- */

console.log(`\n${"=".repeat(60)}`);
console.log(`PASSED: ${passed.length}`);
if (consoleErrors.length) {
  console.log(`\nBrowser console errors (${consoleErrors.length}):`);
  for (const e of [...new Set(consoleErrors)].slice(0, 10)) console.log(`  - ${e}`);
}
if (problems.length) {
  console.log(`\nFAILED: ${problems.length}`);
  for (const p of problems) console.log(`  - ${p}`);
  process.exit(1);
}
console.log("\nAll persistence checks passed.");
