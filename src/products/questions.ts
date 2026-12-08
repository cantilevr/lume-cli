import { AccountProduct, type AdminAccountResponse } from "@cantilevr/lume-api-admin-client";
import { checkbox, search } from "@inquirer/prompts";
import { everyAccount } from "#/accounts/page.js";
import type { AdminClient } from "#/api/client.js";
import type { ProductsRequest } from "#/products/request.js";

export type Turning = "on" | "off";

export type Asked =
  { kind: "picked"; request: ProductsRequest } | { kind: "nothing"; sentence: string };

const onStderr = { output: process.stderr };

export async function askForProducts(api: AdminClient, turning: Turning): Promise<Asked> {
  const { items: accounts } = await everyAccount(api);
  if (accounts.length === 0) {
    return { kind: "nothing", sentence: "No account yet. Invite one with `lume invite`." };
  }
  const account = await askForAccount(accounts);
  const offered = productsToTurn(account, turning);
  if (offered.length === 0) {
    return { kind: "nothing", sentence: nothingToTurn(account, turning) };
  }
  const products = await askWhichProducts(offered, { isRequired: true });
  return { kind: "picked", request: { account: account.id, products } };
}

export async function askWhichProducts(
  offered: readonly AccountProduct[],
  { isRequired }: { isRequired: boolean },
): Promise<AccountProduct[]> {
  return checkbox(
    {
      message: "Products",
      choices: offered.map((value) => ({ value })),
      loop: false,
      required: isRequired,
    },
    onStderr,
  );
}

async function askForAccount(accounts: AdminAccountResponse[]): Promise<AdminAccountResponse> {
  return search(
    {
      message: "Account",
      source: (term) => accounts.filter((it) => matches(it, term)).map(choiceOf),
    },
    onStderr,
  );
}

function matches(account: AdminAccountResponse, term: string | undefined): boolean {
  const wanted = (term ?? "").trim().toLowerCase();
  return [account.name, ...account.owners, lineOf(account)].some((it) =>
    it.toLowerCase().includes(wanted),
  );
}

function choiceOf(account: AdminAccountResponse) {
  return { value: account, name: lineOf(account) };
}

function lineOf(account: AdminAccountResponse): string {
  return [account.name, ...(account.owners.length > 0 ? [account.owners.join(", ")] : [])].join(
    " — ",
  );
}

function productsToTurn(account: AdminAccountResponse, turning: Turning): AccountProduct[] {
  const isOn = (product: AccountProduct) => account.products.includes(product);
  switch (turning) {
    case "on":
      return Object.values(AccountProduct).filter((it) => !isOn(it));
    case "off":
      return Object.values(AccountProduct).filter(isOn);
    default:
      return turning satisfies never;
  }
}

function nothingToTurn(account: AdminAccountResponse, turning: Turning): string {
  switch (turning) {
    case "on":
      return `${account.name} has every product on.`;
    case "off":
      return `${account.name} has no product on.`;
    default:
      return turning satisfies never;
  }
}
