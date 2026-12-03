import { configure, inviteOwner } from "@cantilevr/lume-api-admin-client";
import type { ApiConfig } from "#/api/config.js";

export type AdminClient = {
  inviteOwner: typeof inviteOwner;
};

export function adminClient(config: ApiConfig): AdminClient {
  configure({ baseUrl: config.url, headers: { "X-Api-Key": config.key } });
  return { inviteOwner };
}
