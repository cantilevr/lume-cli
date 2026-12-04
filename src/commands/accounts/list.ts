import { accountsListFlags } from "#/accounts/flags.js";
import { type AccountsPage, everyAccount, pageOf } from "#/accounts/page.js";
import { pageFrom } from "#/accounts/request.js";
import { accountsTable } from "#/accounts/table.js";
import { LumeCommand } from "#/lume-command.js";

export default class AccountsList extends LumeCommand {
  static description = "List every account, with its owners and products";

  static examples = [
    "<%= config.bin %> accounts list",
    "<%= config.bin %> accounts list --all --json",
    "<%= config.bin %> accounts list --after eyJuYW1lIjoiQ2FzYSBGZXJyZWlyYSJ9",
  ];

  static flags = accountsListFlags;

  async run(): Promise<AccountsPage> {
    const { flags } = await this.parse(AccountsList);
    const page = flags.all ? await everyAccount(this.api) : await this.onePage(flags);
    this.log(accountsTable(page.items));
    if (page.next !== null) {
      this.logToStderr(`More: --after ${page.next}`);
    }
    return page;
  }

  private async onePage(flags: { limit?: number; after?: string }): Promise<AccountsPage> {
    const request = pageFrom({ limit: flags.limit, after: flags.after });
    return pageOf(await this.api.listAccounts(request));
  }
}
