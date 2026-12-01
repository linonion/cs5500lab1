import { createHmac } from "node:crypto";

import { appConfig } from "../config/app.config";
import { isNonEmptyString } from "../utils/validation";

const userId = process.argv[2];

if (!isNonEmptyString(userId)) {
  console.error("Usage: npm run token:dev -- <user-id>");
  process.exitCode = 1;
} else {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      exp: Math.floor(Date.now() / 1_000) + 3_600,
    }),
  ).toString("base64url");
  const signature = createHmac("sha256", appConfig.authTokenSecret)
    .update(`${header}.${payload}`)
    .digest("base64url");

  console.log(`${header}.${payload}.${signature}`);
}
