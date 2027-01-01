/** Email verification and instructor review screens, with the backend mocked. */
import { expect, test, type Page } from "@playwright/test";

const ok = (data: unknown) => ({ contentType: "application/json", body: JSON.stringify({ success: true, data }) });
const fail = (status: number, message: string) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify({ success: false, message }),
});
const pageOf = (content: unknown[]) => ({
  content, page: 0, size: 100, totalElements: content.length, totalPages: 1, first: true, last: true,
});

async function signIn(page: Page, role: "STUDENT" | "INSTRUCTOR" | "ADMIN", emailVerified = true) {
  await page.context().addCookies([{
    name: "skillora_user",
    value: encodeURIComponent(JSON.stringify({ roles: [role] })),
    domain: "127.0.0.1",
    path: "/",
  }]);
  await page.route("**/api/backend/auth/me", (route) =>
    route.fulfill(ok({ id: 1, fullName: "Test User", email: "test@skillora.dev", roles: [role], emailVerified })));
}

const application = {
  userId: 7, fullName: "Lan Pham", email: "lan@skillora.dev", emailVerified: true,
  title: "Java Mentor", expertise: "Spring", status: "PENDING", submittedAt: "2026-12-30T10:00:00",
};

test("verification link waits for a click and reports a used link", async ({ page }) => {
  await page.route("**/api/backend/auth/me", (route) => route.fulfill(fail(401, "Unauthenticated")));
  const tokens: string[] = [];
  await page.route("**/api/backend/auth/verify-email", (route) => {
    tokens.push(route.request().postDataJSON().token);
    return route.fulfill(tokens.length === 1 ? ok(null) : fail(400, "Invalid or expired verification link"));
  });

  await page.goto("/verify-email?token=abc123");
  const button = page.getByRole("button", { name: "Verify email" });
  await expect(button).toBeVisible();
  expect(tokens).toEqual([]);
  await button.click();
  await expect(page.getByText("Your email is verified.")).toBeVisible();
  expect(tokens).toEqual(["abc123"]);

  await page.reload();
  await button.click();
  await expect(page.getByText("Invalid or expired verification link")).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
});

test("pending instructor sees both steps and can request a new link", async ({ page }) => {
  await signIn(page, "INSTRUCTOR", false);
  await page.route("**/api/backend/courses/me**", (route) => route.fulfill(ok(pageOf([]))));
  await page.route("**/api/backend/courses/me/counts", (route) => route.fulfill(ok({})));
  await page.route("**/api/backend/instructors/me/application", (route) =>
    route.fulfill(ok({ ...application, emailVerified: false })));
  let attempts = 0;
  await page.route("**/api/backend/auth/verify-email/resend", (route) => {
    attempts += 1;
    return route.fulfill(attempts === 1
      ? fail(429, "Please wait before requesting another verification email")
      : ok({ emailVerified: false }));
  });

  await page.goto("/instructor");
  await expect(page.getByText("Verify your email first, then an admin can approve your profile.")).toBeVisible();
  await page.getByRole("button", { name: "Send a new link" }).click();
  await expect(page.getByText("Please wait before requesting")).toBeVisible();
  await page.getByRole("button", { name: "Send a new link" }).click();
  await expect(page.getByText("A new link is on its way.")).toBeVisible();
});

test("rejected instructor updates the profile and returns to pending", async ({ page }) => {
  await signIn(page, "INSTRUCTOR");
  await page.route("**/api/backend/courses/me**", (route) => route.fulfill(ok(pageOf([]))));
  await page.route("**/api/backend/courses/me/counts", (route) => route.fulfill(ok({})));
  await page.route("**/api/backend/instructors/me/application", (route) =>
    route.fulfill(ok(route.request().method() === "PUT"
      ? { ...application, ...route.request().postDataJSON() }
      : { ...application, status: "REJECTED", reviewReason: "Tell us more", expertise: null })));

  await page.goto("/instructor");
  await expect(page.getByText("Reason: Tell us more")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send for review" })).toBeDisabled();
  await page.getByLabel("Expertise").fill("Spring Boot, ten years");
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("An admin is reviewing your profile.")).toBeVisible();
});

test("admin approves verified instructors and gives a reason to suspend", async ({ page }) => {
  await signIn(page, "ADMIN");
  let status = "PENDING";
  let suspendReason = "";
  const unverified = { ...application, userId: 8, fullName: "Minh Vo", emailVerified: false };
  await page.route("**/api/backend/admin/instructors**", (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() === "PATCH") {
      status = url.pathname.endsWith("/approve") ? "APPROVED" : "SUSPENDED";
      if (status === "SUSPENDED") suspendReason = route.request().postDataJSON().reason;
      return route.fulfill(ok({ ...application, status }));
    }
    const wanted = url.searchParams.get("status");
    return route.fulfill(ok(pageOf([
      ...(wanted === status ? [{ ...application, status }] : []),
      ...(wanted === "PENDING" ? [unverified] : []),
    ])));
  });

  await page.goto("/admin/instructors");
  await expect(page.getByRole("row", { name: /Minh Vo/ }).getByRole("button", { name: "Approve" })).toBeDisabled();
  await page.getByRole("row", { name: /Lan Pham/ }).getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("row", { name: /Lan Pham/ })).toHaveCount(0);

  await page.getByRole("tab", { name: "Approved" }).click();
  await page.getByRole("button", { name: "Suspend" }).click();
  await expect(page.getByRole("button", { name: "Confirm Suspension" })).toBeDisabled();
  await page.getByLabel("Reason for suspension").fill("Copyright report");
  await page.getByRole("button", { name: "Confirm Suspension" }).click();
  await expect(page.getByText("Lan Pham is now suspended")).toBeVisible();
  expect(suspendReason).toBe("Copyright report");
});
