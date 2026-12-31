/**
 * Open source: merged pull requests in projects I don't own.
 *
 *   renderOpenSourceSVG({ mode: 'dark', layout: 'wide', data })  → SVG string
 *
 * Three totals (projects, merged PRs, combined stars) that count every project, then the nine with the
 * most stars (logo, name, stars, merged PRs), the latest merge, and the PRs still in review.
 * Wide (800): 3×3 tiles. Compact (400): one grouped list.
 *
 * Everything comes from profile.json's `openSource` (fetch-data.ts), refreshed by the scheduled workflow.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GlassDoc, PAD, RADIUS, WIDTH, fmt, glyph, wrap, type Box, type Layout, type Mode } from './glass/index.ts';
import { logoBase, type FetchedProfileData, type OpenSourceData } from './fetch-data.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROFILE_JSON_PATH = path.resolve(__dirname, '../data/profile.json');

export interface OpenSourceOptions {
  mode?: Mode;
  layout?: Layout;
  data?: Pick<FetchedProfileData, 'openSource'>;
}

const MAX_PROJECTS = 9;
const MAX_REVIEW_NAMES = 8;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Names for repositories whose own name says too little. */
const DISPLAY_NAMES: Record<string, string> = {
  'vuejs/language-tools': 'Vue language-tools',
  'qbittorrent/qBittorrent': 'qBittorrent',
  'chakra-ui/ark': 'Ark UI',
  'chakra-ui/panda': 'Panda CSS',
  'honojs/middleware': 'Hono',
  'ionic-team/capacitor-plugins': 'Capacitor',
  'formio/react': 'Form.io',
};
/** These repo names alone would mislead ("react" is not React), so they keep their owner. */
const GENERIC = /^(react|vue|angular|svelte|core|docs?|website|web|app|api|cli|sdk|ui|middleware|plugins?|primitives|examples?|monorepo)$/i;

function displayName(repo: string): string {
  const name = repo.split('/')[1];
  return DISPLAY_NAMES[repo] ?? (GENERIC.test(name) ? repo : name);
}

/** 21652 → "21.7k", 790 → "790". */
function stars(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n);
}

/** "fix(scope): do a thing" / "[pkg] Do a thing" → "Do a thing". */
export function cleanTitle(title: string): string {
  const s = title.replace(/^\[[^\]]+\]\s*/, '').replace(/^[a-z]+(\([^)]*\))?!?:\s+/i, '').replace(/`/g, '').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : title;
}

function loadOpenSource(data?: Pick<FetchedProfileData, 'openSource'>): OpenSourceData {
  const os = (data ?? JSON.parse(fs.readFileSync(PROFILE_JSON_PATH, 'utf8'))).openSource;
  if (!os?.projects?.length) throw new Error('[opensource] data/profile.json has no openSource data; run "npm run fetch" with GITHUB_TOKEN set');
  return os;
}

function logoDataUri(repo: string): string | null {
  for (const [ext, mime] of [['png', 'image/png'], ['jpg', 'image/jpeg']]) {
    const file = `${logoBase(repo)}.${ext}`;
    if (fs.existsSync(file)) return `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
  }
  return null;
}

/** Project logo with rounded corners, or its first letter on a neutral tile. */
function logo(d: GlassDoc, repo: string, name: string, x: number, y: number, s: number, container: Box): void {
  const r = Math.round(s * 0.28);
  const uri = logoDataUri(repo);
  if (uri) {
    const clip = d.id('l');
    d.addDef(`<clipPath id="${clip}"><rect x="${fmt(x)}" y="${fmt(y)}" width="${s}" height="${s}" rx="${r}"/></clipPath>`);
    d.add(`<image x="${fmt(x)}" y="${fmt(y)}" width="${s}" height="${s}" clip-path="url(#${clip})" href="${uri}"/>`);
  }
  d.add(
    `<rect x="${fmt(x + 0.5)}" y="${fmt(y + 0.5)}" width="${s - 1}" height="${s - 1}" rx="${r}" fill="${uri ? 'none' : d.t.fill}" fill-opacity="${fmt(d.t.fillOpacity * 1.1)}"` +
      ` stroke="${d.t.hairline}" stroke-opacity="${fmt(d.t.hairlineOpacity)}"/>`
  );
  if (!uri) {
    d.text({ x: x + s / 2, y: y + s / 2 + 5.5, text: name[0].toUpperCase(), size: 15, weight: 600, cut: 'text', anchor: 'middle', color: d.t.textSecondary, container });
  }
}

const LINE = { size: 13, cut: 'text' as const, ls: 0 };
const LINE_H = 19;
const LINE_INDENT = 28;

export function renderOpenSourceSVG(options: OpenSourceOptions = {}): string {
  const { mode = 'dark', layout = 'wide' } = options;
  const os = loadOpenSource(options.data);
  const wide = layout === 'wide';
  const W = WIDTH[layout];
  const P = PAD[layout];
  // Sheet rhythm (padding, header, title baseline, tile gap) matches "At a glance".
  const pad = wide ? 20 : 14;
  const headerH = wide ? 66 : 58;
  const gap = wide ? 12 : 0;
  const innerW = W - P * 2 - pad * 2;

  const top = os.projects.slice(0, MAX_PROJECTS);
  const cols = wide ? 3 : 1;
  const tileH = wide ? 64 : 46;
  const statsH = wide ? 72 : 70;
  const rows = Math.ceil(top.length / cols);
  const gridH = rows * tileH + (rows - 1) * gap;

  // Footer lines are laid out first: their number decides the card height.
  const lineW = innerW - LINE_INDENT;
  const latestText = `Latest: ${cleanTitle(os.latest.title)}`;
  const latestLines = wide ? [latestText] : wrap(latestText, lineW, { ...LINE, weight: 500 }).slice(0, 3);
  const names = os.inReview.map((p) => displayName(p.repo));
  const hidden = names.length - MAX_REVIEW_NAMES;
  const reviewText = `${os.openPrs} more in review: ${names.slice(0, MAX_REVIEW_NAMES).join(', ')}${hidden > 0 ? ` and ${hidden} more` : ''}`;
  const reviewLines = os.openPrs ? wrap(reviewText, lineW, { ...LINE, weight: 400 }) : [];
  const latestH = latestLines.length * LINE_H + (wide ? 0 : LINE_H);
  const footH = 18 + latestH + (reviewLines.length ? 9 + reviewLines.length * LINE_H : 0) - 10;
  const sheetH = headerH + statsH + gridH + footH + pad + 6;

  const totalStars = os.projects.reduce((n, p) => n + p.stars, 0);
  const d = new GlassDoc({
    width: W,
    height: P * 2 + sheetH,
    mode,
    title: 'Open source',
    desc:
      `${os.mergedPrs} merged pull requests in ${os.projects.length} open-source projects I don't own, including ` +
      `${top.map((p) => displayName(p.repo)).join(', ')}. ${latestText}.${reviewLines.length ? ` ${reviewText}.` : ''}`,
  });
  const t = d.t;
  const sheet = d.panel({ x: P, y: P, w: W - P * 2, h: sheetH, r: RADIUS.panel + 4 });
  const left = sheet.x + pad;
  const right = left + innerW;

  // Header: title left; what is counted, and the link arrow, right.
  const titleY = sheet.y + (wide ? 44 : 38);
  const note =
    os.projects.length > top.length ? `Top ${top.length} of ${os.projects.length} by stars` : wide ? 'Merged into projects I don’t own' : 'See all PRs';
  d.text({ x: left, y: titleY, text: 'Open source', style: 'title', container: sheet });
  glyph(d, 'arrowUpRight', { x: right - 17, y: titleY - 13, size: 17, color: t.textTertiary });
  d.text({ x: right - 22, y: titleY, text: note, style: 'caption', anchor: 'end', color: t.textTertiary, maxWidth: innerW - 170, container: sheet });

  // Totals.
  let y = sheet.y + headerH;
  const statW = (innerW + 12) / 3;
  const totals = [
    [String(os.projects.length), wide ? 'projects contributed to' : 'projects'],
    [String(os.mergedPrs), wide ? 'merged pull requests' : 'merged PRs'],
    [totalStars >= 10000 ? `${Math.floor(totalStars / 1000)}k` : stars(totalStars), wide ? 'combined stars' : 'stars'],
  ];
  totals.forEach(([value, label], i) => {
    const colX = left + i * statW;
    const x = i ? colX + 10 : colX;
    if (i) d.separator(colX - 6, y + 4, colX - 6, y + 52);
    d.text({ x, y: y + 32, text: value, style: 'number', maxWidth: statW - 24, container: sheet });
    d.text({ x, y: y + 53, text: label, style: 'callout', color: t.textSecondary, maxWidth: statW - 24, container: sheet });
  });
  y += statsH;

  // Projects.
  const tileW = (innerW - gap * (cols - 1)) / cols;
  const list = wide ? null : d.panel({ x: left, y, w: innerW, h: gridH, r: RADIUS.inner + 4, strong: true, flat: true });
  const size = wide ? 36 : 28;
  const inset = wide ? 14 : 12;
  top.forEach((p, i) => {
    const x = left + (i % cols) * (tileW + gap);
    const ty = y + Math.floor(i / cols) * (tileH + gap);
    const box = list ?? d.panel({ x, y: ty, w: tileW, h: tileH, r: RADIUS.inner + 4, strong: true, flat: true });
    const name = displayName(p.repo);
    const nameX = x + inset + size + 12;
    const end = x + tileW - inset;
    const merged = `${p.prs} merged`;
    logo(d, p.repo, name, x + inset, ty + (tileH - size) / 2, size, box);
    if (wide) {
      const metaY = ty + 47;
      d.text({ x: nameX, y: ty + 28, text: name, size: 14.5, weight: 600, cut: 'text', ls: -0.15, maxWidth: end - nameX, overflow: 'shrink', minSize: 13, container: box });
      glyph(d, 'star', { x: nameX - 1, y: metaY - 10.5, size: 13, color: t.textTertiary, weight: 1.3 });
      const s = d.text({ x: nameX + 16, y: metaY, text: stars(p.stars), style: 'caption', color: t.textSecondary, container: box });
      d.text({ x: nameX + 28 + s.width, y: metaY, text: merged, style: 'caption', color: t.textTertiary, maxWidth: end - nameX - 28 - s.width, container: box });
    } else {
      const base = ty + tileH / 2 + 5;
      const starX = end - 116;
      if (i) d.separator(nameX, ty, end, ty);
      d.text({ x: nameX, y: base, text: name, size: 14, weight: 600, cut: 'text', ls: -0.15, maxWidth: starX - nameX - 8, overflow: 'shrink', minSize: 12, container: box });
      glyph(d, 'star', { x: starX, y: base - 10.5, size: 13, color: t.textTertiary, weight: 1.3 });
      d.text({ x: starX + 16, y: base, text: stars(p.stars), style: 'caption', color: t.textSecondary, container: box });
      d.text({ x: end, y: base, text: merged, style: 'caption', anchor: 'end', color: t.textTertiary, container: box });
    }
  });
  y += gridH + 18;

  // Latest merge, then what is still in review.
  const [, month, day] = os.latest.mergedAt.slice(0, 10).split('-').map(Number);
  const meta = `${displayName(os.latest.repo)} · ${MONTHS[month - 1]} ${day}`;
  const metaW = d.measure({ text: meta, style: 'caption' });
  const textX = left + LINE_INDENT;
  glyph(d, 'merge', { x: left, y: y + 2, size: 16 });
  latestLines.forEach((text, i) =>
    d.text({ x: textX, y: y + 14 + i * LINE_H, text, ...LINE, weight: 500, maxWidth: wide ? lineW - metaW - 16 : lineW, overflow: 'ellipsis', container: sheet })
  );
  if (wide) d.text({ x: right, y: y + 14, text: meta, style: 'caption', anchor: 'end', color: t.textTertiary, container: sheet });
  else d.text({ x: textX, y: y + 14 + latestLines.length * LINE_H, text: meta, style: 'caption', color: t.textTertiary, maxWidth: lineW, overflow: 'ellipsis', container: sheet });
  if (reviewLines.length) {
    y += latestH + 9;
    glyph(d, 'branch', { x: left, y: y + 2, size: 16, color: t.textTertiary });
    reviewLines.forEach((text, i) => d.text({ x: textX, y: y + 14 + i * LINE_H, text, ...LINE, weight: 400, color: t.textSecondary, maxWidth: lineW, container: sheet }));
  }

  return d.render();
}
