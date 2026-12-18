import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { loadConfig, validateConfig } from "../scripts/config.ts";
import { renderReadme, clusterBlock, type SliceRef } from "../scripts/render/readme.ts";

const config = loadConfig();
const slices: SliceRef[] = [
  { file: "cluster-01-header.svg", alt: `Hi, "quoted" & <tagged>` },
  { file: "cluster-02-control-plane.svg", href: "https://sohanpatil.dev", alt: "About" },
  { file: "cluster-03-footer.svg", alt: "" },
];

describe("README", () => {
  const md = renderReadme(config, slices);

  test("stacks the slices as full-width floats, one per line, with no blank line", () => {
    const block = clusterBlock(slices);
    assert.doesNotMatch(md, /\n\s*\n\s*<(img|a) /, "a blank line would end the HTML block");
    assert.equal(block.trim().split("\n").length, 3);
    assert.equal(block.match(/<img /g)?.length, 3);
    for (const m of block.matchAll(/<img [^>]*>/g)) assert.match(m[0], /width="100%" align="left"/);
    assert.ok(md.includes(block));
  });

  test("wraps only linked slices in <a>, and escapes alt text", () => {
    assert.match(md, /<a href="https:\/\/sohanpatil\.dev"><img src="assets\/cluster-02-control-plane\.svg"/);
    assert.equal(md.match(/<a /g)?.length, 1);
    assert.match(md, /alt="Hi, &quot;quoted&quot; &amp; &lt;tagged&gt;"/);
  });

  test("has no separate link row", () => {
    assert.doesNotMatch(md, /assets\/link-/);
  });

  test("counts views with komarev's invisible pixel, floated, instead of a visible badge", () => {
    assert.match(md, /<img src="https:\/\/komarev\.com\/ghpvc\/\?username=roarceus&amp;style=pixel" width="1" height="1" align="left" alt="">/);
    assert.equal(md.match(/komarev\.com/g)?.length, 1);
    assert.doesNotMatch(md, /\n\s*\n\s*<img src="https:\/\/komarev/, "a blank line would end the HTML block");
  });

  test("unknown placeholders fail loudly", () => {
    assert.throws(() => renderReadme(config, slices, "{{nope}}"), /unknown placeholder \{\{nope\}\}/);
  });
});

describe("config: about links", () => {
  const withAbout = (line: string) => {
    const raw = parse(readFileSync("profile.config.yaml", "utf8"));
    raw.about = [line];
    return raw;
  };

  test("well-formed links pass", () => {
    assert.doesNotThrow(() => validateConfig(withAbout("See my [portfolio](https://example.com) here"), "."));
  });

  test("malformed links are caught", () => {
    assert.throws(() => validateConfig(withAbout("See my [portfolio](https://example.com here"), "."), /about\[0\]: malformed link/);
    assert.throws(() => validateConfig(withAbout("See my [portfolio] here"), "."), /about\[0\]: malformed link/);
  });
});
