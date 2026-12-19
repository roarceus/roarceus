import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { parse } from "yaml";

export interface Rack {
  name: string;
  pods: string[];
}

/** A row in the control plane's configmap/about: a label with either text (optionally a link and a note) or tags. */
export type AboutRow =
  | { label: string; text: string; url?: string; note?: string }
  | { label: string; tags: string[] };

export interface About {
  headline: string;
  status?: string; // "Ready · open to roles": the part before the first " · " is drawn green, after a dot
  rows: AboutRow[];
}

export interface Link {
  route: string;
  label: string;
  url: string;
}

export interface Config {
  username: string;
  context: string;
  timezone: string;
  greeting: string;
  tagline: string;
  images: { wave: string; coding: string };
  about: About;
  racks: Rack[];
  featured: {
    name: string;
    deployment: string;
    url: string;
    description: string;
    logo: string;
  };
  links: Link[];
  stats: { count_private: boolean };
  languages: {
    hide: string[];
    size_weight: number;
    count_weight: number;
    count: number;
  };
  trophies: { show: "earned" };
}

/** Collects every problem in the config, then throws once with the full list. */
class Checker {
  errors: string[] = [];

  private at(obj: unknown, path: string): unknown {
    let cur: unknown = obj;
    for (const key of path.split(".")) {
      if (cur === null || typeof cur !== "object") return undefined;
      cur = (cur as Record<string, unknown>)[key];
    }
    return cur;
  }

  str(obj: unknown, path: string): void {
    const v = this.at(obj, path);
    if (typeof v !== "string" || v.trim() === "") {
      this.errors.push(`${path}: expected a non-empty string, got ${describe(v)}`);
    }
  }

  num(obj: unknown, path: string, opts: { int?: boolean; min?: number } = {}): void {
    const v = this.at(obj, path);
    if (typeof v !== "number" || !Number.isFinite(v)) {
      this.errors.push(`${path}: expected a number, got ${describe(v)}`);
    } else if (opts.int && !Number.isInteger(v)) {
      this.errors.push(`${path}: expected a whole number, got ${v}`);
    } else if (opts.min !== undefined && v < opts.min) {
      this.errors.push(`${path}: must be at least ${opts.min}, got ${v}`);
    }
  }

  bool(obj: unknown, path: string): void {
    const v = this.at(obj, path);
    if (typeof v !== "boolean") this.errors.push(`${path}: expected true or false, got ${describe(v)}`);
  }

  list(obj: unknown, path: string, opts: { nonEmpty?: boolean } = {}): unknown[] {
    const v = this.at(obj, path);
    if (!Array.isArray(v)) {
      this.errors.push(`${path}: expected a list, got ${describe(v)}`);
      return [];
    }
    if (opts.nonEmpty && v.length === 0) this.errors.push(`${path}: must not be empty`);
    return v;
  }

  strList(obj: unknown, path: string, opts: { nonEmpty?: boolean } = {}): void {
    this.list(obj, path, opts).forEach((item, i) => {
      if (typeof item !== "string" || item.trim() === "") {
        this.errors.push(`${path}[${i}]: expected a non-empty string, got ${describe(item)}`);
      }
    });
  }

  file(obj: unknown, path: string, baseDir: string): void {
    const v = this.at(obj, path);
    if (typeof v === "string" && v.trim() !== "" && !existsSync(resolve(baseDir, v))) {
      this.errors.push(`${path}: file not found: ${v}`);
    }
  }
}

function describe(v: unknown): string {
  if (v === undefined) return "nothing (key missing)";
  if (v === null) return "null";
  if (Array.isArray(v)) return "a list";
  return `${typeof v} ${JSON.stringify(v)}`;
}

function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function validateConfig(raw: unknown, baseDir: string): Config {
  const c = new Checker();
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("profile.config.yaml: expected a mapping at the top level");
  }

  for (const key of ["username", "context", "timezone", "greeting", "tagline"]) c.str(raw, key);
  const tz = (raw as Record<string, unknown>).timezone;
  if (typeof tz === "string" && tz.trim() !== "" && !isValidTimeZone(tz)) {
    c.errors.push(`timezone: "${tz}" is not a valid IANA time zone (for example America/Los_Angeles)`);
  }

  c.str(raw, "images.wave");
  c.str(raw, "images.coding");
  c.file(raw, "images.wave", baseDir);
  c.file(raw, "images.coding", baseDir);

  c.str(raw, "about.headline");
  if ((raw as { about?: { status?: unknown } }).about?.status !== undefined) c.str(raw, "about.status");
  c.list(raw, "about.rows", { nonEmpty: true }).forEach((row, i) => {
    const at = `about.rows.${i}`;
    c.str(raw, `${at}.label`);
    const r = (row ?? {}) as Record<string, unknown>;
    const hasText = r.text !== undefined;
    const hasTags = r.tags !== undefined;
    if (hasText === hasTags) {
      c.errors.push(`${at}: give either text or tags, not ${hasText ? "both" : "neither"}`);
      return;
    }
    if (hasTags) {
      c.strList(raw, `${at}.tags`, { nonEmpty: true });
      for (const k of ["url", "note"]) if (r[k] !== undefined) c.errors.push(`${at}.${k}: only a text row can have ${k}`);
    } else {
      c.str(raw, `${at}.text`);
      for (const k of ["url", "note"]) if (r[k] !== undefined) c.str(raw, `${at}.${k}`);
    }
  });

  const racks = c.list(raw, "racks", { nonEmpty: true });
  const rackNames = new Set<string>();
  racks.forEach((_, i) => {
    c.str(raw, `racks.${i}.name`);
    c.strList(raw, `racks.${i}.pods`, { nonEmpty: true });
    const name = (racks[i] as Record<string, unknown> | null)?.name;
    if (typeof name === "string") {
      if (rackNames.has(name)) c.errors.push(`racks.${i}.name: duplicate rack name "${name}"`);
      rackNames.add(name);
    }
  });

  for (const key of ["name", "deployment", "url", "description", "logo"]) c.str(raw, `featured.${key}`);
  c.file(raw, "featured.logo", baseDir);

  const links = c.list(raw, "links", { nonEmpty: true });
  const routes = new Set<string>();
  links.forEach((_, i) => {
    for (const key of ["route", "label", "url"]) c.str(raw, `links.${i}.${key}`);
    const route = (links[i] as Record<string, unknown> | null)?.route;
    if (typeof route === "string") {
      if (!/^[a-z0-9-]+$/.test(route)) {
        c.errors.push(`links.${i}.route: "${route}" may only use lowercase letters, digits and dashes (it becomes a file name)`);
      }
      if (routes.has(route)) c.errors.push(`links.${i}.route: duplicate route "${route}"`);
      routes.add(route);
    }
  });

  c.bool(raw, "stats.count_private");

  c.strList(raw, "languages.hide");
  c.num(raw, "languages.size_weight", { min: 0 });
  c.num(raw, "languages.count_weight", { min: 0 });
  c.num(raw, "languages.count", { int: true, min: 1 });

  const show = (raw as { trophies?: { show?: unknown } }).trophies?.show;
  if (show !== "earned") c.errors.push(`trophies.show: only "earned" is supported, got ${describe(show)}`);

  if (c.errors.length > 0) {
    throw new Error(
      `profile.config.yaml has ${c.errors.length} problem(s):\n` + c.errors.map((e) => `  - ${e}`).join("\n"),
    );
  }
  return raw as Config;
}

export function loadConfig(path = "profile.config.yaml"): Config {
  const full = resolve(path);
  if (!existsSync(full)) throw new Error(`Config file not found: ${full}`);
  let raw: unknown;
  try {
    raw = parse(readFileSync(full, "utf8"));
  } catch (err) {
    throw new Error(`profile.config.yaml is not valid YAML: ${(err as Error).message}`);
  }
  return validateConfig(raw, dirname(full));
}
