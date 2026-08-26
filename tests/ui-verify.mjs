/**
 * UI/UX verification pass for the Resume Builder module.
 *
 * Walks the whole flow in a real browser, asserts the behaviour the PRD
 * specifies, and writes a screenshot per screen so the visuals can be
 * reviewed alongside the assertions.
 *
 *   npm run dev              # in one terminal
 *   npm run verify:ui        # in another
 *
 * Override the target with BASE_URL, e.g.
 *   BASE_URL=http://localhost:3210 node tests/ui-verify.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.argv[2] || "tests/screenshots";
fs.mkdirSync(OUT, { recursive: true });

const problems = [];
const notes = [];

function log(...a) {
  console.log(...a);
}

/** Waits up to ~6s for a selector to reach an expected count, then returns
 *  whatever count it settled on. Keeps assertions about data, not timing. */
async function pollCount(page, selector, expected, timeout = 6000) {
  const deadline = Date.now() + timeout;
  let count = await page.locator(selector).count();
  while (count !== expected && Date.now() < deadline) {
    await page.waitForTimeout(150);
    count = await page.locator(selector).count();
  }
  return count;
}

async function shot(page, name, opts = {}) {
  const file = path.join(OUT, `${name}.png`);
  try {
    await page.screenshot({ path: file, ...opts });
    log(`  📸 ${name}.png`);
  } catch (e) {
    log(`  ⚠ screenshot ${name} failed: ${String(e).slice(0, 80)}`);
  }
}

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1,
});
const page = await ctx.newPage();

page.on("console", (m) => {
  if (m.type() === "error") problems.push(`console error: ${m.text().slice(0, 220)}`);
});
page.on("pageerror", (e) => problems.push(`page error: ${String(e).slice(0, 220)}`));

/* ---------------- 1. Resume list ---------------- */
log("\n=== 1. Resume list ===");
await page.goto(`${BASE}/resumes`, { waitUntil: "domcontentloaded" });
await page.locator("tbody tr").first().waitFor({ state: "visible", timeout: 30000 });
await page.waitForTimeout(400);

const rowCount = await page.locator("tbody tr").count();
log(`  rows rendered: ${rowCount}`);
if (rowCount !== 10) problems.push(`expected 10 rows on page 1, got ${rowCount}`);

const headers = await page.locator("thead th").allInnerTexts();
log(`  columns: ${headers.map((h) => h.trim()).join(" | ")}`);

await shot(page, "01-resume-list", { fullPage: true });

// horizontal overflow check at desktop
const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
if (overflow > 1) problems.push(`page scrolls horizontally by ${overflow}px at 1440w`);

/* ---------------- 2. Search + filters ---------------- */
log("\n=== 2. Search and filters ===");
await page.getByPlaceholder("Search employee, client or designation").fill("arun");
// Poll until the table settles rather than trusting a single sleep.
const searchRows = await pollCount(page, "tbody tr", 2);
log(`  rows after search "arun": ${searchRows}`);
if (searchRows !== 2) problems.push(`search "arun" gave ${searchRows} rows, expected 2`);
await shot(page, "02-search-active");

await page.getByRole("button", { name: /Clear search/i }).click();
await pollCount(page, "tbody tr", 10);

await page.getByRole("button", { name: /^Filters/ }).click();
await page.waitForTimeout(400);
await shot(page, "03-filter-panel");
const filterVisible = await page.getByText("Filter options").isVisible();
if (!filterVisible) problems.push("filter popover did not open");

// pick a client filter (rendered as a checkbox inside a label)
await page.getByRole("checkbox", { name: "ABC Technologies" }).check();
await page.waitForTimeout(200);
await page.getByRole("button", { name: "Apply" }).click();
await page.waitForTimeout(400);
const filteredRows = await pollCount(page, "tbody tr", 3);
log(`  rows after client filter: ${filteredRows}`);
if (filteredRows !== 3) problems.push(`ABC Technologies filter gave ${filteredRows} rows, expected 3`);
await shot(page, "04-filtered-list");

await page.getByRole("button", { name: /Reset filters/ }).first().click();
const resetRows = await pollCount(page, "tbody tr", 10);
if (resetRows !== 10) problems.push(`reset filters gave ${resetRows} rows, expected 10`);
log(`  rows after reset: ${resetRows}`);

/* ---------------- 3. Delete confirmation ---------------- */
log("\n=== 3. Delete confirmation ===");
await page.locator("tbody tr").first().locator('button[aria-label^="Delete resume"]').click();
await page.waitForTimeout(400);
const dialog = page.getByRole("dialog");
if (!(await dialog.isVisible())) problems.push("delete confirmation dialog did not open");
await shot(page, "05-delete-confirm");
await page.getByRole("button", { name: "Cancel" }).click();
await page.waitForTimeout(300);
const afterCancel = await page.locator("tbody tr").count();
if (afterCancel !== 10) problems.push(`cancel deleted a row (${afterCancel} rows left)`);
log(`  cancel kept all rows: ${afterCancel === 10}`);

/* ---------------- 4. View page ---------------- */
log("\n=== 4. Resume view ===");
await page.locator("tbody tr").first().locator('a[aria-label^="View resume"]').click();
await page.waitForURL(/\/view$/);
await page.waitForTimeout(700);
await shot(page, "06-resume-view", { fullPage: true });
const hasDoc = await page.getByText("Professional Experience Details:").isVisible();
log(`  document rendered: ${hasDoc}`);
if (!hasDoc) problems.push("view page did not render the resume document");

/* ---------------- 5. Builder — step 1 ---------------- */
log("\n=== 5. Builder step 1 ===");
await page.goto(`${BASE}/resumes/create`, { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Select employee" }).waitFor({ timeout: 30000 });
await page.waitForTimeout(400);
await shot(page, "07-builder-step1-empty", { fullPage: true });

// validation gate
await page.getByRole("button", { name: "Next", exact: true }).click();
await page.waitForTimeout(500);
const errShown = await page.getByText("Select the employee this resume is for.").isVisible();
log(`  validation blocks Next: ${errShown}`);
if (!errShown) problems.push("Next did not surface validation errors on an empty step 1");
await shot(page, "08-builder-validation");

// fill it in
await page.getByRole("button", { name: "Select employee" }).click();
await page.waitForTimeout(300);
await page.locator('[role="dialog"], div').locator('button:has-text("Arun Kumar")').last().click();
await page.waitForTimeout(400);

await page.getByRole("button", { name: "Select client" }).click();
await page.waitForTimeout(300);
await page.locator('button:has-text("ABC Technologies")').last().click();
await page.waitForTimeout(400);

await page.locator("#designation").fill("Senior React Developer");
await page.waitForTimeout(600);
await shot(page, "09-builder-step1-filled", { fullPage: true });

// live preview should reflect the designation
const previewHasRole = await page
  .locator(".print-page")
  .getByText("Senior React Developer")
  .first()
  .waitFor({ state: "visible", timeout: 15000 })
  .then(() => true)
  .catch(() => false);
log(`  live preview shows designation: ${previewHasRole}`);
if (!previewHasRole) problems.push("live preview did not pick up the designation");

/* ---------------- 6. Builder — step 2 skills + summary ---------------- */
log("\n=== 6. Builder step 2 ===");
await page.getByRole("button", { name: "Next", exact: true }).click();
await page.getByText("Step 2 of 4").waitFor({ timeout: 20000 });
await page.waitForTimeout(400);
await shot(page, "10-builder-step2", { fullPage: true });

// add a whole summary
await page.getByRole("button", { name: "Add all" }).first().click();
await page
  .locator('textarea[aria-label^="Summary point"]')
  .first()
  .waitFor({ state: "visible", timeout: 15000 })
  .catch(() => {});
const summaryPoints = await page.locator('textarea[aria-label^="Summary point"]').count();
log(`  summary points added: ${summaryPoints}`);
if (summaryPoints === 0) problems.push("Add all did not add summary points");

// add skills by click
const skillBtns = page.locator('button:has-text("ReactJS")');
await page.getByPlaceholder("Search skill or category").fill("typescript");
await page.waitForTimeout(400);
await page.locator("button", { hasText: /^TypeScript$/ }).first().click();
await page.waitForTimeout(500);
await page.getByRole("button", { name: /Clear search/i }).first().click().catch(() => {});
await page.waitForTimeout(300);
await shot(page, "11-builder-skills-added", { fullPage: true });

const chipCount = await page.locator('button[aria-label^="Remove "]').count();
log(`  removable chips present: ${chipCount}`);

// create a new master skill
await page.getByRole("button", { name: /Create new skill/ }).click();
await page.waitForTimeout(400);
await page.locator("#new-skill-name").fill("Bun");
await page.waitForTimeout(200);
await shot(page, "12-create-skill-modal");
await page.getByRole("button", { name: "Create skill" }).click();
const toastOk = await page
  .getByText("Skill added to master")
  .waitFor({ state: "visible", timeout: 15000 })
  .then(() => true)
  .catch(() => false);
log(`  create-skill toast: ${toastOk}`);
if (!toastOk) problems.push("creating a skill did not confirm with a toast");
await shot(page, "13-skill-created-toast");

/* ---------------- 7. Builder — step 3 projects ---------------- */
log("\n=== 7. Builder step 3 ===");
await page.getByRole("button", { name: "Next", exact: true }).click();
await page.getByText("Step 3 of 4").waitFor({ timeout: 20000 });
await page.waitForTimeout(400);
await shot(page, "14-builder-step3", { fullPage: true });

await page.getByRole("button", { name: /^Add$/ }).first().click();
await page
  .locator('textarea[aria-label^="Responsibility"]')
  .first()
  .waitFor({ state: "visible", timeout: 15000 })
  .catch(() => {});
const respCount = await page.locator('textarea[aria-label^="Responsibility"]').count();
log(`  responsibilities on added project: ${respCount}`);
if (respCount === 0) problems.push("adding a project did not copy its responsibilities");
const respWidth = await page
  .locator('textarea[aria-label="Responsibility 1"]')
  .first()
  .evaluate((el) => Math.round(el.getBoundingClientRect().width));
log(`  responsibility field width: ${respWidth}px`);
if (respWidth < 180) problems.push(`responsibility editor collapsed to ${respWidth}px wide`);
const docH = await page.evaluate(() => document.documentElement.scrollHeight);
log(`  page height with a project open: ${docH}px`);
if (docH > 4000) problems.push(`page height blew up to ${docH}px with one project expanded`);
await shot(page, "15-project-added", { fullPage: true });

// edit a responsibility and confirm the preview follows
const firstResp = page.locator('textarea[aria-label="Responsibility 1"]').first();
await firstResp.fill("Rebuilt the checkout flow for ABC Technologies.");
const previewHasEdit = await page
  .locator(".print-page")
  .getByText("Rebuilt the checkout flow for ABC Technologies.")
  .waitFor({ state: "visible", timeout: 15000 })
  .then(() => true)
  .catch(() => false);
log(`  edited responsibility reached the preview: ${previewHasEdit}`);
if (!previewHasEdit) problems.push("responsibility edit did not reach the live preview");
await shot(page, "16-responsibility-edited", { fullPage: true });

/* ---------------- 8. Sections arranger ---------------- */
log("\n=== 8. Section arranger ===");
await page.getByRole("button", { name: /^Sections/ }).first().click();
await page.waitForTimeout(500);
await shot(page, "17-section-arranger");
const arrangerOpen = await page.getByText("Order and visibility apply").isVisible();
if (!arrangerOpen) problems.push("section arranger did not open");
// The company template has no Education row, so it starts hidden.
// Turning it on must add the row to the document.
await page.getByRole("switch", { name: /Show Education/ }).click();
await page.getByRole("button", { name: "Done" }).click();
const educationShown = await page
  .locator(".print-page")
  .getByText("Education:", { exact: false })
  .first()
  .waitFor({ state: "visible", timeout: 15000 })
  .then(() => true)
  .catch(() => false);
log(`  arranger opened: ${arrangerOpen}`);
log(`  enabling Education added the row: ${educationShown}`);
if (!educationShown)
  problems.push("turning Education on did not add its row to the document");

// Put it back to the template default before moving on.
await page.getByRole("button", { name: /^Sections/ }).first().click();
await page.getByRole("switch", { name: /Hide Education/ }).click();
await page.getByRole("button", { name: "Done" }).click();
await page.waitForTimeout(300);

/* ---------------- 9. Step 4 preview + save ---------------- */
log("\n=== 9. Step 4 preview ===");
await page.getByRole("button", { name: "Next", exact: true }).click();
await page.getByText("Step 4 of 4").waitFor({ timeout: 20000 });
await page.waitForTimeout(400);
await shot(page, "18-builder-step4-preview", { fullPage: true });

await page.getByRole("button", { name: /Save resume/ }).first().click();
const onView = await page
  .waitForURL(/\/view$/, { timeout: 20000 })
  .then(() => true)
  .catch(() => false);
log(`  saved and navigated to view: ${onView}`);
if (!onView) problems.push("Save resume did not navigate to the view page");
await shot(page, "19-saved-resume-view", { fullPage: true });

/* ---------------- 10. DOCX download ---------------- */
log("\n=== 10. DOCX download ===");
const dl = page.waitForEvent("download", { timeout: 15000 }).catch(() => null);
await page.getByRole("button", { name: /Download DOCX/ }).click();
const download = await dl;
if (download) {
  const name = download.suggestedFilename();
  const p = path.join(OUT, name);
  await download.saveAs(p);
  const size = fs.statSync(p).size;
  log(`  downloaded ${name} (${size} bytes)`);
  if (size < 2000) problems.push(`generated .docx is suspiciously small (${size} bytes)`);
  notes.push(`docx generated: ${name}, ${size} bytes`);
} else {
  problems.push("Download DOCX produced no file");
}

/* ---------------- 11. Template master ---------------- */
log("\n=== 11. Template master ===");
await page.goto(`${BASE}/masters/templates`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
await shot(page, "20-template-master", { fullPage: true });
const activeBanner = await page.getByText(/is active$/).first().isVisible().catch(() => false);
log(`  active template banner: ${activeBanner}`);

await page.getByRole("button", { name: "Activate" }).first().click();
await page.waitForTimeout(400);
await shot(page, "21-activate-confirm");
await page.getByRole("button", { name: "Activate", exact: true }).last().click();
await page.waitForTimeout(700);
// Status is the 3rd column; "Inactive" would match a loose text filter.
const statuses = await page.locator("tbody tr td:nth-child(3)").allInnerTexts();
log(`  template statuses: ${statuses.map((t) => t.trim()).join(", ")}`);
const activeCount = statuses.filter((t) => t.trim() === "Active").length;
log(`  rows showing Active after switch: ${activeCount}`);
if (activeCount !== 1) problems.push(`expected exactly 1 active template, found ${activeCount}`);
await shot(page, "22-template-activated", { fullPage: true });

await page.getByRole("button", { name: /Upload template/ }).click();
await page.waitForTimeout(400);
await shot(page, "23-upload-modal");
await page.getByRole("button", { name: "Cancel" }).click();
await page.waitForTimeout(300);

/* ---------------- 11b. Masters flyout ---------------- */
log("");
log("=== 11b. Masters flyout ===");
await page.goto(`${BASE}/resumes`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(500);
await page.getByRole("button", { name: /Masters/ }).click();
await page.waitForTimeout(400);
const flyoutLinks = await page
  .locator('[aria-label="Master data"] a')
  .allInnerTexts();
log(`  flyout links: ${flyoutLinks.map((t) => t.trim()).join(", ")}`);
if (flyoutLinks.length !== 4)
  problems.push(`Masters flyout exposed ${flyoutLinks.length} links, expected 4`);
// getBoundingClientRect still reports a position for an element clipped by
// an ancestor's overflow, so hit-test the centre point instead.
const allVisible = await page
  .locator('[aria-label="Master data"] a')
  .evaluateAll((els) =>
    els.every((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      if (r.top < 0 || r.bottom > window.innerHeight) return false;
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return Boolean(hit) && (el === hit || el.contains(hit));
    }),
  );
log(`  all flyout links actually hit-testable: ${allVisible}`);
if (!allVisible)
  problems.push("Masters flyout links are clipped or covered — not actually clickable");
await shot(page, "23b-masters-flyout");
await page.keyboard.press("Escape").catch(() => {});

/* ---------------- 12. Other masters ---------------- */
log("\n=== 12. Other master pages ===");
for (const [slug, name] of [
  ["skills", "24-master-skills"],
  ["projects", "25-master-projects"],
  ["summaries", "26-master-summaries"],
]) {
  await page.goto(`${BASE}/masters/${slug}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  await shot(page, name, { fullPage: true });
}

/* ---------------- 13. Refresh resets data ---------------- */
log("\n=== 13. In-memory reset on refresh ===");
await page.goto(`${BASE}/resumes`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(600);
const beforeReload = await page.locator("tbody tr").count();
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const totalText = await page.locator("nav[aria-label='Pagination']").first().isVisible();
const countText = await page.getByText(/of \d+$/).first().innerText().catch(() => "");
log(`  pagination summary after reload: ${countText}`);
if (!countText.includes("of 11")) {
  problems.push(`after refresh the list should be back to the 11 seeded resumes (saw "${countText}")`);
}

/* ---------------- 14. Keyboard focus ---------------- */
log("\n=== 14. Keyboard focus ===");
await page.keyboard.press("Tab");
await page.keyboard.press("Tab");
const focusRing = await page.evaluate(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const cs = getComputedStyle(el);
  return {
    tag: el.tagName,
    text: (el.textContent || "").trim().slice(0, 40),
    outlineWidth: cs.outlineWidth,
    outlineColor: cs.outlineColor,
  };
});
log(`  focused element: ${JSON.stringify(focusRing)}`);
if (focusRing && focusRing.outlineWidth === "0px") {
  problems.push("focused element has no visible outline");
}

/* ---------------- 15. Responsive ---------------- */
log("\n=== 15. Responsive ===");
for (const [w, h, name] of [
  [1280, 900, "27-responsive-1280"],
  [768, 1024, "28-responsive-768"],
  [390, 844, "29-responsive-390"],
]) {
  await page.setViewportSize({ width: w, height: h });
  await page.goto(`${BASE}/resumes/create`, { waitUntil: "domcontentloaded" });
  await page
    .locator('nav[aria-label="Resume builder progress"]')
    .waitFor({ timeout: 30000 });
  await page.waitForTimeout(400);
  await shot(page, name, { fullPage: true });
  const ov = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  log(`  ${w}w horizontal overflow: ${ov}px`);
  if (ov > 2) problems.push(`horizontal overflow of ${ov}px at ${w}w on the builder`);

  const overlap = await page.evaluate(() => {
    const items = Array.from(
      document.querySelectorAll('nav[aria-label="Resume builder progress"] li'),
    ).map((li) => li.getBoundingClientRect());
    for (let i = 1; i < items.length; i += 1) {
      if (items[i].left < items[i - 1].right - 1) return true;
    }
    return false;
  });
  log(`  ${w}w stepper items overlap: ${overlap}`);
  if (overlap) problems.push(`stepper items overlap at ${w}w`);
}

/* ---------------- report ---------------- */
await browser.close();

log("\n" + "=".repeat(60));
if (notes.length) {
  log("NOTES:");
  notes.forEach((n) => log(`  · ${n}`));
}
if (problems.length === 0) {
  log("✅ ALL CHECKS PASSED");
} else {
  log(`❌ ${problems.length} PROBLEM(S):`);
  problems.forEach((p, i) => log(`  ${i + 1}. ${p}`));
}
log("=".repeat(60));
process.exit(problems.length ? 1 : 0);
