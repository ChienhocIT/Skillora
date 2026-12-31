/** Refund screens for learners and admins, with the backend mocked. */
import { expect, test, type Page } from "@playwright/test";

const ok = (data: unknown) => ({ contentType: "application/json", body: JSON.stringify({ success: true, data }) });
const pageOf = (content: unknown[]) => ({
  content, page: 0, size: 20, totalElements: content.length, totalPages: 1, first: true, last: true,
});

async function signIn(page: Page, role: "STUDENT" | "ADMIN") {
  await page.context().addCookies([{
    name: "skillora_user",
    value: encodeURIComponent(JSON.stringify({ roles: [role] })),
    domain: "127.0.0.1",
    path: "/",
  }]);
  await page.route("**/api/backend/auth/me", (route) =>
    route.fulfill(ok({ id: 1, fullName: "Test User", email: "test@skillora.dev", roles: [role], emailVerified: true })));
}

const lateRefund = {
  id: 5, orderId: 77, reason: "PAID_AFTER_CLOSED", status: "APPROVED", amount: 890000, currency: "VND",
  createdAt: "2026-12-30T10:00:00",
};
const closedOrder = { id: 77, status: "CANCELLED", totalAmount: 890000, currency: "VND", items: [] };

test("late payment is never reported as failed", async ({ page }) => {
  await signIn(page, "STUDENT");
  let refunds: unknown[] = [];
  await page.route("**/api/backend/orders/77", (route) => route.fulfill(ok({ ...closedOrder, refunds })));

  // The browser can come back before the gateway's own confirmation.
  await page.goto("/payment/result?gateway=MOMO&orderId=77&status=PAID&code=0");
  await expect(page.getByRole("heading", { name: "Checking Your Payment" })).toBeVisible();
  refunds = [lateRefund];
  await expect(page.getByRole("heading", { name: "We Received Your Payment" })).toBeVisible();
  await expect(page.getByText(/We will return 890\.000/)).toBeVisible();
  await expect(page.getByText("Payment Failed")).toHaveCount(0);

  await page.goto("/orders/77");
  await expect(page.getByText(/Your money arrived after this order had closed/)).toBeVisible();
});

test("paying twice confirms the order and mentions the extra money", async ({ page }) => {
  await signIn(page, "STUDENT");
  await page.route("**/api/backend/orders/77", (route) => route.fulfill(ok({
    ...closedOrder, status: "PAID", refunds: [{ ...lateRefund, reason: "DUPLICATE_PAYMENT" }],
  })));
  await page.goto("/payment/result?gateway=VNPAY&orderId=77&status=PAID&code=00");
  await expect(page.getByRole("heading", { name: "Payment Successful" })).toBeVisible();
  await expect(page.getByText(/You paid twice\. We will return 890\.000/)).toBeVisible();
});

test("learner requests a refund and sees why another course has none", async ({ page }) => {
  await signIn(page, "STUDENT");
  let reason = "";
  await page.route("**/api/backend/orders/77/items/1/refund-requests", (route) => {
    reason = route.request().postDataJSON().reason;
    return route.fulfill(ok({ ...lateRefund, orderItemId: 1, status: "REQUESTED" }));
  });
  await page.route("**/api/backend/orders/77", (route) => route.fulfill(ok({
    ...closedOrder,
    status: "PAID",
    items: [
      { id: 1, courseId: 101, courseTitleSnapshot: "Spring Boot", finalPrice: 500000, refundEligibility: reason
        ? { eligible: false, message: "A refund for this course already exists", openedLessons: 1, allowedLessons: 2 }
        : { eligible: true, deadline: "2027-01-06T10:00:00", openedLessons: 1, allowedLessons: 2 } },
      { id: 2, courseId: 102, courseTitleSnapshot: "React", finalPrice: 390000, refundEligibility: {
        eligible: false, message: "You have opened 3 lessons; refunds allow at most 2", openedLessons: 3, allowedLessons: 2 } },
    ],
    refunds: reason ? [{ ...lateRefund, orderItemId: 1, status: "REQUESTED", reason: "CHANGE_OF_MIND", amount: 500000 }] : [],
  })));

  await page.goto("/orders/77");
  await expect(page.getByText("No refund: You have opened 3 lessons; refunds allow at most 2")).toBeVisible();
  await page.getByRole("button", { name: "Request refund" }).click();
  await expect(page.getByRole("button", { name: "Send request" })).toBeDisabled();
  await page.getByLabel("Why do you want a refund?").fill("Wrong topic");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText(/An admin is reviewing it/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Request refund" })).toHaveCount(0);
  expect(reason).toBe("Wrong topic");
});

test("admin approves a request, then records the money as sent", async ({ page }) => {
  await signIn(page, "ADMIN");
  let status = "REQUESTED";
  let reference = "";
  const requested = {
    refund: { ...lateRefund, orderItemId: 1, courseTitle: "Spring Boot", reason: "CHANGE_OF_MIND", customerNote: "Wrong topic" },
    customerName: "Lan Pham", customerEmail: "lan@skillora.dev", orderStatus: "PAID",
    gateway: "VNPAY", gatewayTransactionId: "14422574", openedLessons: 1, totalLessons: 12, currentOpenedLessons: 5, allowedLessons: 2,
  };
  const late = { ...requested, customerName: "Minh Vo", refund: { ...lateRefund, id: 6 }, openedLessons: null, totalLessons: null, currentOpenedLessons: null, allowedLessons: null };
  await page.route("**/api/backend/admin/refunds**", (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() === "PATCH") {
      status = url.pathname.endsWith("/approve") ? "APPROVED" : "COMPLETED";
      if (status === "COMPLETED") reference = route.request().postDataJSON().reference;
      return route.fulfill(ok(requested));
    }
    const wanted = url.searchParams.get("status");
    return route.fulfill(ok(pageOf([
      ...(wanted === status ? [{ ...requested, refund: { ...requested.refund, status } }] : []),
      ...(wanted === "APPROVED" ? [late] : []),
    ])));
  });

  await page.goto("/admin/refunds");
  const lan = page.getByRole("row", { name: /Lan Pham/ });
  await expect(lan.getByText("Opened 1 of 12 lessons when requested")).toBeVisible();
  await expect(lan.getByText("Kept learning after asking: 5 opened now, the limit is 2")).toBeVisible();
  await lan.getByRole("button", { name: "Approve" }).click();
  await page.getByRole("button", { name: "Approve refund" }).click();
  await expect(page.getByText("No refund request is waiting for a decision.")).toBeVisible();

  await page.getByRole("tab", { name: "To send back (2)" }).click();
  await expect(page.getByRole("row", { name: /Minh Vo/ }).getByText("Whole payment")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reject" })).toHaveCount(0);
  await lan.getByRole("button", { name: "Record as sent" }).click();
  await page.getByLabel("Gateway refund reference").fill("RF-99");
  await page.getByRole("button", { name: "Save reference" }).click();
  await expect(lan).toHaveCount(0);
  expect(reference).toBe("RF-99");
});

test("admin refunds a faulty course from an order number", async ({ page }) => {
  await signIn(page, "ADMIN");
  let created: unknown = null;
  await page.route("**/api/backend/admin/refunds**", (route) => {
    if (route.request().method() === "POST") {
      created = route.request().postDataJSON();
      return route.fulfill(ok({}));
    }
    return route.fulfill(ok(pageOf([])));
  });
  await page.route("**/api/backend/admin/refunds/orders/77", (route) => route.fulfill(ok({
    ...closedOrder, status: "PAID", refunds: [{ ...lateRefund, orderItemId: 2 }],
    items: [
      { id: 1, courseId: 101, courseTitleSnapshot: "Spring Boot", finalPrice: 500000 },
      { id: 2, courseId: 102, courseTitleSnapshot: "React", finalPrice: 390000 },
    ],
  })));

  await page.goto("/admin/refunds");
  await page.getByRole("button", { name: "Refund a faulty course" }).click();
  await page.getByLabel("Order number").fill("77");
  await page.getByRole("button", { name: "Find" }).click();
  await expect(page.getByText("Already in refunds")).toBeVisible();
  await page.getByRole("button", { name: "Refund", exact: true }).click();
  await page.getByLabel("What is wrong with the course?").fill("Broken videos");
  await page.getByRole("button", { name: "Create refund" }).click();
  await expect(page.getByText(/Refund created/)).toBeVisible();
  expect(created).toEqual({ orderItemId: 1, reason: "Broken videos" });
});
