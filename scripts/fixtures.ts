import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import type { RawResponses } from "./github/fetch.ts";

export const FIXTURE_PATH = "fixtures/github.json";

export function saveFixture(raw: RawResponses, path = FIXTURE_PATH): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(raw, null, 2) + "\n", "utf8");
}

export function loadFixture(path = FIXTURE_PATH): RawResponses {
  if (!existsSync(path)) {
    throw new Error(`No fixture at ${path}. Record one with: npm run record`);
  }
  return JSON.parse(readFileSync(path, "utf8")) as RawResponses;
}
