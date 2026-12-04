import { LumeApiError } from "@cantilevr/lume-api-admin-client";
import { Command, Errors, ux } from "@oclif/core";
import { type AdminClient, adminClient } from "#/api/client.js";
import { type ApiConfig, readApiConfig } from "#/api/config.js";
import { failureOf } from "#/output/errors.js";
import { Failure } from "#/output/failure.js";

export abstract class LumeCommand extends Command {
  static enableJsonFlag = true;

  private client: AdminClient | undefined;

  protected get apiConfig(): ApiConfig {
    return readApiConfig(process.env);
  }

  protected get api(): AdminClient {
    this.client ??= adminClient(this.apiConfig);
    return this.client;
  }

  async init(): Promise<void> {
    await super.init();
    const { url, isProduction } = this.apiConfig;
    if (!isProduction) {
      ux.stderr(`Using ${url}`);
    }
  }

  protected isAsking(): boolean {
    return (
      this.argv.length === 0 && !this.jsonEnabled() && process.stdin.isTTY && process.stderr.isTTY
    );
  }

  async catch(error: Error): Promise<void> {
    if (error.name === "ExitPromptError") {
      this.exit(130);
    }
    const failure = this.failureOf(error);
    if (failure) {
      this.printFailure(failure);
      this.exit(failure.exitCode);
    }
    await super.catch(error);
  }

  private failureOf(error: Error): Failure | undefined {
    if (error instanceof Failure) {
      return error;
    }
    if (error instanceof LumeApiError) {
      return failureOf(error, this.apiConfig.url);
    }
    if (this.jsonEnabled() && isFlagError(error)) {
      return new Failure("cli.flag.invalid", 2, flagProblems(error));
    }
    return undefined;
  }

  private printFailure(failure: Failure): void {
    if (this.jsonEnabled()) {
      ux.stderr(JSON.stringify(failure.problem ?? { code: failure.code, title: failure.message }));
      return;
    }
    ux.stderr(failure.message);
    if (failure.traceId) {
      ux.stderr(`Trace: ${failure.traceId}`);
    }
  }
}

function isFlagError(error: Error): error is Errors.CLIError {
  return error instanceof Errors.CLIError && "parse" in error;
}

function flagProblems(error: Errors.CLIError): string {
  return error.message
    .split("\n")
    .map((it) => it.trim())
    .filter((it) => it !== "" && !/^The following errors? occurred:$|^See more help with/.test(it))
    .join("\n");
}
