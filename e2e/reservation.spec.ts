import { createHmac } from "node:crypto";

import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

const E2E_AUTH_SECRET = "playwright-only-auth-secret-32-characters";
const AUTH_TOKEN_STORAGE_KEY = "campushub.authToken";

interface ReservationResponse {
  id: string;
  resourceId: string;
  userId: string;
  startTime: string;
  endTime: string;
  status: "PENDING" | "CONFIRMED" | "CANCELLED";
}

interface TestWindow {
  start: Date;
  end: Date;
}

const resourceIds = {
  room: "res-room-302",
  printer: "res-printer-a",
} as const;

function createTestWindow(
  projectName: string,
  scenarioOffset: number,
): TestWindow {
  const projectOffset = ["chromium", "firefox", "webkit"].indexOf(projectName);
  const start = new Date();
  start.setDate(start.getDate() + 30);
  start.setHours(
    9 + Math.max(projectOffset, 0) * 2 + scenarioOffset,
    start.getMinutes(),
    start.getSeconds(),
    0,
  );

  return {
    start,
    end: new Date(start.getTime() + 60 * 60 * 1000),
  };
}

function toDateTimeLocalValue(value: Date): string {
  const pad = (part: number): string => String(part).padStart(2, "0");
  return [
    value.getFullYear(),
    "-",
    pad(value.getMonth() + 1),
    "-",
    pad(value.getDate()),
    "T",
    pad(value.getHours()),
    ":",
    pad(value.getMinutes()),
    ":",
    pad(value.getSeconds()),
  ].join("");
}

function uniqueUserId(prefix: string, projectName: string): string {
  return `${prefix}-${projectName}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createAuthToken(userId: string): string {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      exp: Math.floor(Date.now() / 1_000) + 3_600,
    }),
  ).toString("base64url");
  const signature = createHmac("sha256", E2E_AUTH_SECRET)
    .update(`${header}.${payload}`)
    .digest("base64url");
  return `${header}.${payload}.${signature}`;
}

function authHeaders(userId: string): { Authorization: string } {
  return { Authorization: `Bearer ${createAuthToken(userId)}` };
}

async function setPageUserToken(page: Page, userId: string): Promise<void> {
  await page.evaluate(
    ({ key, token }) => window.sessionStorage.setItem(key, token),
    { key: AUTH_TOKEN_STORAGE_KEY, token: createAuthToken(userId) },
  );
}

async function selectResource(
  page: Page,
  type: "ROOM" | "EQUIPMENT",
  resourceName: string,
): Promise<void> {
  await page.getByLabel("Resource type").selectOption(type);
  const resourceCard = page
    .getByRole("article")
    .filter({ hasText: resourceName });
  await expect(resourceCard).toBeVisible();
  await resourceCard.getByRole("button", { name: "Reserve" }).click();
}

async function submitBooking(page: Page, window: TestWindow): Promise<void> {
  await page.getByLabel("Start time").fill(toDateTimeLocalValue(window.start));
  await page.getByLabel("End time").fill(toDateTimeLocalValue(window.end));
  await page.getByRole("button", { name: "Confirm booking" }).click();
}

async function createReservation(
  request: APIRequestContext,
  resourceId: string,
  userId: string,
  window: TestWindow,
): Promise<ReservationResponse> {
  const response = await request.post("/api/v1/reservations", {
    headers: authHeaders(userId),
    data: {
      resourceId,
      userId,
      startTime: window.start.toISOString(),
      endTime: window.end.toISOString(),
    },
  });
  expect(response.status()).toBe(201);
  return response.json() as Promise<ReservationResponse>;
}

async function cancelReservation(
  request: APIRequestContext,
  reservationId: string,
  userId: string,
): Promise<void> {
  const response = await request.patch(
    `/api/v1/reservations/${encodeURIComponent(reservationId)}/cancel`,
    { headers: authHeaders(userId) },
  );
  expect(response.ok()).toBeTruthy();
}

async function cancelUserReservations(
  request: APIRequestContext,
  userId: string,
): Promise<void> {
  const response = await request.get(
    `/api/v1/reservations/user/${encodeURIComponent(userId)}`,
    { headers: authHeaders(userId) },
  );
  expect(response.ok()).toBeTruthy();
  const reservations = (await response.json()) as ReservationResponse[];
  await Promise.all(
    reservations
      .filter(({ status }) => status !== "CANCELLED")
      .map(({ id }) => cancelReservation(request, id, userId)),
  );
}

async function findAvailableWindow(
  request: APIRequestContext,
  resourceId: string,
  projectName: string,
  scenarioOffset: number,
): Promise<TestWindow> {
  for (let dayOffset = 0; dayOffset < 10; dayOffset += 1) {
    const window = createTestWindow(projectName, scenarioOffset);
    window.start.setDate(window.start.getDate() + dayOffset);
    window.end.setDate(window.end.getDate() + dayOffset);
    const probeUserId = uniqueUserId("availability-probe", projectName);
    const response = await request.post("/api/v1/reservations", {
      headers: authHeaders(probeUserId),
      data: {
        resourceId,
        userId: probeUserId,
        startTime: window.start.toISOString(),
        endTime: window.end.toISOString(),
      },
    });

    if (response.status() === 201) {
      const probe = (await response.json()) as ReservationResponse;
      await cancelReservation(request, probe.id, probeUserId);
      return window;
    }
    if (response.status() !== 409) {
      throw new Error(
        `Availability probe failed with unexpected status ${response.status()}.`,
      );
    }
  }

  throw new Error("Unable to find an available E2E reservation window.");
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ({ key, token }) => window.sessionStorage.setItem(key, token),
    { key: AUTH_TOKEN_STORAGE_KEY, token: createAuthToken("student-1") },
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Resource directory" }),
  ).toBeVisible();
});

test("student successfully reserves an available study room", async ({
  page,
  request,
}, testInfo) => {
  const userId = uniqueUserId("successful-booking", testInfo.project.name);
  const window = await findAvailableWindow(
    request,
    resourceIds.room,
    testInfo.project.name,
    0,
  );

  try {
    await setPageUserToken(page, userId);
    await page.getByLabel("Student ID").fill(userId);
    await selectResource(page, "ROOM", "Study Room 302");
    await submitBooking(page, window);

    await expect(page.getByRole("status")).toContainText(
      "Reservation Confirmed",
    );
    const bookings = page.getByRole("region", { name: "My bookings" });
    await expect(
      bookings.getByRole("heading", { name: `Resource ${resourceIds.room}` }),
    ).toBeVisible();
    await expect(bookings.getByText("PENDING")).toBeVisible();
  } finally {
    await cancelUserReservations(request, userId);
  }
});

test("student receives conflict alert on double-booking", async ({
  page,
  request,
}, testInfo) => {
  const existingUserId = uniqueUserId(
    "existing-booking",
    testInfo.project.name,
  );
  const otherUserId = uniqueUserId(
    "conflicting-booking",
    testInfo.project.name,
  );
  const window = await findAvailableWindow(
    request,
    resourceIds.printer,
    testInfo.project.name,
    1,
  );
  const existingReservation = await createReservation(
    request,
    resourceIds.printer,
    existingUserId,
    window,
  );

  try {
    await setPageUserToken(page, otherUserId);
    await page.getByLabel("Student ID").fill(otherUserId);
    await selectResource(page, "EQUIPMENT", "3D Printer A");
    await submitBooking(page, window);

    await expect(page.getByRole("alert")).toHaveText(
      "Resource unavailable for selected time.",
    );
    const reservationsResponse = await request.get(
      `/api/v1/reservations/user/${encodeURIComponent(otherUserId)}`,
      { headers: authHeaders(otherUserId) },
    );
    expect(reservationsResponse.ok()).toBeTruthy();
    expect(
      (await reservationsResponse.json()) as ReservationResponse[],
    ).toEqual([]);
  } finally {
    await cancelReservation(request, existingReservation.id, existingUserId);
  }
});
