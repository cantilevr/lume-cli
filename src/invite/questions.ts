import { AccountProduct, codeOf, Language, schemas } from "@cantilevr/lume-api-admin-client";
import { input, select } from "@inquirer/prompts";
import { type InviteAnswers } from "#/invite/request.js";
import { fieldSentence } from "#/output/errors.js";
import { askWhichProducts } from "#/products/questions.js";

const onStderr = { output: process.stderr };

export async function askForInvite(): Promise<InviteAnswers> {
  const email = await input({ message: "Email", validate: emailProblem }, onStderr);
  const ownerName = await input(
    {
      message: "Owner's name (blank if they're already in lume)",
      validate: nameProblem(
        schemas.inviteOwnerBodyPersonNameOneMax,
        "identity.person.name.too_long",
      ),
    },
    onStderr,
  );
  const language = await select(
    {
      message: "Language",
      choices: Object.values(Language).map((value) => ({ value })),
      default: Language.pt,
      loop: false,
    },
    onStderr,
  );
  const accountName = await input(
    {
      message: "Account name (blank if this email already owns an account)",
      validate: nameProblem(schemas.inviteOwnerBodyAccountOneNameOneMax, "account.name.too_long"),
    },
    onStderr,
  );
  const products = await askWhichProducts(Object.values(AccountProduct), { isRequired: false });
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
