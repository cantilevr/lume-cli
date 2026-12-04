import type { AdminAccountResponse } from "@cantilevr/lume-api-admin-client";
import { table } from "#/output/table.js";

const header = ["ID", "NAME", "OWNERS", "PRODUCTS", "OPENED"];

export function accountsTable(accounts: AdminAccountResponse[]): string {
  return table(header, accounts.map(row));
}

function row(account: AdminAccountResponse): string[] {
  return [
    account.id,
    account.name,
    account.owners.join(", "),
    account.products.join(", "),
    new Date(account.openedAt).toISOString().slice(0, 10),
  ];
}
