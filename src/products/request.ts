import { type AccountProduct, schemas } from "@cantilevr/lume-api-admin-client";
import { fieldSentence } from "#/output/errors.js";
import { Failure } from "#/output/failure.js";

export type ProductsFlags = {
  account?: string;
  products?: string[];
};

export type ProductsRequest = {
  account: string;
  products: AccountProduct[];
};

export type ProductResult = {
  product: AccountProduct;
  on: boolean;
};

export type ProductsSchema = typeof schemas.TurnProductOnParams;

export function productsFrom(flags: ProductsFlags, schema: ProductsSchema): ProductsRequest {
  const { accountId, product } = schema.shape;
  const account = flags.account?.trim();
  const keys = flags.products?.map((it) => it.trim());
  const problems = [
    ...(account === undefined ? ["--account: required"] : accountProblems(account, accountId)),
    ...(keys === undefined
      ? ["--products: required"]
      : keys.flatMap((it) => productProblems(it, product))),
  ];
  if (account === undefined || keys === undefined || problems.length > 0) {
    throw new Failure("cli.flag.invalid", 2, problems.join("\n"));
  }
  return { account, products: keys.map((it) => product.parse(it)) };
}

function accountProblems(
  account: string,
  accountId: ProductsSchema["shape"]["accountId"],
): string[] {
  return accountId.safeParse(account).success ? [] : ["--account: not an account id"];
}

function productProblems(key: string, product: ProductsSchema["shape"]["product"]): string[] {
  if (key === "") {
    return [`--products: ${fieldSentence("account.product.required")}`];
  }
  if (!product.safeParse(key).success) {
    return [`--products: ${fieldSentence("account.product.invalid", { product: key })}`];
  }
  return [];
}
