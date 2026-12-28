import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig } from "../scripts/config.ts";
import { loadFixture } from "../scripts/fixtures.ts";
import { parseRaw } from "../scripts/github/parse.ts";
import { computeStats } from "../scripts/compute/index.ts";
import { renderCluster, checkWires, checkSlices, LayoutError, LAYOUT } from "../scripts/render/cluster.ts";
import { refreshLabel, SIZE_BUDGET } from "../scripts/render/index.ts";
import { racks } from "../scripts/render/panels/racks.ts";
import { yTicks, dayLabelIndices } from "../scripts/render/panels/hpa.ts";
import { C } from "../scripts/render/theme.ts";
import { aboutLink, aboutRowPlain } from "../scripts/render/panels/controlPlane.ts";
import { dataUri } from "../scripts/render/images.ts";
import { measure } from "../scripts/render/text.ts";

const config = loadConfig();
const raw = loadFixture();
const stats = computeStats(parseRaw(raw), config, new Date(raw.recordedAt));
const ctx = {
  config,
  stats,
  images: { wave: dataUri(config.images.wave), coding: dataUri(config.images.coding), logo: dataUri(config.featured.logo) },
  refreshLabel: "6h",
  views: 2057,
};
const result = await renderCluster(ctx);
const byName = (n: string) => result.slices.find((s) => s.name === n)!;
const all = result.slices.map((s) => s.svg).join("\n");

describe("cluster slices", () => {
  test("tile the full height, each 846 wide with a viewBox crop of the same drawing", () => {
    checkSlices(result.slices, result.height);
    for (const s of result.slices) {
      assert.match(s.svg, new RegExp(`^<svg [^>]*width="846" height="${s.y1 - s.y0}" viewBox="0 ${s.y0} 846 ${s.y1 - s.y0}"`));
    }
  });

  test("names and links: portfolio on the control plane, askTRACE on featured, one slice per route", () => {
    assert.deepEqual(
      result.slices.map((s) => s.name),
      ["header", "control-plane", "racks", "featured", "metrics", "languages", "ingress", ...config.links.map((l) => `route-${l.route}`), "footer"],
    );
    assert.equal(byName("control-plane").href, "https://sohanpatil.dev");
    assert.equal(byName("featured").href, config.featured.url);
    for (const l of config.links) assert.equal(byName(`route-${l.route}`).href, l.url);
    const linked = result.slices.filter((s) => s.href).map((s) => s.name);
    assert.deepEqual(linked, ["control-plane", "featured", ...config.links.map((l) => `route-${l.route}`)]);
  });

  test("each route slice contains its own row and no other", () => {
    for (const l of config.links) {
      const svg = byName(`route-${l.route}`).svg;
      assert.ok(svg.includes(`/${l.route}<`), `route-${l.route} is missing its row`);
    }
  });

  test("slices that touch each other line up: no gaps or overlaps are allowed", () => {
    const bad = result.slices.map((s, i) => (i === 2 ? { ...s, y0: s.y0 + 1 } : s));
    assert.throws(() => checkSlices(bad, result.height), LayoutError);
    const half = result.slices.map((s, i) => (i === 3 ? { ...s, y1: s.y1 + 0.5 } : s));
    assert.throws(() => checkSlices(half, result.height), LayoutError);
  });

  test("the large GIF is embedded once, in the control-plane slice only", () => {
    const gif = ctx.images.coding.slice(0, 200);
    const holders = result.slices.filter((s) => s.svg.includes(gif)).map((s) => s.name);
    assert.deepEqual(holders, ["control-plane"]);
  });

  test("all slices together stay within the size budget", () => {
    const bytes = result.slices.reduce((n, s) => n + Buffer.byteLength(s.svg), 0);
    assert.ok(bytes < SIZE_BUDGET, `${bytes} bytes`);
  });

  test("no scripts and nothing external is loaded", () => {
    assert.doesNotMatch(all, /<script/i);
    const urls = [...all.matchAll(/(?:href|src)=["']?(?!data:|#)([^"' )]+)/g)].map((m) => m[1]);
    assert.deepEqual(urls, []);
    assert.doesNotMatch(all, /url\((?!data:|#)/);
  });

  test("each slice embeds only the font faces it uses", () => {
    const faces = (svg: string) => [...svg.matchAll(/font-family:'([^']+)';font-weight:(\d+)/g)].map((m) => `${m[1]} ${m[2]}`);
    const union = new Set(result.slices.flatMap((s) => faces(s.svg)));
    assert.deepEqual([...union].sort(), ["Inter 400", "Inter 600", "Inter 700", "JetBrains Mono 400", "JetBrains Mono 700"]);
    assert.ok(!faces(byName("header").svg).includes("JetBrains Mono 700"), "header slice carries a face it never uses");
  });

  test("every animation stops under reduced motion, and packets hide", () => {
    for (const s of result.slices) {
      assert.match(s.svg, /@media \(prefers-reduced-motion:reduce\)\{\s*\*\{animation:none!important\}/);
      assert.match(s.svg, /\.pkt,\.scan,\.ping,\.st-create,\.halo,\.cpglow\{display:none\}/);
      // SMIL is only allowed on elements that reduced motion hides.
      for (const m of s.svg.matchAll(/<(\w+) ([^>]*)><animate(?:Motion)?\b/g)) {
        assert.match(m[2]!, /class="pkt"/, `SMIL on a non-packet <${m[1]}> in ${s.name}`);
      }
    }
  });

  test("alt text carries the key numbers", () => {
    const alts = result.slices.map((s) => s.alt).join(" ");
    for (const s of ["Opens sohanpatil.dev", "6 worker nodes", "2,054 contributions", "25-day streak (longest 131)", "231 pull requests", "grade A-", "JavaScript 34.1%", "Rainbow Lang User (SECRET)", "Opens https://github.com/trace-survey-analysis"]) {
      assert.ok(alts.includes(s), `missing "${s}"`);
    }
    assert.match(byName("footer").svg, /aria-hidden="true"/);
  });

  test("shows the real refresh interval; nothing is underlined", () => {
    assert.match(all, /scraping nodes every 6h/);
    assert.doesNotMatch(all, /text-decoration/);
  });
});

describe("requests served", () => {
  test("drawn bottom-right in the ingress panel, under the LEDs, with alt text", () => {
    assert.match(all, />requests served: 2,057</);
    assert.equal(byName("ingress").alt, "ingress/contact. 2,057 requests served.");
    const led = Number(all.match(/<rect class="led"[^>]* y="([\d.]+)"/)?.[1]);
    const line = Number(all.match(/y="([\d.]+)"[^>]*>requests served/)?.[1]);
    assert.ok(led < line, `LEDs (y=${led}) should sit above the count (baseline y=${line})`);
  });

  test("a new digit in a number does not change the embedded fonts (keeps refresh diffs tiny)", async () => {
    const next = await renderCluster({ ...ctx, views: 2058 }); // "8" appears nowhere else in the ingress slices
    const style = (svg: string) => svg.match(/<style>[\s\S]*?<\/style>/)![0];
    const a = byName("route-resume").svg;
    const b = next.slices.find((s) => s.name === "route-resume")!.svg;
    assert.notEqual(a, b);
    assert.equal(style(a), style(b));
    // Git stores a new version as byte-range copies of the old one, so what matters is the span that differs.
    let head = 0;
    while (a[head] === b[head]) head++;
    let tail = 0;
    while (tail < a.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
    const span = b.length - head - tail;
    assert.ok(span < 100, `refresh changed a ${span}-byte span`);
  });

  test("left out when the count is unknown", async () => {
    const none = await renderCluster({ ...ctx, views: undefined });
    const svg = none.slices.map((s) => s.svg).join("");
    assert.doesNotMatch(svg, /requests served/);
    assert.equal(none.slices.find((s) => s.name === "ingress")!.alt, "ingress/contact");
  });
});

describe("hpa chart axes", () => {
  test("y scale uses round steps of at least 1 and covers the busiest day", () => {
    assert.deepEqual(yTicks(87), [0, 25, 50, 75, 100]);
    assert.deepEqual(yTicks(1), [0, 1]);
    assert.deepEqual(yTicks(3), [0, 1, 2, 3]);
    assert.deepEqual(yTicks(12), [0, 5, 10, 15]);
    assert.deepEqual(yTicks(40), [0, 10, 20, 30, 40]);
    for (const max of [1, 7, 19, 87, 140, 999]) {
      const t = yTicks(max);
      assert.ok(t.at(-1)! >= max && t.length >= 2 && t.length <= 6, `max ${max}: ${t}`);
    }
  });

  test("day labels: first and last day always, the rest spread evenly", () => {
    assert.deepEqual(dayLabelIndices(30), [0, 5, 10, 15, 19, 24, 29]);
    assert.deepEqual(dayLabelIndices(2), [0, 1]);
  });

  test("the panel draws the scale and day-of-month labels, today brighter, no old captions", () => {
    const svg = byName("metrics").svg;
    for (const t of [0, 25, 50, 75, 100]) assert.match(svg, new RegExp(`text-anchor="end"[^>]*>${t}<`));
    for (const d of [19, 24, 29, 4, 8, 13]) assert.match(svg, new RegExp(`fill="${C.muted}"[^>]*>${d}<`));
    assert.match(svg, new RegExp(`fill="${C.text}"[^>]*>18<`));
    assert.doesNotMatch(svg, /scaled with demand|>today<|>nov 19</);
  });
});

describe("control plane about", () => {
  test("the first row with a url becomes the control plane's link; none, no href", () => {
    assert.deepEqual(aboutLink(config), { text: "sohanpatil.dev", href: "https://sohanpatil.dev" });
    const noLink = { ...config, about: { ...config.about, rows: [{ label: "learning", tags: ["Go"] }] } };
    assert.equal(aboutLink(noLink), undefined);
  });

  test("draws headline, status, labels and tags; the link text is peach, nothing underlined", () => {
    const svg = byName("control-plane").svg;
    assert.match(svg, />I build cloud infra and the apps that run on it\.</);
    assert.match(svg, new RegExp(`<tspan fill="${C.green}">Ready</tspan> · open to roles`));
    for (const l of ["portfolio", "learning", "off-duty"]) assert.match(svg, new RegExp(`fill="${C.muted}"[^>]*>${l}<`));
    for (const t of ["Go", "Rust", "Kubernetes", "CKAD", "Rubik’s", "Legos", "Balisongs"]) assert.match(svg, new RegExp(`>${t}</text>`));
    assert.match(svg, new RegExp(`fill="${C.link}"[^>]*>sohanpatil\.dev<`));
    assert.doesNotMatch(svg, /underline/);
  });

  test("rows read as plain text in the alt", () => {
    assert.equal(aboutRowPlain({ label: "learning", tags: ["Go", "Rust"] }), "learning: Go, Rust");
    assert.equal(aboutRowPlain({ label: "portfolio", text: "x.dev", url: "https://x.dev", note: "runs" }), "portfolio: x.dev, runs");
    assert.match(byName("control-plane").alt, /^About: I build cloud infra and the apps that run on it\. Ready · open to roles\. portfolio: .*Opens sohanpatil\.dev\.$/);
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
    assert.equal(refreshLabel(wf("7 * * * *")), "1h");
    assert.equal(refreshLabel(wf("17 */6 * * *")), "6h");
    assert.equal(refreshLabel(wf("*/30 * * * *")), "30m");
    assert.equal(refreshLabel(join(dir, "missing.yml")), "6h");
  });

  test("the real workflow runs every 6 hours", () => {
    assert.equal(refreshLabel(), "6h");
  });
});
