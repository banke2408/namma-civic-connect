const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const logins = require("./logins.cjs")();
const origin = process.env.TEST_URL || "http://127.0.0.1:3039";
assert.ok(
  ["127.0.0.1", "localhost"].includes(new URL(origin).hostname),
  "Use a local server.",
);
const staff = origin + "/api/staff";
const reports = origin + "/api/reports";
const button = (page, name) => page.getByRole("button", { name, exact: true });
async function post(page, url, data, status = 200) {
  const res = await page.request.post(url, { data });
  const payload = await res.json();
  assert.equal(
    res.status(),
    status,
    data.action + " returned " + res.status() + " " + (payload.error || ""),
  );
  return payload;
}
async function signIn(page, login) {
  await page.goto(origin + "/staff");
  await page.locator("form [name=username]").fill(login.username);
  await page.locator("form [name=password]").fill(login.password);
  await button(page, "Sign in").click();
  await button(page, "Sign out").waitFor();
  const data = await (await page.request.get(staff)).json();
  assert(!JSON.stringify(data).includes('"digest"'));
  return data;
}
(async () => {
  const b = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || undefined,
  });
  const errors = [];
  try {
    const [resident, other, blr, klb, root, officer] = await Promise.all(
      [390, 700, 1340, 950, 1250, 390].map((width) =>
        b.newPage({ viewport: { width, height: 860 } }),
      ),
    );
    for (const p of [resident, other, blr, klb, root, officer]) {
      p.setDefaultTimeout(13000);
      p.on("pageerror", (e) => errors.push(e.message));
    }
    const run = Date.now();
    const create = {
      action: "create",
      title: "Street light damaged " + run,
      description: "The street light has been out for over a week.",
      author: "",
      category: "Streetlights",
      area: "Indiranagar",
      landmark: "Library",
      severity: "High",
    };
    const { newId: id } = await post(resident, reports, create);
    const { newId: second } = await post(other, reports, {
      ...create,
      city: "kalaburagi",
      area: "Jagat",
    });
    await post(other, reports, {
      action: "comment",
      id,
      body: "It is too dark at the bus stop after 7 pm.",
      author: "",
    });
    assert.equal((await other.request.get(staff)).status(), 401);
    await post(other, staff, { action: "analyze", id }, 401);
    await post(
      other,
      staff,
      {
        action: "login",
        ...logins[0],
        password: randomBytes(15).toString("hex"),
      },
      401,
    );
    const city = await signIn(blr, logins[0]);
    const kal = await signIn(klb, logins[1]);
    const both = await signIn(root, logins[2]);
    const work = await signIn(officer, logins[3]);
    assert.equal(city.user.role, "admin");
    assert.equal(kal.user.role, "admin");
    assert.equal(both.user.role, "super");
    assert.equal(work.user.role, "officer");
    assert(city.reports.every((r) => r.city === "bengaluru"));
    assert(kal.reports.every((r) => r.city === "kalaburagi"));
    assert(
      both.reports.some((r) => r.id === id) &&
        both.reports.some((r) => r.id === second),
    );
    assert(!work.reports.some((r) => r.id === id || r.id === second));
    assert.equal(work.team.length, 0);
    assert.equal(await button(officer, "Team").count(), 0);
    assert(
      city.team.every(
        (t) => t.role === "officer" && !t.cities.includes("kalaburagi"),
      ),
    );
    const assigned = work.user.id;
    const assignment = {
      action: "assign",
      id,
      previous: null,
      officer: assigned,
    };
    const progress = {
      action: "status",
      id,
      status: "In Progress",
      note: "Checked the circuit.",
      previous: city.reports.find((r) => r.id === id).history.at(-1).time,
    };
    await post(klb, staff, assignment, 403);
    await post(blr, staff, progress, 403);
    await post(klb, staff, { action: "analyze", id }, 403);
    await post(officer, staff, assignment, 403);
    await post(officer, staff, progress, 403);
    await post(
      blr,
      staff,
      {
        action: "reset",
        member: assigned,
        password: randomBytes(20).toString("hex"),
      },
      403,
    );
    await post(
      blr,
      staff,
      { action: "access", member: assigned, city: "kalaburagi", paused: true },
      403,
    );
    await post(
      blr,
      staff,
      {
        action: "access",
        member: both.user.id,
        city: "bengaluru",
        paused: true,
      },
      403,
    );
    console.log(
      "City boundaries, hidden staff data, unassigned access and privilege checks passed",
    );
    await blr.getByLabel("Search complaints").fill(id);
    await blr.locator(".staff-item").first().click();
    const detail = blr.getByRole("dialog");
    assert.equal(await detail.getByLabel("New status").count(), 0);
    await detail.getByLabel("Assigned officer").selectOption(assigned);
    await button(detail, "Assign officer").click();
    await blr.getByText("Officer assigned").waitFor();
    if (process.env.LIVE_ANALYSIS) {
      await button(detail, "Analyze report").click();
      await detail
        .getByText("Resident feedback · 1 comment")
        .waitFor({ timeout: 28000 });
      console.log("Live Gemini report and comment analysis passed");
    }
    await post(klb, staff, { ...assignment, id: second });
    await officer.reload();
    await officer.getByLabel("Search complaints").fill(id);
    await officer.locator(".staff-item").first().click();
    const report = officer.getByRole("dialog");
    assert.equal(await report.getByLabel("Assigned officer").count(), 0);
    await post(officer, staff, { ...progress, status: "Resolved" }, 400);
    await post(
      officer,
      staff,
      { ...progress, status: "Resolved", proof: "invalid" },
      400,
    );
    await report.getByLabel("Work note").fill(progress.note);
    await button(report, "Post update").click();
    await report
      .locator(".timeline")
      .getByText(progress.note, { exact: false })
      .waitFor();
    await post(officer, staff, progress, 409);
    async function resolve(note) {
      await report.getByLabel("New status").selectOption("Resolved");
      await report.getByLabel("Work note").fill(note);
      assert(await button(report, "Post update").isDisabled());
      await report
        .locator("input[type=file]")
        .setInputFiles("public/sample-1.webp");
      await report.getByAltText("Proof preview").waitFor();
      await button(report, "Post update").click();
      await report
        .locator(".timeline")
        .getByText(note, { exact: false })
        .waitFor();
    }
    await resolve("New light installed.");
    const publicUrl = origin + "/?city=bengaluru&issue=" + id;
    await resident.goto(publicUrl);
    const dlg = resident.getByRole("dialog");
    await dlg
      .getByAltText("Resolution proof")
      .evaluate((image) => image.decode());
    const feed = await (await resident.request.get(reports)).json();
    assert(
      !/"(digest|sessions|accounts|assignments|owners|voters|officer)"/.test(
        JSON.stringify(feed),
      ),
    );
    const resolvedAt = feed.reports
      .find((r) => r.id === id)
      .history.at(-1).time;
    await post(other, reports, { action: "verify", id, resolvedAt }, 403);
    await post(
      other,
      reports,
      { action: "reopen", id, resolvedAt, note: "Should fail" },
      403,
    );
    await button(dlg, "Still a problem").click();
    await dlg
      .getByLabel("What still needs work?")
      .fill("Light still flickers.");
    await button(dlg, "Reopen issue").click();
    await dlg.locator(".status").getByText("Open").waitFor();
    await officer.reload();
    await officer.getByLabel("Search complaints").fill(id);
    await officer.locator(".staff-item").first().click();
    await resolve("Tested and replaced faulty wiring.");
    await post(resident, reports, { action: "verify", id, resolvedAt }, 403);
    await resident.reload();
    await button(dlg, "Verify resolution").click();
    await dlg.getByText("Verified by the reporter").waitFor();
    assert.equal(await dlg.getByAltText("Resolution proof").count(), 2);
    assert.equal(await resident.evaluate(() => document.body.scrollWidth), 390);
    console.log(
      "Assignment, work notes, required photo, proof history, reopening and verification passed",
    );
    const pause = {
      action: "access",
      member: assigned,
      city: "bengaluru",
      paused: true,
    };
    try {
      await post(blr, staff, pause);
      const after = await (await officer.request.get(staff)).json();
      assert(
        after.reports.some((r) => r.id === second) &&
          !after.reports.some((r) => r.id === id),
      );
      await post(officer, staff, progress, 403);
      await post(blr, staff, assignment, 403);
    } finally {
      await post(blr, staff, { ...pause, paused: false });
    }
    const fresh = {
      action: "create",
      name: "QA officer",
      username: "local" + run,
      password: randomBytes(16).toString("hex"),
      role: "officer",
      city: "bengaluru",
    };
    await post(blr, staff, { ...fresh, city: "kalaburagi" }, 403);
    await post(blr, staff, { ...fresh, role: "admin" }, 403);
    await post(blr, staff, fresh);
    const added = await signIn(other, fresh);
    assert.deepEqual(added.user.cities, ["bengaluru"]);
    await post(other, staff, {
      action: "password",
      current: fresh.password,
      password: randomBytes(18).toString("hex"),
    });
    assert.equal((await other.request.get(staff)).status(), 401);
    await post(
      other,
      staff,
      { action: "login", username: fresh.username, password: fresh.password },
      401,
    );
    const replacement = randomBytes(16).toString("hex");
    await post(root, staff, {
      action: "reset",
      member: added.user.id,
      password: replacement,
    });
    await post(other, staff, {
      action: "login",
      username: fresh.username,
      password: replacement,
    });
    await post(blr, staff, { ...pause, member: added.user.id });
    assert.equal((await other.request.get(staff)).status(), 401);
    for (const p of [blr, klb, root, officer]) {
      await post(p, staff, { action: "logout" });
      assert.equal((await p.request.get(staff)).status(), 401);
    }
    assert.deepEqual(errors, []);
    console.log(
      "Suspension, city isolation, officer creation, password changes, super admin reset and session revocation passed",
    );
  } finally {
    await b.close();
  }
})();
