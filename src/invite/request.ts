import { AccountProduct, type InviteRequest, Language } from "@cantilevr/lume-api-admin-client";
import { fieldFailure } from "#/output/errors.js";

export type InviteAnswers = {
  email: string;
  ownerName: string;
  language: Language;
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
  if (!flags.email?.trim()) {
    throw fieldFailure("email.required", "person.email");
  }
  return requestOf({
    email: flags.email,
    ownerName: flags["owner-name"] ?? "",
    language: languageOf(flags.language),
    accountName: flags["account-name"] ?? "",
    products: (flags.products ?? []).map(productOf),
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
      language: answers.language,
    },
    ...(hasAccount && {
      account: { ...(accountName && { name: accountName }), products: answers.products },
    }),
  };
}

function languageOf(raw: string | undefined): Language {
  if (raw === undefined) {
    return Language.pt;
  }
  const language = Object.values(Language).find((it) => it === raw);
  if (!language) {
    throw fieldFailure("language.invalid", "person.language");
  }
  return language;
}

function productOf(raw: string, index: number): AccountProduct {
  const key = raw.trim();
  if (!key) {
    throw fieldFailure("account.product.required", `account.products[${index}]`);
  }
  const product = Object.values(AccountProduct).find((it) => it === key);
  if (!product) {
    throw fieldFailure("account.product.invalid", `account.products[${index}]`, { product: key });
  }
  return product;
}
