const port = Number(process.env.PORT ?? 3000);
const authTokenSecret = process.env.AUTH_TOKEN_SECRET;

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

if (!authTokenSecret || authTokenSecret.length < 32) {
  throw new Error("AUTH_TOKEN_SECRET must contain at least 32 characters.");
}

export const appConfig = {
  port,
  databaseUrl: process.env.DATABASE_URL,
  authTokenSecret,
};
