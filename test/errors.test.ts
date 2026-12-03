import { clientCodes, refusalCodes } from "@cantilevr/lume-api-admin-client";
import { describe, expect, it } from "vitest";
import { sentenceCodes } from "#/output/errors.js";

describe("the sentences", () => {
  it("cover every code the admin client lists, and the client's own", () => {
    // when
    const missing = [...refusalCodes, ...clientCodes].filter((it) => !sentenceCodes.includes(it));

    // then
    expect(missing).toEqual([]);
  });
});
