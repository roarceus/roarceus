import { existsSync } from "node:fs";

/**
 * Returns the GitHub token. Locally it can live in .env.local (gitignored);
 * in the Action it comes from the GH_PROFILE_TOKEN secret.
 */
export function getToken(): string {
  if (!process.env.GH_PROFILE_TOKEN && existsSync(".env.local")) {
    process.loadEnvFile(".env.local");
  }
  const token = process.env.GH_PROFILE_TOKEN?.trim();
  if (!token) {
    throw new Error(
      "GH_PROFILE_TOKEN is not set. Put `GH_PROFILE_TOKEN=<token>` in .env.local (never commit it), " +
        "or set it in the environment.",
    );
  }
  return token;
}
