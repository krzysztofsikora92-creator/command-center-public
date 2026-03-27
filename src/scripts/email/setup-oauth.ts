/**
 * One-time interactive setup script for Gmail OAuth2.
 *
 * Usage:
 *   1. Create OAuth2 credentials in Google Cloud Console (Desktop app type)
 *   2. Set EMAIL_2_OAUTH_CLIENT_ID and EMAIL_2_OAUTH_CLIENT_SECRET in .env
 *   3. Set EMAIL_2_USER to the email address you want to connect
 *   4. Run: npm run oauth:setup
 *   5. Authorize in the browser (make sure you pick the correct account!)
 *   6. Copy the printed refresh token into .env as EMAIL_2_OAUTH_REFRESH_TOKEN
 */
import dotenv from "dotenv";
dotenv.config({ override: true });

import { google } from "googleapis";
import http from "http";
import { URL } from "url";

const CLIENT_ID = process.env.EMAIL_2_OAUTH_CLIENT_ID;
const CLIENT_SECRET = process.env.EMAIL_2_OAUTH_CLIENT_SECRET;
const EMAIL_USER = process.env.EMAIL_2_USER;
const REDIRECT_PORT = 3333;
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}`;
const SCOPES = ["https://mail.google.com/"];

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error(
    "Missing EMAIL_2_OAUTH_CLIENT_ID or EMAIL_2_OAUTH_CLIENT_SECRET in .env",
  );
  console.error(
    "Create OAuth2 credentials at: https://console.cloud.google.com/apis/credentials",
  );
  process.exit(1);
}

if (!EMAIL_USER) {
  console.error(
    "Missing EMAIL_2_USER in .env — set it to the email address you want to connect.",
  );
  process.exit(1);
}

const oauth2Client = new google.auth.OAuth2(
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI,
);

const authorizeUrl = oauth2Client.generateAuthUrl({
  access_type: "offline",
  scope: SCOPES,
  prompt: "consent", // Force refresh token generation
  login_hint: EMAIL_USER, // Pre-select the correct Google account
});

console.log("\n--- Gmail OAuth2 Setup ---\n");
console.log(`Setting up OAuth2 for: ${EMAIL_USER}\n`);
console.log("Open this URL in your browser to authorize:\n");
console.log(authorizeUrl);
console.log("\nWaiting for callback on port", REDIRECT_PORT, "...\n");

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://localhost:${REDIRECT_PORT}`);
    const code = url.searchParams.get("code");

    if (!code) {
      res.writeHead(400, { "Content-Type": "text/plain" });
      res.end("Missing authorization code.");
      return;
    }

    const { tokens } = await oauth2Client.getToken(code);

    // Verify the authorized account matches EMAIL_2_USER
    if (tokens.access_token) {
      const tokenInfo = await oauth2Client.getTokenInfo(tokens.access_token);

      if (tokenInfo.email && tokenInfo.email !== EMAIL_USER) {
        res.writeHead(400, { "Content-Type": "text/html" });
        res.end(
          `<h1>Wrong account!</h1><p>You authorized <b>${tokenInfo.email}</b> but EMAIL_2_USER is <b>${EMAIL_USER}</b>. Try again with the correct account.</p>`,
        );
        console.error(
          `\nERROR: Account mismatch — authorized ${tokenInfo.email} but EMAIL_2_USER is ${EMAIL_USER}`,
        );
        console.error(
          "Re-run this script and pick the correct Google account.\n",
        );
        server.close();
        process.exit(1);
      }

      if (!tokenInfo.scopes?.includes("https://mail.google.com/")) {
        console.error(
          "\nWARNING: The token does not include the https://mail.google.com/ scope.",
        );
        console.error(
          "Make sure the Gmail API is enabled in your Google Cloud project.\n",
        );
      }

      console.log(`Authorized account: ${tokenInfo.email}`);
      console.log(`Scopes granted: ${tokenInfo.scopes}\n`);
    }

    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(
      "<h1>Authorization successful!</h1><p>You can close this tab and return to the terminal.</p>",
    );

    console.log("Authorization successful!\n");

    if (tokens.refresh_token) {
      console.log("Add this to your .env file:\n");
      console.log(`EMAIL_2_OAUTH_REFRESH_TOKEN=${tokens.refresh_token}\n`);
    } else {
      console.log(
        "WARNING: No refresh token received. This can happen if you already authorized this app.",
      );
      console.log(
        "Revoke access at https://myaccount.google.com/permissions and try again.\n",
      );
    }

    server.close();
    process.exit(0);
  } catch (error) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end("Token exchange failed. Check terminal for details.");
    console.error("Token exchange failed:", error);
    server.close();
    process.exit(1);
  }
});

server.listen(REDIRECT_PORT);
