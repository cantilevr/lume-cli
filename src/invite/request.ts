import type { AccountProduct, InviteRequest, Language } from "@cantilevr/lume-api-admin-client";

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

export function inviteFrom(flags: InviteFlags): InviteRequest {
  return requestOf({
    email: flags.email ?? "",
    ownerName: flags["owner-name"] ?? "",
    language: flags.language as Language | undefined,
    accountName: flags["account-name"] ?? "",
    products: (flags.products ?? []) as AccountProduct[],
  });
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
