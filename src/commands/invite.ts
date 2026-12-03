import type { InvitedResponse } from "@cantilevr/lume-api-admin-client";
import { Flags } from "@oclif/core";
import { askForInvite } from "#/invite/questions.js";
import { inviteFrom, requestOf } from "#/invite/request.js";
import { LumeCommand } from "#/lume-command.js";

export default class Invite extends LumeCommand {
  static description =
    "Invite a customer's owner, creating their account if it's new, and email them a sign-in link";

  static examples = [
    "<%= config.bin %> invite",
    '<%= config.bin %> invite --email ana@casa.pt --owner-name "Ana Ferreira" --account-name "Casa Ferreira" --products cellar',
    "<%= config.bin %> invite --email ana@casa.pt",
    "<%= config.bin %> invite --email ana@casa.pt --products menu",
  ];

  static flags = {
    email: Flags.string({ description: "The owner's email" }),
    "owner-name": Flags.string({
      description: "The owner's name; needed when they're new to lume",
    }),
    language: Flags.string({ description: "The owner's language, pt or en; pt when left out" }),
    "account-name": Flags.string({
      description: "The account's name; needed when the email owns no account",
    }),
    products: Flags.string({
      description: "Product keys to turn on, with commas",
      delimiter: ",",
      multiple: true,
    }),
  };

  async run(): Promise<InvitedResponse> {
    const { flags } = await this.parse(Invite);
    const request = this.isAsking() ? requestOf(await askForInvite()) : inviteFrom(flags);
    const invited = await this.api.inviteOwner(request);
    this.log(invitedSentence(request.person.email, invited));
    return invited;
  }
}

function invitedSentence(email: string, invited: InvitedResponse): string {
  const account = `Account ${invited.account} (${invited.created ? "new" : "existing"}).`;
  const products = `Products on: ${invited.products.join(", ") || "none"}.`;
  return `Invited ${email}. ${account} ${products} The sign-in link was emailed.`;
}
