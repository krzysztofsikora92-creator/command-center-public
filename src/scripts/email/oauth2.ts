import { google } from "googleapis";

/**
 * Uses a stored refresh token to obtain a fresh OAuth2 access token
 * for Gmail IMAP authentication.
 */
export async function getOAuth2AccessToken(
  refreshToken: string,
  clientId: string,
  clientSecret: string,
): Promise<string> {
  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });

  const { token } = await oauth2Client.getAccessToken();

  if (!token) {
    throw new Error(
      "Failed to obtain OAuth2 access token — the refresh token may be expired or revoked",
    );
  }

  return token;
}
