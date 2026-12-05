import { clientCodes, LumeApiError, refusalCodes } from "@cantilevr/lume-api-admin-client";
import { describe, expect, it } from "vitest";
import { failureOf, sentenceCodes } from "#/output/errors.js";

const address = "https://api.lumeserve.com";

function refusal(status: number | null, code: string, params: Record<string, unknown> = {}) {
  return failureOf(new LumeApiError({ status, code, params, traceId: null }), address);
}

function fieldRefusal(field: string, code: string, params: Record<string, unknown> = {}) {
  return failureOf(
    new LumeApiError({
      status: 422,
      code: "request.invalid",
      fields: [{ field, code, params }],
      traceId: null,
    }),
    address,
  ).message;
}

const couldNotAccept =
  "The tool sent a request the API couldn't accept. Run it again; if it keeps happening, report it with the trace.";
const doesNotMatch =
  "This lume-cli doesn't match the API. Upgrade it: `npm i -g @cantilevr/lume-cli`.";

describe("the sentences", () => {
  it("cover every code the admin client lists, and the client's own", () => {
    // when
    const missing = [...refusalCodes, ...clientCodes].filter((it) => !sentenceCodes.includes(it));

    // then
    expect(missing).toEqual([]);
  });

  it.each([
    [
      null,
      "client.api.unreachable",
      `Couldn't reach the API at ${address}. Check your connection and try again.`,
      3,
    ],
    [
      502,
      "client.api.unexpected",
      "The API gave an answer this tool can't read. Try again; if it keeps happening, report it.",
      3,
    ],
    [500, "server.error", "The API failed. Look the trace up in Grafana.", 3],
    [503, "server.unavailable", "The API is starting or stopping. Try again in a minute.", 3],
    [401, "auth.required", "The API refused the key. Check LUME_API_KEY.", 1],
    [400, "request.malformed", couldNotAccept, 1],
    [400, "request.field.malformed", couldNotAccept, 1],
    [400, "request.field.unknown", couldNotAccept, 1],
    [400, "request.idempotency_key.missing", couldNotAccept, 1],
    [400, "request.idempotency_key.invalid", couldNotAccept, 1],
    [400, "command.occurred_at.invalid", couldNotAccept, 1],
    [409, "command.id_reused", couldNotAccept, 1],
    [404, "request.route_unknown", doesNotMatch, 1],
    [405, "request.method_not_allowed", doesNotMatch, 1],
    [415, "request.unsupported_type", doesNotMatch, 1],
    [403, "access.denied", "The admin key can't do that. Check LUME_API_KEY.", 1],
    [
      403,
      "product.off",
      "That account doesn't have the product on. Turn it on with `lume products on`.",
      1,
    ],
    [409, "conflict.stale", "It changed while this ran. Run it again.", 1],
    [
      409,
      "command.in_progress",
      "The same command is still running. Wait a minute, then run it again.",
      1,
    ],
    [
      409,
      "command.already_done",
      "It was done, but its answer was lost. Check with `lume accounts list`.",
      1,
    ],
    [
      404,
      "account.account.not_found",
      "No account has that id. Check it with `lume accounts list`.",
      1,
    ],
    [
      409,
      "account.invite.in_progress",
      "Another invite for this email is running. Run this one again.",
      1,
    ],
    [
      422,
      "billing.overdue",
      "The API refused it with `billing.overdue`, which this lume-cli doesn't know. Upgrade it: `npm i -g @cantilevr/lume-cli`.",
      1,
    ],
  ])("answers %s %s as output.md says", (status, code, sentence, exitCode) => {
    // when
    const failure = refusal(status, code);

    // then
    expect(failure.message).toBe(sentence);
    expect(failure.exitCode).toBe(exitCode);
  });

  it.each([
    ["person.email", "email.required", {}, "--email: required"],
    ["person.email", "email.too_long", {}, "--email: over 254 characters"],
    ["person.email", "email.invalid", {}, "--email: not a valid address"],
    ["person.name", "identity.person.name.too_long", {}, "--owner-name: over 80 characters"],
    [
      "person.name",
      "identity.person.name.required",
      {},
      "--owner-name: required, since this person is new to lume",
    ],
    ["person.language", "language.invalid", {}, "--language: must be pt or en"],
    ["account.name", "account.name.too_long", {}, "--account-name: over 80 characters"],
    [
      "account.name",
      "account.name.required",
      {},
      "--account-name: required, since this email owns no account yet",
    ],
    [
      "account.products[0]",
      "account.product.required",
      {},
      "--products: a product's key can't be blank",
    ],
    [
      "account.products[3]",
      "account.product.invalid",
      { product: "billing" },
      "--products: billing isn't a product",
    ],
    [
      "account.whatsapp",
      "account.whatsapp.invalid",
      {},
      "account.whatsapp: the API refused it with `account.whatsapp.invalid`, which this lume-cli doesn't know. Upgrade it: `npm i -g @cantilevr/lume-cli`.",
    ],
    ["limit", "paging.limit.invalid", { min: 1, max: 200 }, "--limit: from 1 to 200"],
    [
      "after",
      "paging.cursor.invalid",
      {},
      "--after: not a cursor this list gave. Start again without `--after`.",
    ],
    [
      "product",
      "account.product.invalid",
      { product: "billing" },
      "--products: billing isn't a product",
    ],
  ])("answers %s's %s as the command docs say", (field, code, params, sentence) => {
    // then
    expect(fieldRefusal(field, code, params)).toBe(sentence);
  });
});
