import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { loadConfig, validateConfig } from "../scripts/config.ts";

test("the real profile.config.yaml is valid", () => {
  const c = loadConfig();
  assert.equal(c.username, "roarceus");
  assert.equal(c.timezone, "America/Los_Angeles");
  assert.equal(c.racks.length, 6);
});

function base(): Record<string, any> {
  return parse(readFileSync("profile.config.yaml", "utf8"));
}

test("missing keys are all reported at once", () => {
  const raw = base();
  delete raw.username;
  delete raw.featured.url;
  raw.languages.count = 0;
  assert.throws(
    () => validateConfig(raw, "."),
    (err: Error) =>
      /3 problem/.test(err.message) &&
      /username: expected a non-empty string, got nothing/.test(err.message) &&
      /featured\.url/.test(err.message) &&
      /languages\.count: must be at least 1/.test(err.message),
  );
});

test("bad timezone, duplicate route and missing image file are rejected", () => {
  const raw = base();
  raw.timezone = "Pacific/Nowhere";
  raw.links.push({ ...raw.links[0] });
  raw.images.wave = "images/does-not-exist.gif";
  assert.throws(() => validateConfig(raw, "."), (err: Error) =>
    /not a valid IANA time zone/.test(err.message) &&
    /duplicate route "linkedin"/.test(err.message) &&
    /file not found: images\/does-not-exist\.gif/.test(err.message),
  );
});
