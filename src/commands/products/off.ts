import { schemas } from "@cantilevr/lume-api-admin-client";
import { LumeCommand } from "#/lume-command.js";
import { productsFlags } from "#/products/flags.js";
import { type Asked, askForProducts } from "#/products/questions.js";
import { type ProductResult, productsFrom } from "#/products/request.js";

export default class ProductsOff extends LumeCommand {
  static description = "Turn products off for an account";

  static examples = [
    "<%= config.bin %> products off",
    "<%= config.bin %> products off --account 0193b0c4-7d1e-7c3a-9f2e-5a8d1e2f3a4b --products menu",
  ];

  static flags = productsFlags;

  async run(): Promise<ProductResult[]> {
    const { flags } = await this.parse(ProductsOff);
    const asked: Asked = this.isAsking()
      ? await askForProducts(this.api, "off")
      : { kind: "picked", request: productsFrom(flags, schemas.TurnProductOffParams) };
    if (asked.kind === "nothing") {
      this.logToStderr(asked.sentence);
      return [];
    }
    const { account, products } = asked.request;
    const done: ProductResult[] = [];
    for (const product of products) {
      await this.api.turnProductOff(account, product);
      this.log(`${product} off for ${account}`);
      done.push({ product, on: false });
    }
    return done;
  }
}
