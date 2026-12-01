import { Failure } from "#/output/failure.js";

export type ApiConfig = {
  key: string;
  url: string;
  isProduction: boolean;
};

export const productionUrl = "https://api.lumeserve.com";

export function readApiConfig(env: NodeJS.ProcessEnv): ApiConfig {
  const key = env.LUME_API_KEY?.trim();
  if (!key) {
    throw new Failure("cli.api_key.missing", 2, "Set LUME_API_KEY to the admin key.");
  }
  const url = withoutTrailingSlash(env.LUME_API_URL?.trim() || productionUrl);
  return { key, url, isProduction: url === productionUrl };
}

function withoutTrailingSlash(url: string): string {
  return url.endsWith("/") ? url.slice(0, -1) : url;
}
