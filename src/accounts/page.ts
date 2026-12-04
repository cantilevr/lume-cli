import {
  type AdminAccountResponse,
  type AdminAccountResponsePage,
  schemas,
} from "@cantilevr/lume-api-admin-client";
import type { AdminClient } from "#/api/client.js";

export type AccountsPage = {
  items: AdminAccountResponse[];
  next: string | null;
};

export function pageOf({ items, next }: AdminAccountResponsePage): AccountsPage {
  return { items, next };
}

export async function everyAccount(api: AdminClient): Promise<AccountsPage> {
  const items: AdminAccountResponse[] = [];
  let after: string | undefined;
  do {
    const page = await api.listAccounts({ after, limit: schemas.listAccountsQueryLimitMax });
    items.push(...page.items);
    after = page.next ?? undefined;
  } while (after !== undefined);
  return { items, next: null };
}
