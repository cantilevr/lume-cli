import { Flags } from "@oclif/core";

export const accountsListFlags = {
  limit: Flags.integer({ description: "How many on the page, from 1 to 200; 50 when left out" }),
  after: Flags.string({ description: "Continues after the cursor a previous page gave" }),
  all: Flags.boolean({
    description: "Follows the cursors to the end, 200 a page",
    exclusive: ["limit", "after"],
  }),
};
