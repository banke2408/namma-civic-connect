const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const origin = process.env.TEST_URL || "http://127.0.0.1:3039";
assert.ok(
  ["127.0.0.1", "localhost"].includes(new URL(origin).hostname),
  "This test writes sample data. Use a local server.",
);
(async () => {
  const b = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || undefined,
    headless: true,
  });
  const p = await b.newPage({ viewport: { width: 1366, height: 850 } });
  const other = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  const title = "Broken light near library " + Date.now();
  for (const page of [p, other]) {
    page.setDefaultTimeout(12000);
    page.on("pageerror", (e) => errors.push(e.message));
  }
  try {
    const button = (page, name) =>
      page.getByRole("button", { name, exact: true }).first();
    const dlg = p.getByRole("dialog");
    const press = (n) => button(p, n).click();
    const close = async () => {
      await button(dlg, "Close").click();
      await dlg.waitFor({ state: "hidden" });
    };
    await p.goto(origin);
    await p.locator("article").first().waitFor();
    await press("Report an Issue");
    await dlg.getByLabel("Category").selectOption("Streetlights");
    await dlg.getByLabel("Severity").selectOption("High");
    await dlg.getByLabel("Issue title").fill(title);
    await dlg
      .getByLabel("Description")
      .fill("The light outside the library has been out for a week.");
    await dlg.getByLabel("Ward or area").fill("Indiranagar");

    await dlg.locator("[type=file]").setInputFiles("public/sample-2.webp");
    await dlg.getByAltText("Attachment").waitFor();
    await dlg.getByText("Add a map pin", { exact: false }).click();
    const picker = p.getByRole("dialog", { name: "Pin the issue location" });
    const pinField = picker.getByLabel("Search locations");
    await pinField.fill("28.6139, 77.2090");
    await pinField.press("Enter");
    await picker.getByText("Enter latitude", { exact: false }).waitFor();
    await pinField.fill(
      "https://www.google.com/maps/place/X/@12.987,77.588,17z/data=!3d12.9771234!4d77.6335678",
    );
    await pinField.press("Enter");
    await picker.getByText("12.9771234, 77.6335678", { exact: true }).waitFor();
    await picker
      .locator(".leaflet-container")
      .click({ position: { x: 190, y: 122 } });
    const chosen = await picker.locator(".pin-info strong").innerText();
    assert.notEqual(chosen, "12.9771234, 77.6335678");
    await button(picker, "Use this pin").click();
    await dlg.getByText("Remove pin").waitFor();
    await dlg.getByLabel("Street or landmark").fill("Library Street");
    await button(dlg, "Submit Report").click();
    const id = (await p.locator(".code").innerText()).trim();
    assert.match(id, /^#CIV-\d{4}-\d{4,}$/);
    console.log("Anonymous report, attached photo, map and ID passed");
    await press("View Report");
    await dlg.getByText("Reported by Anonymous", { exact: false }).waitFor();
    await dlg.locator("img").evaluate((img) => img.decode());
    const original = await dlg.getByText(chosen).first().innerText();
    assert.equal(original.trim(), chosen);
    await button(dlg, "Adjust pin").click();
    await pinField.fill("12.9789876,77.6405432");
    await pinField.press("Enter");
    await button(picker, "Use this pin").click();
    await dlg.getByText("The reporter updated the map pin.").waitFor();
    await dlg.getByLabel("Update status").selectOption("In Progress");
    await dlg.getByLabel("Public update").fill("Repair underway");
    await button(dlg, "Update Status").click();
    await dlg.getByText("Repair underway").waitFor();
    await other.goto(p.url());
    await other.getByRole("dialog").getByText(title).waitFor();
    assert.equal(await other.locator(".update").count(), 0);
    assert.equal(
      new URL(
        await other
          .getByRole("link", { name: "Open in Google Maps" })
          .getAttribute("href"),
      ).searchParams.get("query"),
      "12.9789876,77.6405432",
    );
    assert.equal(
      (
        await other.request.post(origin + "/api/reports", {
          data: { action: "pin", id: id.slice(1), point: [12.99, 77.61] },
        })
      ).status(),
      403,
    );
    console.log(
      "Exact pin correction, coordinate persistence and ownership passed",
    );
    assert.equal(
      (
        await other.request.post(origin + "/api/reports", {
          data: {
            action: "update",
            id: id.slice(1),
            status: "Resolved",
            note: "Test",
          },
        })
      ).status(),
      403,
    );
    const second = other.getByRole("dialog");
    await button(second, "Upvote").click();
    await button(second, "Remove upvote").waitFor();
    await second.getByLabel("Comment", { exact: true }).fill("Thank you!");
    await button(second, "Post comment").click();
    await second.getByText("Thank you!").waitFor();
    await button(second, "Save issue").click();
    await button(second, "Close").click();
    await button(other, "My Reports").click();
    await button(other, "Saved").click();
    await other.getByText(title).waitFor();
    assert.equal(await other.evaluate(() => document.body.scrollWidth), 390);
    console.log(
      "Separate resident, permissions, vote, comment and mobile bookmarks passed",
    );
    await p.reload();
    await dlg.getByText("Thank you!").waitFor();
    await dlg.getByLabel("Update status").selectOption("Resolved");
    await button(dlg, "Update Status").click();
    await dlg.locator(".status").getByText("Resolved").waitFor();
    await close();
    await press("Track Issue");
    await dlg.getByLabel("Tracking ID").fill(id);
    await button(dlg, "Track Issue").click();
    await dlg.getByText(title).waitFor();
    await close();
    await p.getByLabel("Search issues").fill(id);
    assert.equal(await p.locator("article").count(), 1);
    await press("Filters");
    await dlg.getByLabel("Status").selectOption("Open");
    await press("Apply Filters");
    await p.getByText("No matching issues").waitFor();
    await press("Clear search and filters");
    await press("Map");
    await p.locator(".area-marker,.leaflet-marker-icon").first().waitFor();
    await press("Dashboard");
    await p.getByText("Issues by Category").waitFor();
    await press("My Reports");
    await p.getByText(title).waitFor();
    await press("Ask Namma AI");
    await p.getByLabel("Message Namma AI").fill(id);
    await press("Send question");
    await p
      .locator(".model")
      .last()
      .getByText("is Resolved", { exact: false })
      .waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Resolution, tracking, filters, map, dashboard, My Reports and assistant ID lookup passed",
    );
  } catch (e) {
    for (const [i, page] of [p, other].entries())
      await page.screenshot({ path: "test-results/failure-" + i + ".png" });
    console.error(errors);
    throw e;
  } finally {
    await b.close();
  }
})();
