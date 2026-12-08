import type {
  AdminAccountResponse,
  AdminAccountResponsePage,
  InvitedResponse,
} from "@cantilevr/lume-api-admin-client";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

export const apiUrl = "http://api.test";

export const api = setupServer();

export function invited(overrides: Partial<InvitedResponse> = {}): InvitedResponse {
  return {
    account: "0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b",
    created: true,
    products: ["cellar", "menu"],
    ...overrides,
  };
}

export function account(overrides: Partial<AdminAccountResponse> = {}): AdminAccountResponse {
  return {
    id: "0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b",
    name: "Casa Ferreira",
    owners: ["ana@casa.pt"],
    products: ["cellar", "menu"],
    openedAt: "2026-12-02T10:15:00Z",
    ...overrides,
  };
}

export function accountsPage(
  overrides: Partial<AdminAccountResponsePage> = {},
): AdminAccountResponsePage {
  return { items: [account()], next: null, total: null, ...overrides };
}

type Method = "get" | "post" | "put" | "delete";

export const received: {
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Headers;
  body: unknown;
}[] = [];

async function receive(request: Request) {
  const text = await request.text();
  const url = new URL(request.url);
  received.push({
    method: request.method,
    path: url.pathname,
    query: Object.fromEntries(url.searchParams),
    headers: request.headers,
    body: text === "" ? null : JSON.parse(text),
  });
}

export function answer(method: "get" | "post", path: string, body: object, status = 201) {
  return http[method](`${apiUrl}${path}`, async ({ request }) => {
    await receive(request);
    return HttpResponse.json(body, { status });
  });
}

export function pages(path: string, byCursor: Record<string, AdminAccountResponsePage>) {
  return http.get(`${apiUrl}${path}`, async ({ request }) => {
    const page = byCursor[new URL(request.url).searchParams.get("after") ?? "first"];
    if (page === undefined) {
      return undefined;
    }
    await receive(request);
    return HttpResponse.json(page);
  });
}

export function anyRequest() {
  return http.all("*", async ({ request }) => {
    await receive(request);
    return new HttpResponse(null, { status: 204 });
  });
}

export function noContent(method: "put" | "delete", path: string) {
  return http[method](`${apiUrl}${path}`, async ({ request }) => {
    await receive(request);
    return new HttpResponse(null, { status: 204 });
  });
}

export function refuse(
  method: Method,
  path: string,
  status: number,
  code: string,
  errors: { field: string; code: string; params?: Record<string, unknown> }[] = [],
) {
  return http[method](`${apiUrl}${path}`, async ({ request }) => {
    await receive(request);
    return HttpResponse.json(
      {
        status,
        code,
        params: {},
        errors: errors.map((it) => ({ params: {}, ...it })),
      },
      {
        status,
        headers: {
          "Content-Type": "application/problem+json",
          "Lume-Trace-Id": "4bf92f3577b34da6a3ce929d0e0e4736",
        },
      },
    );
  });
}
