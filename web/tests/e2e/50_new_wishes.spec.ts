import { expect, test, type Browser, type Page } from "@playwright/test";
import { addWishlistItem, createFamily, joinFamily, registerUser } from "./helpers";

async function userId(page: Page): Promise<string> {
  return (await (await page.request.get("/api/auth/me")).json()).id;
}

/** Browsing another list needs a few wishes of one's own. */
async function unlockBrowsing(page: Page) {
  for (const title of ["Chaise", "Bureau", "Lampe de bureau"]) {
    await addWishlistItem(page, { title });
  }
}

async function newPage(browser: Browser) {
  return (await browser.newContext()).newPage();
}

function familyRow(page: Page, name: string) {
  return page.locator('[data-test="browse-card"]').filter({ hasText: name });
}

/** Opens a relative's list and waits until the visit is recorded. */
async function openList(page: Page, ownerId: string) {
  const visited = page.waitForResponse(
    (res) =>
      res.url().endsWith(`/api/wishlists/${ownerId}/visit`) &&
      res.request().method() === "POST",
  );
  await page.goto(`/wishlists/${ownerId}`);
  expect((await visited).status()).toBe(204);
}

test("a relative's new wish is counted on Famille, tagged on their list, then seen", async ({
  browser,
}) => {
  const owner = await newPage(browser);
  const viewer = await newPage(browser);

  await registerUser(owner, "Léa Martin");
  const { inviteCode } = await createFamily(owner, "Famille Nouveautés");
  const older = await addWishlistItem(owner, { title: "Écharpe en laine" });

  await registerUser(viewer, "Paul Martin");
  await joinFamily(viewer, inviteCode);
  await unlockBrowsing(viewer);
  const ownerId = await userId(owner);

  // A wish older than the viewer's arrival is not new to them
  await viewer.goto("/wishlists");
  await expect(familyRow(viewer, "Léa Martin").locator('[data-test="browse-summary"]')).toHaveText(
    "1 envie",
  );

  await openList(viewer, ownerId);
  await expect(viewer.locator('[data-test="item-new"]')).toHaveCount(0);

  const added = await addWishlistItem(owner, { title: "Thermos de randonnée" });

  await viewer.goto("/wishlists");
  await expect(familyRow(viewer, "Léa Martin").locator('[data-test="browse-summary"]')).toHaveText(
    "2 envies · 1 nouvelle",
  );

  await openList(viewer, ownerId);
  const card = (id: string) => viewer.locator(`[data-test="wishlist-item"][data-id="${id}"]`);
  await expect(card(added.id).locator('[data-test="item-new"]')).toHaveText("Nouveau");
  await expect(card(older.id).locator('[data-test="item-new"]')).toHaveCount(0);

  // The detail sheet says so too
  await card(added.id).locator('[data-test="item-open"]').click();
  const sheet = viewer.locator('[data-test="sheet"]');
  await expect(sheet.locator('[data-test="item-detail-new"]')).toHaveText("Nouveau");
  await viewer.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);

  // An offer reloads the list after the visit is recorded: the tag stays
  await card(added.id).locator('[data-test="wishlist-reserve"]').click();
  await expect(card(added.id).locator('[data-test="wishlist-status"]')).toHaveText("Tu l’offres");
  await expect(card(added.id).locator('[data-test="item-new"]')).toHaveText("Nouveau");

  // Back on Famille, the wish has been seen
  await viewer.goto("/wishlists");
  await expect(familyRow(viewer, "Léa Martin").locator('[data-test="browse-summary"]')).toHaveText(
    "2 envies · tu en offres 1",
  );

  // And the next visit shows no tag
  await viewer.goto(`/wishlists/${ownerId}`);
  await expect(card(added.id)).toBeVisible();
  await expect(viewer.locator('[data-test="item-new"]')).toHaveCount(0);

  // The owner's own list never shows the tag
  await owner.goto("/me");
  await expect(owner.locator('[data-test="wishlist-item"]')).toHaveCount(2);
  await expect(owner.locator('[data-test="item-new"]')).toHaveCount(0);
});

test("a list started after the viewer joined shows all its wishes as new", async ({
  browser,
}) => {
  const viewer = await newPage(browser);
  const relative = await newPage(browser);

  await registerUser(viewer, "Inès Bernard");
  const { inviteCode } = await createFamily(viewer, "Famille Arrivée");
  await unlockBrowsing(viewer);

  await registerUser(relative, "Hugo Bernard");
  await joinFamily(relative, inviteCode);
  await addWishlistItem(relative, { title: "Livre de cuisine" });
  await addWishlistItem(relative, { title: "Puzzle 1000 pièces" });

  await viewer.goto("/wishlists");
  await expect(
    familyRow(viewer, "Hugo Bernard").locator('[data-test="browse-summary"]'),
  ).toHaveText("2 envies · 2 nouvelles");

  await openList(viewer, await userId(relative));
  await expect(viewer.locator('[data-test="item-new"]')).toHaveCount(2);
});

test("recording a visit refuses one's own list and a guest", async ({ page, request }) => {
  expect((await request.post("/api/wishlists/anyone/visit")).status()).toBe(401);

  await registerUser(page, "Seule Personne");
  await createFamily(page, "Famille Solo");
  await unlockBrowsing(page);

  const own = await page.request.post(`/api/wishlists/${await userId(page)}/visit`);
  expect(own.status()).toBe(404);
});

test("recording a visit refuses a list from another family", async ({ browser }) => {
  const outsider = await newPage(browser);
  const viewer = await newPage(browser);

  await registerUser(outsider, "Autre Famille");
  await createFamily(outsider, "Famille Voisine");
  await addWishlistItem(outsider, { title: "Vélo" });

  await registerUser(viewer, "Curieux");
  await createFamily(viewer, "Famille Curieuse");
  await unlockBrowsing(viewer);

  const res = await viewer.request.post(`/api/wishlists/${await userId(outsider)}/visit`);
  expect(res.status()).toBe(404);
});
