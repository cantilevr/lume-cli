import { schemas } from "@cantilevr/lume-api-admin-client";
import { LumeCommand } from "#/lume-command.js";
import { productsFlags } from "#/products/flags.js";
import { type ProductResult, productsFrom } from "#/products/request.js";

export default class ProductsOn extends LumeCommand {
  static description = "Turn products on for an account";

  static examples = [
    "<%= config.bin %> products on --account 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b --products cellar,menu",
  ];

  static flags = productsFlags;

  async run(): Promise<ProductResult[]> {
    const { flags } = await this.parse(ProductsOn);
    const { account, products } = productsFrom(flags, schemas.TurnProductOnParams);
    const done: ProductResult[] = [];
    for (const product of products) {
      await this.api.turnProductOn(account, product);
      this.log(`${product} on for ${account}`);
      done.push({ product, on: true });
    }
    return done;
  }
}
