import { Command, ux } from "@oclif/core";
import { type ApiConfig, readApiConfig } from "#/api/config.js";
import { Failure } from "#/output/failure.js";

export abstract class LumeCommand extends Command {
  static enableJsonFlag = true;

  protected get apiConfig(): ApiConfig {
    return readApiConfig(process.env);
  }

  async init(): Promise<void> {
    await super.init();
    const { url, isProduction } = this.apiConfig;
    if (!isProduction) {
      ux.stderr(`Using ${url}`);
    }
  }

  async catch(error: Error): Promise<void> {
    if (error instanceof Failure) {
      this.printFailure(error);
      this.exit(error.exitCode);
    }
    await super.catch(error);
  }

  private printFailure(failure: Failure): void {
    if (this.jsonEnabled()) {
      ux.stderr(JSON.stringify({ code: failure.code, title: failure.message }));
    } else {
      ux.stderr(failure.message);
    }
  }
}
