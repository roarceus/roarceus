import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { loadConfig, validateConfig } from "../scripts/config.ts";
import { renderReadme, linkEntries } from "../scripts/render/readme.ts";
import { renderLinkButton, BUTTON_H } from "../scripts/render/linkButton.ts";

const config = loadConfig();

describe("README", () => {
  const md = renderReadme(config, `Cluster map for roarceus: "quoted" & <tagged>`);

  test("shows the cluster at full width with escaped alt text", () => {
    assert.match(md, /<img src="assets\/cluster\.svg" width="100%" alt="Cluster map for roarceus: &quot;quoted&quot; &amp; &lt;tagged&gt;">/);
  });

  test("link row follows config order, then the featured project", () => {
    const hrefs = [...md.matchAll(/<a href="([^"]+)"><img src="assets\/link-([\w-]+)\.svg"/g)].map((m) => m[2]);
    assert.deepEqual(hrefs, ["linkedin", "email", "portfolio", "resume", "asktrace"]);
    assert.match(md, /<a href="https:\/\/github\.com\/trace-survey-analysis"><img src="assets\/link-asktrace\.svg" height="34" alt="askTRACE Insight Platform">/);
  });

  test("keeps the komarev view counter", () => {
    assert.match(md, /komarev\.com\/ghpvc\/\?username=roarceus&style=for-the-badge&color=blue&abbreviated=true/);
  });

  test("unknown placeholders fail loudly", () => {
    assert.throws(() => renderReadme(config, "x", "{{nope}}"), /unknown placeholder \{\{nope\}\}/);
  });
});

describe("link buttons", () => {
  test("one per link plus askTRACE", () => {
    assert.deepEqual(linkEntries(config).map((l) => l.route), ["linkedin", "email", "portfolio", "resume", "asktrace"]);
  });

  test("self-contained SVG: own background, embedded font, reduced motion", async () => {
    const { svg, width } = await renderLinkButton({ route: "email", label: "Email", title: "Email link" });
    assert.match(svg, new RegExp(`width="${width}" height="${BUTTON_H}"`));
    assert.match(svg, /<title id="t">Email link<\/title>/);
    assert.match(svg, /font-family:'JetBrains Mono';font-weight:400/);
    assert.match(svg, /prefers-reduced-motion:reduce/);
    assert.doesNotMatch(svg, /<script|href="http/);
  });

  test("featured.deployment must not collide with a link route", () => {
    const raw = parse(readFileSync("profile.config.yaml", "utf8"));
    raw.featured.deployment = "email";
    assert.throws(() => validateConfig(raw, "."), /also a links route/);
  });
});
