const { test, expect } = require("playwright/test");

const fixture = "/e2e/responsive/index.html";

async function fitsViewport(locator, page) {
  await expect(locator).toBeVisible();
  await expect.poll(async () => {
    const box = await locator.boundingBox();
    const viewport = page.viewportSize();
    return Boolean(box && box.x >= -1 && box.y >= -1 && box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1);
  }).toBe(true);
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.y).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
}

async function noDocumentOverflow(page) {
  const size = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }));
  expect(size.width).toBeLessThanOrEqual(page.viewportSize().width + 1);
  expect(size.height).toBeLessThanOrEqual(page.viewportSize().height + 1);
}

test("chat fills the viewport and keeps long messages and Send usable", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${fixture}?longTitle=1`);
  const editor = page.getByRole("textbox", { name: /^Message #/ });
  await fitsViewport(editor, page);
  await fitsViewport(page.getByRole("button", { name: "Send message", exact: true }), page);
  const fileButton = await page.getByRole("button", { name: "Add file", exact: true }).boundingBox();
  const sendButton = await page.getByRole("button", { name: "Send message", exact: true }).boundingBox();
  expect(Math.abs(fileButton.y - sendButton.y)).toBeLessThanOrEqual(2);
  await noDocumentOverflow(page);
  const composerBox = await page.locator("footer.composer").boundingBox();
  // An accidentally visible rail must not take a second grid row on tablets.
  expect(composerBox.y + composerBox.height).toBeGreaterThan(page.viewportSize().height - 24);
  const log = page.getByRole("log");
  expect(await log.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  await expect(log.getByText("Try sending a message, opening settings, or switching to the voice room.", { exact: true })).toBeInViewport();
  await editor.fill("Responsive message submission");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(log.getByText("Responsive message submission", { exact: true })).toBeVisible();
  await expect(editor).toBeEmpty();
  expect(errors).toEqual([]);
});

test("navigation and channel action menus remain usable on touch screens", async ({ page }) => {
  test.skip(page.viewportSize().width > 1024, "The permanent desktop sidebar is covered by the chat layout test.");
  await page.goto(fixture);
  const mobile = page.viewportSize().width < 768;
  const sidebar = page.locator("#mosh-navigation");
  if (mobile) await page.getByRole("button", { name: "Open navigation", exact: true }).click();
  await fitsViewport(sidebar, page);
  const actions = sidebar.getByRole("button", { name: "Channel actions", exact: true }).first();
  await actions.click();
  await fitsViewport(page.getByRole("menu", { name: "Channel actions", exact: true }), page);
  await expect(page.getByRole("menuitem", { name: "Mark As Read", exact: true })).toBeFocused();
  await page.getByRole("menuitem", { name: "Notification Settings", exact: true }).click();
  await fitsViewport(page.getByRole("menu", { name: "Channel notification settings", exact: true }), page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(actions).toBeFocused();
  const channel = sidebar.getByRole("button", { name: "design Shared workspace discussions and updates", exact: true });
  await channel.click();
  if (mobile) await expect(sidebar).toHaveAttribute("inert", "");
  await fitsViewport(page.getByRole("button", { name: "Send message", exact: true }), page);
});

test("message actions stay inside the viewport on touch screens", async ({ page }) => {
  test.skip(page.viewportSize().width > 1024, "The compact menu is checked across touch widths.");
  await page.goto(fixture);
  await page.getByRole("button", { name: "More actions for message from Priya Raman", exact: true }).click();
  const menu = page.getByRole("menu", { name: "Message actions for Priya Raman", exact: true });
  await fitsViewport(menu, page);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
});

test("settings sections and long member names remain reachable", async ({ page }) => {
  test.skip(![320, 768, 1440, 844].includes(page.viewportSize().width), "Representative phone, tablet, desktop and landscape sizes.");
  await page.goto(`${fixture}?dialog=settings`);
  const dialog = page.getByRole("dialog");
  await fitsViewport(dialog, page);
  for (const [value, label] of [["channels", "Channels"], ["members", "Members"], ["roles", "Roles"], ["admin", "Admin"]]) {
    if (page.viewportSize().width < 768) {
      await page.getByRole("combobox", { name: "Room settings section" }).selectOption(value);
    } else {
      await page.getByRole("button", { name: new RegExp(`^${label}`) }).click();
    }
    await noDocumentOverflow(page);
    const overflow = await dialog.evaluate((element) => [...element.querySelectorAll("input, select, textarea")].filter((control) => {
      const box = control.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && (box.left < -1 || box.right > innerWidth + 1);
    }).map((control) => control.getAttribute("aria-label") || control.name || control.tagName));
    expect(overflow).toEqual([]);
    await fitsViewport(page.getByRole("button", { name: "Close management" }), page);
  }
});

test("voice settings and channel creation fit short and narrow screens", async ({ page }) => {
  test.skip(![320, 390, 768, 844, 1440].includes(page.viewportSize().width), "Representative dialog sizes.");
  await page.goto(`${fixture}?dialog=voice-settings`);
  await fitsViewport(page.getByRole("dialog", { name: "Voice settings" }), page);
  await page.getByRole("tab", { name: "Advanced", exact: true }).click();
  await fitsViewport(page.getByRole("button", { name: "Close voice settings" }), page);
  await noDocumentOverflow(page);
  await page.goto(`${fixture}?dialog=create`);
  await fitsViewport(page.getByRole("dialog"), page);
  await fitsViewport(page.getByRole("dialog").getByRole("button", { name: "Create channel", exact: true }), page);
});

test("voice controls and participants remain visible", async ({ page }) => {
  await page.goto(`${fixture}?surface=voice`);
  await fitsViewport(page.getByRole("button", { name: "Leave voice room", exact: true }), page);
  await noDocumentOverflow(page);
  const stage = page.locator('section[aria-labelledby="active-room-heading"]');
  expect(await stage.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
});

test("the composer follows a reduced visual viewport", async ({ page }) => {
  test.skip(page.viewportSize().width !== 390, "One phone viewport verifies the shared viewport hook.");
  await page.goto(fixture);
  await page.getByRole("textbox", { name: "Message #general" }).focus();
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport, "height", { configurable: true, value: 340 });
    window.visualViewport.dispatchEvent(new Event("resize"));
  });
  await expect.poll(async () => (await page.getByRole("button", { name: "Send message", exact: true }).boundingBox()).y).toBeLessThan(340);
  const send = await page.getByRole("button", { name: "Send message", exact: true }).boundingBox();
  expect(send.y + send.height).toBeLessThanOrEqual(341);
  const log = page.getByRole("log");
  await expect.poll(() => log.evaluate((element) => element.scrollHeight - element.scrollTop - element.clientHeight)).toBeLessThanOrEqual(1);
  await expect(log.getByText("Try sending a message, opening settings, or switching to the voice room.", { exact: true })).toBeInViewport({ ratio: 0.5 });
  // Resizing must not pull someone out of the older messages they are reading.
  await log.hover();
  await page.mouse.wheel(0, -5000);
  await expect.poll(() => log.evaluate((element) => element.scrollTop)).toBe(0);
  await page.evaluate(() => {
    Object.defineProperty(window.visualViewport, "height", { configurable: true, value: 420 });
    window.visualViewport.dispatchEvent(new Event("resize"));
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  expect(await log.evaluate((element) => element.scrollTop)).toBe(0);
});

test("thread replies and the full attachment picker fit compact screens", async ({ page }) => {
  test.skip(![320, 390, 768, 844, 1440].includes(page.viewportSize().width), "Representative overlay sizes.");
  await page.goto(fixture);
  if (page.viewportSize().width < 768) {
    const history = page.locator(".conversation-history > summary");
    await history.click();
    await page.getByRole("button", { name: "History options", exact: true }).click();
    const cursor = page.getByRole("textbox", { name: "History cursor", exact: true });
    await cursor.fill("SavedHistoryPosition".repeat(8));
    await fitsViewport(cursor, page);
    await noDocumentOverflow(page);
    await history.click();
  }
  await page.getByRole("button", { name: "Add file", exact: true }).click();
  await fitsViewport(page.getByRole("menu", { name: "File options" }), page);
  await page.getByRole("menuitem", { name: /Share from Google Drive/ }).click();
  const picker = page.getByRole("dialog", { name: "Share from Google Drive", exact: true });
  await fitsViewport(picker, page);
  await picker.getByRole("treeitem", { name: /^Select Responsive-layout-review/ }).click();
  await fitsViewport(picker.getByRole("button", { name: /^Add Responsive-layout-review/ }), page);
  await picker.getByRole("button", { name: "Close file picker" }).click();
  if (page.viewportSize().width < 768) await page.locator(".channel-threads > summary").click();
  await page.getByRole("button", { name: /^Open thread Responsive layout review/ }).click();
  if (page.viewportSize().width < 768 || page.viewportSize().height <= 500) {
    await expect.poll(async () => {
      const chat = await page.locator(".message-feed").boundingBox();
      const header = await page.locator(".message-feed > header").boundingBox();
      const panel = await page.locator(".thread-panel").boundingBox();
      return panel.height >= chat.height - header.height - 2;
    }).toBe(true);
  }
  await fitsViewport(page.getByRole("button", { name: "Close thread", exact: true }), page);
  const reply = page.getByRole("textbox", { name: "Thread reply", exact: true });
  await reply.scrollIntoViewIfNeeded();
  await fitsViewport(reply, page);
  await noDocumentOverflow(page);
  await page.getByRole("button", { name: "Open source message", exact: true }).click();
  await expect(page.locator(".thread-panel")).toHaveCount(0);
  const source = page.locator("#message-welcome");
  await expect(source).toBeFocused();
  await expect(source).toBeInViewport();
  const log = page.getByRole("log");
  if (await log.evaluate((element) => element.scrollHeight - element.clientHeight > 40)) {
    await expect.poll(() => log.evaluate((element) => element.scrollHeight - element.scrollTop - element.clientHeight)).toBeGreaterThan(40);
  }
});
