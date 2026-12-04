import type { InvitedResponse } from "@cantilevr/lume-api-admin-client";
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

type Method = "post" | "put" | "delete";

export const received: { method: string; path: string; headers: Headers; body: unknown }[] = [];

async function receive(request: Request) {
  const text = await request.text();
  received.push({
    method: request.method,
    path: new URL(request.url).pathname,
    headers: request.headers,
    body: text === "" ? null : JSON.parse(text),
  });
}

export function answer(method: "post", path: string, body: object, status = 201) {
  return http[method](`${apiUrl}${path}`, async ({ request }) => {
    await receive(request);
    return HttpResponse.json(body, { status });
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
