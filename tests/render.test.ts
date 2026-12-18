import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig } from "../scripts/config.ts";
import { loadFixture } from "../scripts/fixtures.ts";
import { parseRaw } from "../scripts/github/parse.ts";
import { computeStats } from "../scripts/compute/index.ts";
import { renderCluster, checkWires, LayoutError, LAYOUT } from "../scripts/render/cluster.ts";
import { refreshLabel, SIZE_BUDGET } from "../scripts/render/index.ts";
import { racks } from "../scripts/render/panels/racks.ts";
import { dataUri } from "../scripts/render/images.ts";
import { clusterAlt } from "../scripts/render/alt.ts";
import { measure } from "../scripts/render/text.ts";

const config = loadConfig();
const raw = loadFixture();
const stats = computeStats(parseRaw(raw), config, new Date(raw.recordedAt));
const ctx = {
  config,
  stats,
  images: { wave: dataUri(config.images.wave), coding: dataUri(config.images.coding), logo: dataUri(config.featured.logo) },
  refreshLabel: "6h",
};
const result = await renderCluster(ctx, clusterAlt(config, stats));

describe("cluster.svg", () => {
  test("is 846 wide and within the size budget", () => {
    assert.match(result.svg, /^<svg [^>]*width="846"/);
    assert.ok(Buffer.byteLength(result.svg) < SIZE_BUDGET, `${Buffer.byteLength(result.svg)} bytes`);
  });

  test("has no scripts and loads nothing external", () => {
    assert.doesNotMatch(result.svg, /<script/i);
    const urls = [...result.svg.matchAll(/(?:href|src)=["']?(?!data:|#)([^"' )]+)/g)].map((m) => m[1]);
    assert.deepEqual(urls, []);
    assert.doesNotMatch(result.svg, /url\((?!data:|#)/);
  });

  test("embeds subset fonts for every face used", () => {
    const faces = [...result.svg.matchAll(/font-family:'([^']+)';font-weight:(\d+)/g)].map((m) => `${m[1]} ${m[2]}`);
    assert.deepEqual(faces.sort(), ["Inter 400", "Inter 600", "Inter 700", "JetBrains Mono 400", "JetBrains Mono 700"]);
  });

  test("every animation stops under reduced motion, and packets hide", () => {
    assert.match(result.svg, /@media \(prefers-reduced-motion:reduce\)\{\s*\*\{animation:none!important\}/);
    assert.match(result.svg, /\.pkt,\.scan,\.ping,\.st-create,\.halo,\.cpglow\{display:none\}/);
    // SMIL is only allowed on elements that reduced motion hides.
    for (const m of result.svg.matchAll(/<(\w+) ([^>]*)><animate(?:Motion)?\b/g)) {
      assert.match(m[2]!, /class="pkt"/, `SMIL on a non-packet <${m[1]}>`);
    }
  });

  test("alt text carries the key numbers", () => {
    const alt = clusterAlt(config, stats);
    for (const s of ["roarceus", "6 nodes", "2,054 contributions", "25-day streak (longest 131)", "231 PRs", "grade A-", "JavaScript 35%", "Rainbow Lang User (SECRET)"]) {
      assert.ok(alt.includes(s), `missing "${s}" in: ${alt}`);
    }
  });

  test("shows the real refresh interval and plain-text about lines", () => {
    assert.match(result.svg, /scraping nodes every 6h/);
    assert.doesNotMatch(result.svg, /requests served/);
    assert.doesNotMatch(result.svg, /text-decoration/);
  });
});

describe("cable alignment", () => {
  test("every inter-panel cable meets a panel edge above and below, on one x", () => {
    const centerX = LAYOUT.padLeft + (LAYOUT.width - LAYOUT.padLeft - LAYOUT.padRight) / 2;
    assert.equal(result.wires.length, 4);
    for (const w of result.wires) assert.equal(w.x, centerX);
    checkWires(result.wires, result.boxes); // throws on any gap
  });

  test("a cable that misses its panel is caught", () => {
    const moved = result.wires.map((w, i) => (i === 1 ? { ...w, y2: w.y2 + 3 } : w));
    assert.throws(() => checkWires(moved, result.boxes), LayoutError);
    const shifted = result.wires.map((w, i) => (i === 0 ? { ...w, x: w.x + 12 } : w));
    assert.throws(() => checkWires(shifted, result.boxes), LayoutError);
  });

  test("rack cables start at the control plane drop and end on each rack's top face", () => {
    const rk = racks(config.racks, 24, 444, 782, 426);
    assert.equal(rk.trunkX, 415);
    assert.equal(rk.endpoints.length, config.racks.length);
    assert.equal(rk.h, 424); // the reference's racks block height for this config
  });
});

describe("racks", () => {
  test("placed in config order, 3 per row", () => {
    const rk = racks(config.racks, 0, 0, 782, -18);
    assert.deepEqual(rk.endpoints.map((e) => e.rack), config.racks.map((r) => r.name));
    const [a, b, c, d] = rk.endpoints;
    assert.ok(a!.x < b!.x && b!.x < c!.x, "row 1 left to right");
    assert.equal(d!.x, a!.x, "row 2 starts back at the left");
  });

  test("long pod labels shrink to 9.5 px and then ellipsize", () => {
    const one = racks([{ name: "x", pods: ["GitHub Actions", "An extremely long pod label"] }], 0, 0, 782, -18).svg;
    // Shrinks only as far as needed (9.75 px fits), never below 9.5 px.
    const size = Number(one.match(/font-size="([\d.]+)"[^>]*>GitHub Actions</)?.[1]);
    assert.ok(size < 10.5 && size >= 9.5, `GitHub Actions at ${size}px`);
    assert.match(one, /font-size="9\.5"[^>]*>An extremely…</);
    assert.ok(measure("GitHub Actions", { family: "mono", size: 10.5 }) > measure("GitHub Actions", { family: "mono", size: 9.5 }));
  });
});

describe("refresh label", () => {
  const dir = mkdtempSync(join(tmpdir(), "wf-"));
  const wf = (cron: string) => {
    const p = join(dir, `${Math.random()}.yml`);
    writeFileSync(p, `on:\n  schedule:\n    - cron: "${cron}"\n`);
    return p;
  };
  test("reads the workflow cron", () => {
    assert.equal(refreshLabel(wf("17 */6 * * *")), "6h");
    assert.equal(refreshLabel(wf("*/30 * * * *")), "30m");
    assert.equal(refreshLabel(join(dir, "missing.yml")), "6h");
  });
});
