import { describe, it, expect, vi, beforeEach } from "vitest";
import { getOAuth2AccessToken } from "./oauth2";

const getAccessTokenMock = vi.fn();
const setCredentialsMock = vi.fn();

vi.mock("googleapis", () => ({
  google: {
    auth: {
      OAuth2: class MockOAuth2 {
        constructor() {
          // constructor args not needed for testing
        }
        setCredentials = setCredentialsMock;
        getAccessToken = getAccessTokenMock;
      },
    },
  },
}));

describe("getOAuth2AccessToken", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a fresh access token using the refresh token", async () => {
    getAccessTokenMock.mockResolvedValue({ token: "ya29.fresh-access-token" });

    const token = await getOAuth2AccessToken(
      "1//refresh-token-abc",
      "client-id-123.apps.googleusercontent.com",
      "client-secret-xyz",
    );

    expect(token).toBe("ya29.fresh-access-token");
    expect(setCredentialsMock).toHaveBeenCalledWith({
      refresh_token: "1//refresh-token-abc",
    });
    expect(getAccessTokenMock).toHaveBeenCalledOnce();
  });

  it("throws when getAccessToken returns no token", async () => {
    getAccessTokenMock.mockResolvedValue({ token: null });

    await expect(
      getOAuth2AccessToken("refresh", "client-id", "client-secret"),
    ).rejects.toThrow("Failed to obtain OAuth2 access token");
  });

  it("throws when getAccessToken rejects", async () => {
    getAccessTokenMock.mockRejectedValue(new Error("invalid_grant"));

    await expect(
      getOAuth2AccessToken("bad-refresh", "client-id", "client-secret"),
    ).rejects.toThrow("invalid_grant");
  });
});
