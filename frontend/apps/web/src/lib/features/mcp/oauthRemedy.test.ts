import { EneoError } from "@eneo/eneo-js";
import { describe, expect, it } from "vitest";
import { isMcpAuthorizationRequired } from "./oauthRemedy";

const apiError = (message: string, status = 400, code = 9007) =>
  new EneoError(message, "RESPONSE", status, code as never, { message, eneo_error_code: code });

describe("isMcpAuthorizationRequired", () => {
  it("matches the backend's answer to a sync without a connection", () => {
    const error = apiError(
      "mcp_authorization_required: The user has not authorized Eneo to use 'ITWiki dev' yet; they must connect it in Eneo first."
    );
    expect(isMcpAuthorizationRequired(error)).toBe(true);
  });

  it("does not match other bad requests", () => {
    expect(isMcpAuthorizationRequired(apiError("Invalid server URL"))).toBe(false);
  });

  it("does not match errors that are not from the API", () => {
    expect(isMcpAuthorizationRequired(new Error("mcp_authorization_required"))).toBe(false);
    expect(isMcpAuthorizationRequired("mcp_authorization_required")).toBe(false);
  });
});
