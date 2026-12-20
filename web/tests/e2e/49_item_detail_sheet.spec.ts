import { expect, test, type Browser, type Page } from "@playwright/test";
import { addWishlistItem, createFamily, joinFamily, registerUser } from "./helpers";

const PRODUCT_URL = "https://shop.example/theiere";
const LONG_NOTE = "Celle en fonte noire.\nPas la rouge, elle est trop grande.\nLe modèle 1 litre ira très bien.";

function newsChecked(page: Page) {
  return page.waitForResponse(
    (res) => res.url().includes("/api/news/seen") && res.request().method() === "GET",
  );
}

async function userId(page: Page): Promise<string> {
  return (await (await page.request.get("/api/auth/me")).json()).id;
}

async function viewerOnOwnersList(browser: Browser, familyName: string) {
  const owner = await (await browser.newContext()).newPage();
  const viewer = await (await browser.newContext()).newPage();

  await registerUser(owner, "Odile");
  const { inviteCode } = await createFamily(owner, familyName);
  const wish = await addWishlistItem(owner, {
    title: "Théière en fonte",
    price: 42,
    url: PRODUCT_URL,
    notes: LONG_NOTE,
  });

  await registerUser(viewer, "Victor");
  await joinFamily(viewer, inviteCode);

  await viewer.goto(`/wishlists/${await userId(owner)}`);
  const row = viewer.locator(`[data-test="wishlist-item"][data-id="${wish.id}"]`);
  return { viewer, row };
}

test("tapping a wish opens its details, and offering from there updates the row", async ({
  browser,
}) => {
  const { viewer, row } = await viewerOnOwnersList(browser, "Detail Family");

  await row.locator('[data-test="item-open"]').click();

  const sheet = viewer.locator('[data-test="sheet"]');
  await expect(sheet).toContainText("Théière en fonte");
  await expect(sheet.locator('[data-test="item-detail-price"]')).toHaveText(/42,00\s€/);
  await expect(sheet.locator('[data-test="item-detail-notes"]')).toHaveText(LONG_NOTE);
  await expect(sheet.locator('[data-test="item-detail-link"]')).toHaveAttribute(
    "href",
    PRODUCT_URL,
  );

  await sheet.locator('[data-test="item-detail-reserve"]').click();

  await expect(sheet).toHaveCount(0);
  await expect(row.locator('[data-test="wishlist-status"]')).toHaveText("Tu l’offres");
});

test("a mistaken offer is undone from its toast", async ({ browser }) => {
  const { viewer, row } = await viewerOnOwnersList(browser, "Undo Family");

  await row.locator('[data-test="wishlist-reserve"]').click();
  await expect(row.locator('[data-test="wishlist-status"]')).toHaveText("Tu l’offres");

  const toast = viewer.locator('[data-test="toast"]').filter({ hasText: "Théière en fonte" });
  await toast.locator('[data-test="toast-action"]').click();

  await expect(row.locator('[data-test="wishlist-reserve"]')).toBeVisible();
  await expect(toast).toHaveCount(0);
});

test("a brand-new account is not greeted with past news", async ({ page }) => {
  const checked = newsChecked(page);
  await registerUser(page);
  await checked;

  await expect(page.locator('[data-test="news-entry"]')).toHaveCount(0);
});

test("news unseen since the last visit shows once, then stays closed", async ({ page }) => {
  await registerUser(page);

  let closed = false;
  await page.route("**/api/news/seen", async (route) => {
    if (route.request().method() === "POST") {
      closed = true;
      return route.continue();
    }
    if (closed) return route.continue();
    return route.fulfill({ json: { seenUntil: "2026-01-01T00:00:00.000Z" } });
  });

  await page.reload();
  const sheet = page.locator('[data-test="sheet"]');
  await expect(sheet.locator('[data-test="news-lead"]')).toBeVisible();
  await expect(sheet.locator('[data-test="news-entry"]').first()).toContainText(
    "Les nouvelles envies se repèrent",
  );

  await sheet.locator('[data-test="news-close"]').click();
  await expect(sheet).toHaveCount(0);
  expect(closed).toBe(true);

  const checkedAgain = newsChecked(page);
  await page.reload();
  await checkedAgain;
  await expect(page.locator('[data-test="news-entry"]')).toHaveCount(0);
});

test("the account menu reads the latest news again", async ({ page }) => {
  await registerUser(page);

  await page.locator('[data-test="account-open"]:visible').first().click();
  await page.click('[data-test="account-news"]');

  const sheet = page.locator('[data-test="sheet"]');
  await expect(sheet.locator('[data-test="news-entry"]').first()).toContainText(
    "Les nouvelles envies se repèrent",
  );
  await expect(sheet.locator('[data-test="news-lead"]')).toHaveCount(0);
});
