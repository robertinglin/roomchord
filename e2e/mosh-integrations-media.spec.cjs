const { test, expect, findFrame, openChannel } = require("./fixtures/mosh.cjs");

async function openManagement(page, tab) {
  const frame = await findFrame(page);
  await frame.getByRole("button", { name: "Manage", exact: true }).click();
  await expect(frame.getByRole("dialog", { name: "Manage" })).toBeVisible();
  await frame.getByRole("button", { name: new RegExp(`^${tab}`) }).click();
  return frame;
}

test.describe("Mosh integrations", () => {
  test("keeps integration secrets private through the real management surface", async ({ mosh }) => {
    const frame = await openManagement(mosh.pages.admin, "Integrations");
    const unavailable = frame.getByRole("region", { name: "Integrations unavailable" });
    await expect(unavailable).toHaveCount(0);

    const integrationId = `e2e-integration-${Date.now()}`;
    const displayName = "E2E encrypted integration";
    await frame.getByLabel("Integration ID").fill(integrationId);
    await frame.getByLabel("Integration display name").fill(displayName);
    await frame.getByRole("button", { name: "Create identity and install" }).click();
    const installation = frame.getByRole("button", { name: `Select ${displayName}` });
    await expect(installation).toBeVisible();
    await installation.click();

    const secret = `e2e-private-${Date.now()}`;
    await frame.getByLabel("Secret name").fill("api-key");
    await frame.getByLabel("Secret value").fill(secret);
    await frame.getByRole("button", { name: "Store secret" }).click();
    await expect(frame.getByLabel("Secret name")).toHaveValue("");
    await expect(frame.getByLabel("Secret value")).toHaveValue("");
    await expect(frame.locator("body")).not.toContainText(secret);
  });

});
