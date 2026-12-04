import { type ListAccountsParams, schemas } from "@cantilevr/lume-api-admin-client";
import { fieldSentence } from "#/output/errors.js";
import { Failure } from "#/output/failure.js";

export type PageFlags = {
  limit: number | undefined;
  after: string | undefined;
};

export function pageFrom(flags: PageFlags): ListAccountsParams {
  if (flags.limit !== undefined && !isLimit(flags.limit)) {
    throw new Failure("cli.flag.invalid", 2, `--limit: ${limitSentence()}`);
  }
  return { after: flags.after, limit: flags.limit };
}

function isLimit(limit: number): boolean {
  return schemas.ListAccountsQueryParams.shape.limit.safeParse(limit).success;
}

function limitSentence(): string {
  return fieldSentence("paging.limit.invalid", {
    min: schemas.listAccountsQueryLimitMin,
    max: schemas.listAccountsQueryLimitMax,
  });
}
