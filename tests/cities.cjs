const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = new URL(process.env.TEST_URL || "http://127.0.0.1:3039/");
const local = ["127.0.0.1", "localhost"].includes(url.hostname);
(async () => {
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || undefined,
  });
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    permissions: ["geolocation"],
    geolocation: { latitude: 17.331, longitude: 76.83342, accuracy: 10 },
  });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const button = (name, scope = p) =>
    scope.getByRole("button", { name, exact: true }).first();
  const dlg = p.getByRole("dialog");
  const shot = async (name) => {
    await p.waitForTimeout(350);
    await p.screenshot({ path: "test-results/" + name + ".png" });
  };
  const mapSearch = p.getByLabel("Search locations");
  const input = p.getByLabel("Search issues");
  try {
    await p.goto(url.origin + "/?city=bengaluru");
    await p.locator("article").first().waitFor();
    await p.locator(".location").tap();
    await shot("switch");
    await p.locator(".city-options button").last().tap();
    await p
      .getByText("Report local issues and track fixes across Kalaburagi.")
      .waitFor();
    await p.locator(".hero img").evaluate((img) => img.decode());
    await shot("k-mobile");
    for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 935 });
      assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
    }
    await shot("k-desktop");
    await p.goto(url.origin);
    await p.locator(".location").getByText("Kalaburagi").waitFor();
    await p.getByText("Deep pothole near Jagat Circle").waitFor();
    await input.fill("gulbarga fort");
    await p
      .getByRole("option", { name: /Gulbarga Fort/i })
      .first()
      .waitFor();
    await input.press("ArrowDown");
    await input.press("Enter");
    await p
      .locator(".map-focus")
      .getByText(/Gulbarga Fort/)
      .waitFor();
    await mapSearch.fill("Buddh");
    const option = p.getByRole("option", { name: /Buddha Vihar/i }).first();
    await option.waitFor();
    await shot("k-search");
    await option.tap();
    await p
      .locator(".map-focus")
      .getByText(/Buddha Vihar/)
      .waitFor();
    const href = await p.locator(".map-focus a").getAttribute("href");
    assert.equal(
      new URL(href).searchParams.get("query"),
      "17.306933,76.8923215",
    );
    await button("Use my location").click();
    await p.getByText(/Device accuracy/).waitFor();
    await mapSearch.fill("12.9716,77.5946");
    await mapSearch.press("Enter");
    await p.getByText(/within Kalaburagi/).waitFor();
    await mapSearch.fill("jagat");
    await p
      .getByRole("option", { name: /Jagat Circle/ })
      .first()
      .click();
    await button("Report here").click();
    assert.equal(
      await dlg.getByLabel("Street or landmark").inputValue(),
      "Jagat Circle",
    );
    console.log(
      "Switched cities, persisted city, keyboard, touch, GPS and coordinate validation passed",
    );
    if (local) {
      const title = "Kalaburagi street issue " + Date.now();
      await dlg.getByLabel("Issue title").fill(title);
      await dlg
        .getByLabel("Description")
        .fill("Testing the exact location workflow.");
      await button("Submit Report", dlg).click();
      const id = (await p.locator(".code").innerText()).trim().slice(1);
      await button("View Report", dlg).click();
      await dlg.getByText(title).waitFor();
      const data = await (
        await p.request.get(url.origin + "/api/reports")
      ).json();
      const issue = data.reports.find((r) => r.id === id);
      assert.equal(issue.city, "kalaburagi");
      assert.deepEqual(issue.point, [17.3340947, 76.8365386]);
      assert.equal(
        new Set(data.reports.map((r) => r.id)).size,
        data.reports.length,
      );
      const rejected = await p.request.post(url.origin + "/api/reports", {
        data: { action: "pin", id, point: [12.97, 77.59] },
      });
      assert.equal(rejected.status(), 403);
      await button("Close", dlg).click();
      await p.locator(".location").click();
      await p.locator(".city-options button").first().click();
      assert.equal(await p.getByText(title).count(), 0);
      await button("Track Issue").click();
      await dlg.getByLabel("Tracking ID").fill(id);
      await button("Track Issue", dlg).click();
      await dlg.getByText(title).waitFor();
      assert.ok(p.url().includes("city=kalaburagi"));
      console.log(
        "Second city submission, city boundaries, unique IDs and cross-city tracking passed",
      );
    }
    await button("Close", dlg).click();
    await button("Dashboard").click();
    await p.getByText(/Across Kalaburagi/).waitFor();
    await p.goto(url.origin + "/?city=gulbarga");
    await p.locator(".location").getByText("Kalaburagi").waitFor();
    await p.setViewportSize({ width: 390, height: 844 });
    await button("Report an Issue").click();
    await button("Add a map pin").click();
    await mapSearch.fill("budd");
    await p
      .getByRole("option", { name: /Buddha Vihar/ })
      .first()
      .waitFor();
    await shot("k-picker");
    await mapSearch.press("Escape");
    await p.locator(".pin-picker").waitFor();
    await p
      .locator(".pin-picker")
      .getByRole("button", { name: "Google Maps", exact: true })
      .click();
    if (process.env.LIVE_PLACES) {
      await p.getByLabel("Search Google Maps").fill("Gulbarga University");
      await p.locator(".google-result").first().waitFor();
      assert.match(
        await p.locator(".google-result").first().innerText(),
        /Kalaburagi|Gulbarga/i,
      );
      await shot("k-google");
      await button("Use this place").click();
      await p
        .getByRole("link", { name: "View attached Google Maps place" })
        .waitFor();
      console.log("Live Google autocomplete passed");
    }
    await p.goto(url.origin + "/?city=bangalore");
    await input.fill("Cubbon");
    await p
      .getByRole("option", { name: /Cubbon Park/ })
      .first()
      .waitFor();
    assert.equal(
      await p.getByRole("option", { name: /Kalaburagi/ }).count(),
      0,
    );
    assert.deepEqual(errors, []);
    console.log("Dashboard, alias links and city-specific suggestions passed");
  } catch (e) {
    await shot("k-failure");
    console.log(errors);
    throw e;
  } finally {
    await browser.close();
  }
})();
