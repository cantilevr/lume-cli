import { AccountProduct, codeOf, Language, schemas } from "@cantilevr/lume-api-admin-client";
import { checkbox, input, select } from "@inquirer/prompts";
import { type InviteAnswers } from "#/invite/request.js";
import { fieldSentence } from "#/output/errors.js";

export async function askForInvite(): Promise<InviteAnswers> {
  const email = await input({ message: "Email", validate: emailProblem });
  const ownerName = await input({
    message: "Owner's name (blank if they're already in lume)",
    validate: nameProblem(schemas.inviteOwnerBodyPersonNameOneMax, "identity.person.name.too_long"),
  });
  const language = await select({
    message: "Language",
    choices: Object.values(Language).map((value) => ({ value })),
    default: Language.pt,
  });
  const accountName = await input({
    message: "Account name (blank if this email already owns an account)",
    validate: nameProblem(schemas.inviteOwnerBodyAccountOneNameOneMax, "account.name.too_long"),
  });
  const products = await checkbox({
    message: "Products",
    choices: Object.values(AccountProduct).map((value) => ({ value })),
  });
  return { email, ownerName, language, accountName, products };
}

function emailProblem(value: string): true | string {
  const body = { person: { email: value.trim() } };
  const result = schemas.InviteOwnerBody.safeParse(body, { reportInput: true });
  const issue = result.error?.issues[0];
  return issue ? fieldSentence(codeOf(issue, schemas.InviteOwnerBody)) : true;
}

function nameProblem(max: number, tooLong: string): (value: string) => true | string {
  return (value) => value.trim().length <= max || fieldSentence(tooLong);
}
