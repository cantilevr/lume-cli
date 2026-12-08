import {
  type AccountProduct,
  codeOf,
  type InviteRequest,
  type Language,
  schemas,
} from "@cantilevr/lume-api-admin-client";
import { fieldSentenceOf } from "#/output/errors.js";
import { Failure } from "#/output/failure.js";

export type InviteAnswers = {
  email: string;
  ownerName: string;
  language: Language | undefined;
  accountName: string;
  products: AccountProduct[];
};

export type InviteFlags = {
  email?: string;
  "owner-name"?: string;
  language?: string;
  "account-name"?: string;
  products?: string[];
};

type Issue = {
  code: string;
  path: readonly PropertyKey[];
  input?: unknown;
  expected?: string;
  errors?: Issue[][];
};

const fieldsInFlagOrder = [
  "person.email",
  "person.name",
  "person.language",
  "account.name",
  "account.products[]",
];

export function inviteFrom(flags: InviteFlags): InviteRequest {
  const request = requestOf({
    email: flags.email ?? "",
    ownerName: flags["owner-name"] ?? "",
    language: flags.language?.trim() as Language | undefined,
    accountName: flags["account-name"] ?? "",
    products: (flags.products ?? []).map((it) => it.trim()) as AccountProduct[],
  });
  const problems = problemsOf(request);
  if (problems.length > 0) {
    throw new Failure("cli.flag.invalid", 2, problems.join("\n"));
  }
  return request;
}

export function requestOf(answers: InviteAnswers): InviteRequest {
  const ownerName = answers.ownerName.trim();
  const accountName = answers.accountName.trim();
  const hasAccount = accountName !== "" || answers.products.length > 0;
  return {
    person: {
      email: answers.email.trim(),
      ...(ownerName && { name: ownerName }),
      ...(answers.language !== undefined && { language: answers.language }),
    },
    ...(hasAccount && {
      account: { ...(accountName && { name: accountName }), products: answers.products },
    }),
  };
}

function problemsOf(request: InviteRequest): string[] {
  const result = schemas.InviteOwnerBody.safeParse(request, { reportInput: true });
  const issues = (result.error?.issues ?? []).flatMap(withinUnions);
  return firstForEachField(issues).sort(byFlag).map(problemOf);
}

function withinUnions(issue: Issue): Issue[] {
  if (issue.code !== "invalid_union") {
    return [issue];
  }
  const chosen = issue.errors?.find((option) => option[0]?.expected !== "null") ?? [];
  return chosen.flatMap((it) => withinUnions({ ...it, path: [...issue.path, ...it.path] }));
}

function firstForEachField(issues: Issue[]): Issue[] {
  const byField = new Map<string, Issue>();
  for (const issue of issues) {
    if (!byField.has(fieldOf(issue))) {
      byField.set(fieldOf(issue), issue);
    }
  }
  return [...byField.values()];
}

function byFlag(one: Issue, other: Issue): number {
  return flagPosition(one) - flagPosition(other);
}

function flagPosition(issue: Issue): number {
  return fieldsInFlagOrder.indexOf(fieldOf(issue).replace(/\[\d+\]/g, "[]"));
}

function problemOf(issue: Issue): string {
  return fieldSentenceOf(fieldOf(issue), apiCodeOf(issue), { product: issue.input });
}

function apiCodeOf(issue: Issue): string {
  const code = codeOf(issue, schemas.InviteOwnerBody);
  return code === "language.required" ? "language.invalid" : code;
}

function fieldOf(issue: Issue): string {
  return issue.path
    .map((part) => (typeof part === "number" ? `[${part}]` : `.${String(part)}`))
    .join("")
    .slice(1);
}
