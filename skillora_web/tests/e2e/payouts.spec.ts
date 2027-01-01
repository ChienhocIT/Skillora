/** Earnings and payout screens for instructors and admins, with the backend mocked. */
import { expect, test, type Page } from "@playwright/test";

const ok = (data: unknown) => ({ contentType: "application/json", body: JSON.stringify({ success: true, data }) });
const pageOf = (content: unknown[]) => ({
  content, page: 0, size: 20, totalElements: content.length, totalPages: 1, first: true, last: true,
});

async function signIn(page: Page, role: "INSTRUCTOR" | "ADMIN") {
  await page.context().addCookies([{
    name: "skillora_user",
    value: encodeURIComponent(JSON.stringify({ roles: [role] })),
    domain: "127.0.0.1",
    path: "/",
  }]);
  await page.route("**/api/backend/auth/me", (route) =>
    route.fulfill(ok({ id: 1, fullName: "Test User", email: "test@skillora.dev", roles: [role], emailVerified: true })));
}

const sale = {
  id: 1, type: "SALE", courseTitle: "Spring Boot", currency: "VND", grossAmount: 500000, platformFee: 150000,
  gatewayFee: 0, taxAmount: 0, netAmount: 350000, platformFeePercent: 30, availableAt: "2026-11-20T10:00:00",
  payoutId: 3, createdAt: "2026-11-13T10:00:00",
};
const refund = {
  ...sale, id: 2, type: "REFUND", grossAmount: -500000, platformFee: -150000, netAmount: -350000, payoutId: null,
  availableAt: "2026-12-02T10:00:00", createdAt: "2026-12-02T10:00:00",
};
const payout = { id: 3, periodStart: "2026-11-01", amount: 350000, currency: "VND", createdAt: "2026-12-01T00:10:00" };

test("instructor sees the balance, a debt after a refund, and adds an account", async ({ page }) => {
  await signIn(page, "INSTRUCTOR");
  let account: Record<string, string> | null = null;
  await page.route("**/api/backend/instructors/me/earnings", (route) => route.fulfill(ok({
    balances: [{ currency: "VND", inRefundWindow: 0, ready: -350000, beingPaid: 0, paid: 350000 }],
    platformFeePercent: 30, gatewayFeePercent: 0, taxPercent: 0, refundWindowDays: 7, nextClosingDate: "2027-01-01",
    payoutAccount: account
      ? { bankName: account.bankName, accountEnding: "2222", accountHolder: account.accountHolder, updatedAt: "2026-12-03T10:00:00" }
      : null,
  })));
  await page.route("**/api/backend/instructors/me/earnings/entries**", (route) => route.fulfill(ok(pageOf([refund, sale]))));
  await page.route("**/api/backend/instructors/me/payouts**", (route) => route.fulfill(ok(pageOf([
    { ...payout, status: "PAID", transferReference: "FT-1", paidAt: "2026-12-02T09:00:00" },
  ]))));
  await page.route("**/api/backend/instructors/me/payout-account", (route) => {
    account = route.request().postDataJSON();
    return route.fulfill(ok({}));
  });

  await page.goto("/instructor/earnings");
  await expect(page.getByText("Skillora keeps 30% of the price a learner paid. The rest is yours, paid once a month.")).toBeVisible();
  await expect(page.getByText(/We take 350\.000.₫ off your next sales/)).toBeVisible();
  await expect(page.getByText("This month closes on 1 January 2027")).toBeVisible();
  const returned = page.getByRole("row", { name: /Refund/ });
  await expect(returned.getByText("-350.000 ₫")).toBeVisible();
  await expect(returned.getByText("For the next payout")).toBeVisible();
  await expect(page.getByText("In payout #3")).toBeVisible();

  await page.getByRole("button", { name: "Add account" }).click();
  await page.getByLabel("Bank or wallet").fill("Test Bank");
  await page.getByLabel("Account number").fill("12-34");
  await page.getByLabel("Account holder").fill("LAN TEST");
  await page.getByRole("button", { name: "Save account" }).click();
  // The browser refuses the number, so nothing is sent.
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(account).toBeNull();
  await page.getByLabel("Account number").fill("0000 1111 2222");
  await page.getByRole("button", { name: "Save account" }).click();
  await expect(page.getByText("Test Bank, account ending in 2222, held by LAN TEST")).toBeVisible();
  expect(account).toEqual({ bankName: "Test Bank", accountNumber: "0000 1111 2222", accountHolder: "LAN TEST" });

  await page.getByRole("tab", { name: "Payouts" }).click();
  await expect(page.getByRole("row", { name: /November 2026/ }).getByText(/reference FT-1/)).toBeVisible();
});

test("admin approves a payout, returns a failed transfer and records the money as sent", async ({ page }) => {
  await signIn(page, "ADMIN");
  let status = "PENDING";
  const sent: unknown[] = [];
  const lan = {
    payout, instructorId: 7, instructorName: "Lan Pham", instructorEmail: "lan@skillora.dev", accountStatus: "ACTIVE",
    reviewStatus: "APPROVED", payee: { bankName: "Test Bank", accountNumber: "000011112222", accountHolder: "LAN TEST" },
    payeeUpdatedAt: "2026-12-01T08:00:00",
  };
  const minh = { ...lan, payout: { ...payout, id: 4, status: "PENDING" }, instructorName: "Minh Vo", reviewStatus: "SUSPENDED", payee: null };
  await page.route("**/api/backend/admin/payouts**", (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() === "PATCH") {
      const step = url.pathname.split("/").pop()!;
      sent.push([step, route.request().postDataJSON()]);
      status = { approve: "APPROVED", return: "PENDING", complete: "PAID" }[step]!;
      return route.fulfill(ok({}));
    }
    const wanted = url.searchParams.get("status");
    return route.fulfill(ok(pageOf([
      ...(wanted === status ? [{ ...lan, payout: { ...payout, status, transferReference: "FT-9", paidAt: "2026-12-05T09:00:00" } }] : []),
      ...(wanted === "PENDING" ? [minh] : []),
    ])));
  });
  await page.route("**/api/backend/admin/payouts/3/entries**", (route) => route.fulfill(ok(pageOf([sale]))));
  await page.route("**/api/backend/admin/payouts/report", (route) => route.fulfill(ok([{
    currency: "VND", gross: 500000, platformFee: 150000, gatewayFee: 0, tax: 0, instructorShare: 350000, notClosed: 0,
    pending: 350000, approved: 0, paid: 0, orderDifference: 20000, payoutDifference: 0,
  }])));

  await page.goto("/admin/payouts");
  await expect(page.getByText(/The VND books do not agree/)).toBeVisible();
  const row = page.getByRole("row", { name: /Lan Pham/ });
  const blocked = page.getByRole("row", { name: /Minh Vo/ });
  await expect(blocked.getByText("This account is suspended")).toBeVisible();
  await expect(blocked.getByRole("button", { name: "Approve" })).toBeDisabled();
  await row.getByRole("button", { name: "See the sales" }).click();
  await expect(page.getByRole("dialog").getByText("Spring Boot")).toBeVisible();
  await page.keyboard.press("Escape");

  const approve = async () => {
    await row.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByText(/The money goes to Test Bank 000011112222, LAN TEST/)).toBeVisible();
    await page.getByRole("button", { name: "Approve payout" }).click();
    await expect(row).toHaveCount(0);
    await page.getByRole("tab", { name: "To send" }).click();
  };
  await approve();
  await row.getByRole("button", { name: "Not sent" }).click();
  await page.getByLabel("Why did the transfer fail?").fill("Wrong number");
  await page.getByRole("button", { name: "Back to review" }).click();
  await page.getByRole("tab", { name: "To review" }).click();
  await approve();
  await row.getByRole("button", { name: "Record as paid" }).click();
  await page.getByLabel("Transfer reference").fill("FT-9");
  await page.getByRole("button", { name: "Save reference" }).click();
  await page.getByRole("tab", { name: "Paid" }).click();
  await expect(row.getByText(/reference FT-9/)).toBeVisible();
  expect(sent).toEqual([
    ["approve", null], ["return", { reason: "Wrong number" }], ["approve", null], ["complete", { reference: "FT-9" }],
  ]);
});
