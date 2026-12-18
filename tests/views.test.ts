import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fetchViews, parseBadge, pixelUrl, previousViews, resolveViews, viewsAlt } from "../scripts/views.ts";

const badge = (count: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="20"><g><text x="40" y="14">Profile views</text><text x="99" y="14">${count}</text></g></svg>`;
const stub = (body: string, status = 200) => (async () => new Response(body, { status })) as unknown as typeof fetch;
const failing = (async () => {
  throw new Error("network down");
}) as unknown as typeof fetch;

const dir = mkdtempSync(join(tmpdir(), "views-"));
const readme = (body: string) => {
  const p = join(dir, `${Math.random()}.md`);
  writeFileSync(p, body);
  return p;
};

describe("komarev views", () => {
  test("reads the exact count from the badge", () => {
    assert.equal(parseBadge(badge("2,057")), 2057);
    assert.equal(parseBadge(badge("7")), 7);
    assert.equal(parseBadge(badge("1,234,567")), 1234567);
  });

  test("an abbreviated or missing count is an error, never a wrong number", () => {
    assert.throws(() => parseBadge(badge("2.1K")), /no exact count/);
    assert.throws(() => parseBadge("<svg></svg>"), /no exact count/);
  });

  test("fetches without abbreviation and fails on a bad status", async () => {
    let url = "";
    const spy = (async (u: string) => {
      url = u;
      return new Response(badge("2,057"));
    }) as unknown as typeof fetch;
    assert.equal(await fetchViews("roarceus", spy), 2057);
    assert.equal(url, "https://komarev.com/ghpvc/?username=roarceus");
    await assert.rejects(fetchViews("roarceus", stub("", 503)), /komarev answered 503/);
  });

  test("the README pixel is komarev's invisible mode", () => {
    assert.equal(pixelUrl("roarceus"), "https://komarev.com/ghpvc/?username=roarceus&style=pixel");
  });

  test("the last rendered count is read back from the README's alt text", () => {
    assert.equal(previousViews(readme(`<img alt="ingress/contact. ${viewsAlt(2057)}.">`)), 2057);
    assert.equal(previousViews(readme("no count here")), undefined);
    assert.equal(previousViews(join(dir, "missing.md")), undefined);
  });

  test("komarev down: falls back to the last rendered count, or none on a first run", async () => {
    const live = await resolveViews("roarceus", readme(viewsAlt(2000)), stub(badge("2,057")));
    assert.deepEqual(live, { views: 2057, source: "komarev" });
    const fallback = await resolveViews("roarceus", readme(viewsAlt(2000)), failing);
    assert.equal(fallback.views, 2000);
    assert.match(fallback.source, /last render.*network down/);
    assert.equal((await resolveViews("roarceus", readme(""), failing)).views, undefined);
  });
});
