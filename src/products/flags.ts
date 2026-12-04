import { Flags } from "@oclif/core";

export const productsFlags = {
  account: Flags.string({ description: "The account's id", required: true }),
  products: Flags.string({
    description: "Product keys, with commas",
    delimiter: ",",
    multiple: true,
    required: true,
  }),
};
