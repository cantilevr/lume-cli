import { Flags } from "@oclif/core";

export const productsFlags = {
  account: Flags.string({ description: "The account's id" }),
  products: Flags.string({
    description: "Product keys, with commas",
    delimiter: ",",
    multiple: true,
  }),
};
