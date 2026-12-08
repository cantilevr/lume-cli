import type { LumeApiError } from "@cantilevr/lume-api-admin-client";
import { type ExitCode, Failure } from "#/output/failure.js";

type Params = Record<string, unknown>;
type Sentence = (params: Params, address: string) => string;

const couldNotAccept =
  "The tool sent a request the API couldn't accept. Run it again; if it keeps happening, report it with the trace.";
const doesNotMatch =
  "This lume-cli doesn't match the API. Upgrade it: `npm i -g @cantilevr/lume-cli`.";

const sentences: Record<string, Sentence> = {
  "client.api.unreachable": (_, address) =>
    `Couldn't reach the API at ${address}. Check your connection and try again.`,
  "client.api.unexpected": () =>
    "The API gave an answer this tool can't read. Try again; if it keeps happening, report it.",
  "server.error": () => "The API failed. Look the trace up in Grafana.",
  "server.unavailable": () => "The API is starting or stopping. Try again in a minute.",
  "auth.required": () => "The API refused the key. Check LUME_API_KEY.",
  "request.malformed": () => couldNotAccept,
  "request.field.malformed": () => couldNotAccept,
  "request.field.unknown": () => couldNotAccept,
  "request.idempotency_key.missing": () => couldNotAccept,
  "request.idempotency_key.invalid": () => couldNotAccept,
  "command.occurred_at.invalid": () => couldNotAccept,
  "command.id_reused": () => couldNotAccept,
  "request.route_unknown": () => doesNotMatch,
  "request.method_not_allowed": () => doesNotMatch,
  "request.unsupported_type": () => doesNotMatch,
  "access.denied": () => "The admin key can't do that. Check LUME_API_KEY.",
  "product.off": () =>
    "That account doesn't have the product on. Turn it on with `lume products on`.",
  "conflict.stale": () => "It changed while this ran. Run it again.",
  "command.in_progress": () =>
    "The same command is still running. Wait a minute, then run it again.",
  "command.already_done": () =>
    "It was done, but its answer was lost. Check with `lume accounts list`.",
  "account.account.not_found": () => "No account has that id. Check it with `lume accounts list`.",
  "account.invite.in_progress": () =>
    "Another invite for this email is running. Run this one again.",
};

const fieldSentences: Record<string, Sentence> = {
  "email.required": () => "required",
  "email.too_long": () => "over 254 characters",
  "email.invalid": () => "not a valid address",
  "identity.person.name.too_long": () => "over 80 characters",
  "identity.person.name.required": () => "required, since this person is new to lume",
  "language.invalid": () => "must be pt or en",
  "account.name.too_long": () => "over 80 characters",
  "account.name.required": () => "required, since this email owns no account yet",
  "account.product.required": () => "a product's key can't be blank",
  "account.product.invalid": (params) => `${String(params.product)} isn't a product`,
  "paging.limit.invalid": (params) => `from ${String(params.min)} to ${String(params.max)}`,
  "paging.cursor.invalid": () => "not a cursor this list gave. Start again without `--after`.",
};

const flags: Record<string, string> = {
  "person.email": "--email",
  "person.name": "--owner-name",
  "person.language": "--language",
  "account.name": "--account-name",
  "account.products[]": "--products",
  product: "--products",
  limit: "--limit",
  after: "--after",
};

export const sentenceCodes = [
  ...Object.keys(sentences),
  ...Object.keys(fieldSentences),
  "request.invalid",
];

export function failureOf(error: LumeApiError, address: string): Failure {
  const problem = {
    status: error.status,
    code: error.code,
    params: error.params,
    errors: error.fields,
  };
  return new Failure(error.code, exitCodeOf(error), sentenceOf(error, address), {
    traceId: error.traceId,
    problem,
  });
}

export function fieldSentenceOf(field: string, code: string, params: Params = {}): string {
  return `${flagOf(field)}: ${fieldSentence(code, params)}`;
}

export function fieldSentence(code: string, params: Params = {}): string {
  return fieldSentences[code]?.(params, "") ?? `the API refused it with ${unknown(code)}`;
}

function sentenceOf(error: LumeApiError, address: string): string {
  if (error.code === "request.invalid") {
    return error.fields.map((it) => fieldSentenceOf(it.field, it.code, it.params)).join("\n");
  }
  return sentences[error.code]?.(error.params, address) ?? upgradeSentence(error.code);
}

function upgradeSentence(code: string): string {
  return `The API refused it with ${unknown(code)}`;
}

function unknown(code: string): string {
  return `\`${code}\`, which this lume-cli doesn't know. Upgrade it: \`npm i -g @cantilevr/lume-cli\`.`;
}

function flagOf(field: string): string {
  const path = field.replace(/\[\d+\]/g, "[]");
  return flags[path] ?? field;
}

function exitCodeOf(error: LumeApiError): ExitCode {
  if (error.status === null || error.status >= 500 || error.code.startsWith("client.")) {
    return 3;
  }
  return 1;
}
