import { type AccountProduct, schemas } from "@cantilevr/lume-api-admin-client";
import { fieldSentence } from "#/output/errors.js";
import { Failure } from "#/output/failure.js";

export type ProductsFlags = {
  account: string;
  products: string[];
};

export type ProductsRequest = {
  account: string;
  products: AccountProduct[];
};

export type ProductResult = {
  product: AccountProduct;
  on: boolean;
};

const params = schemas.TurnProductOnParams.shape;

export function productsFrom(flags: ProductsFlags): ProductsRequest {
  const account = flags.account.trim();
  const keys = flags.products.map((it) => it.trim());
  const problems = [...accountProblems(account), ...keys.flatMap(productProblems)];
  if (problems.length > 0) {
    throw new Failure("cli.flag.invalid", 2, problems.join("\n"));
  }
  return { account, products: keys.map((it) => params.product.parse(it)) };
}

function accountProblems(account: string): string[] {
  return params.accountId.safeParse(account).success ? [] : ["--account: not an account id"];
}

function productProblems(key: string): string[] {
  if (key === "") {
    return [`--products: ${fieldSentence("account.product.required")}`];
  }
  if (!params.product.safeParse(key).success) {
    return [`--products: ${fieldSentence("account.product.invalid", { product: key })}`];
  }
  return [];
}
