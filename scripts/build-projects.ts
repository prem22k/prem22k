/**
 * Selected Work — Liquid Glass project showcase cards.
 *
 * One 400px SVG per project: a macOS "app window" panel (toolbar with traffic lights + URL capsule, the
 * product screenshot inset with a rounded clip) and an info panel (neutral index tile, name, tagline,
 * what it does in plain words, three numbers). The README places two per row on desktop and stacks them
 * on phones. The whole card is one link, hinted by the arrow. Project identity comes from the screenshot,
 * not from colour.
 *
 * Screenshots are committed, pre-cropped (2.2:1, top-anchored) and pre-resized inputs in data/shots/
 * (<slug>-compact.webp), base64-embedded so the card renders inside GitHub's <img>. Project facts are copied (tightened, never invented) from the portfolio's
 * content/projects.json so the build has no dependency on the portfolio folder.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GlassDoc, WIDTH, PAD, GAP, fmt, formatNumber, glyph, wrap, type Box, type Mode } from './glass/index.ts';
import type { FetchedProfileData, OpenSourceData } from './fetch-data.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT_DIR, 'assets');
const SHOTS_DIR = path.join(ROOT_DIR, 'data', 'shots');
const PROFILE_JSON_PATH = path.join(ROOT_DIR, 'data', 'profile.json');

export const PROJECT_SLUGS = ['zync', 'mahayuddh', 'nexus', 'servx'] as const;
export type ProjectSlug = (typeof PROJECT_SLUGS)[number];

/** A fixed fact, or a count refreshed from GitHub on every run (`live`). */
type Stat = { label: string } & ({ value: string } | { live: keyof OpenSourceData['authored'] });

interface Project {
  title: string;
  tagline: string;
  /** What it does, in plain words (at most two lines on the card). */
  line: string;
  /** One-sentence description (for <desc> and the README). */
  description: string;
  /** Shown in the URL capsule; null → native app window title instead. */
  domain: string | null;
  stats: [Stat, Stat, Stat];
}

export const PROJECTS: Record<ProjectSlug, Project> = {
  zync: {
    title: 'Zync',
    tagline: 'Remote Collaboration',
    line: 'Plan projects, chat, write notes and meet in one workspace, synced live for the whole team.',
    description:
      'A collaborative workspace that brings project planning, communication, GitHub activity, notes, tasks, and meetings into one place for distributed teams.',
    domain: 'zync-meet.vercel.app',
    stats: [
      { value: '124+', label: 'API endpoints' },
      { value: '4', label: 'Real-time channels' },
      { live: 'zyncPrs', label: 'My merged PRs' },
    ],
  },
  mahayuddh: {
    title: 'Mahayuddh',
    tagline: 'DSA Practice Arena',
    line: 'Daily timed LeetCode battles with your squad, with verified solves and shared streaks.',
    description:
      'A social DSA practice platform built around LeetCode, pairing daily timed battles with squad accountability, approach write-ups, and verified progress.',
    domain: 'mahayuddh.vercel.app',
    stats: [
      { value: '4,000+', label: 'Problems' },
      { value: '324', label: 'Automated tests' },
      { value: 'RLS', label: 'On every table' },
    ],
  },
  nexus: {
    title: 'NEXUS',
    tagline: 'Voice-First Desktop Companion',
    line: 'Talk to your computer to open apps, control media and map a codebase. Speech runs locally.',
    description:
      'A voice-first desktop assistant built in Rust and Tauri that runs code navigation, system automation, and architecture reviews through local speech models.',
    domain: null,
    stats: [
      { value: '8.4 ms', label: 'Wake-word latency' },
      { live: 'nexusLinuxCommits', label: 'My Linux commits' },
      { value: 'Rust', label: 'And Tauri' },
    ],
  },
  servx: {
    title: 'ServX',
    tagline: 'Infrastructure Command Center',
    line: 'Watch servers, databases and deployments in one place, and respond to incidents in real time.',
    description:
      'An infrastructure monitoring and incident-response suite (web app, CLI, and React SDK) for deployment monitoring, incident detection, and real-time telemetry.',
    domain: 'servx.vercel.app',
    stats: [
      { value: '3-in-1', label: 'Web, CLI, SDK' },
      { value: 'Live', label: 'SSE, WebSockets' },
      { live: 'servxPrs', label: 'My merged PRs' },
    ],
  },
};

// ── Assets ────────────────────────────────────────────────────────────────────

/** Aspect of the committed, pre-cropped screenshots (width / height). */
const SHOT_ASPECT = 2.2;

const shotCache = new Map<string, string>();

function shotDataUri(slug: ProjectSlug): string {
  const file = path.join(SHOTS_DIR, `${slug}-compact.webp`);
  let uri = shotCache.get(file);
  if (!uri) {
    uri = `data:image/webp;base64,${fs.readFileSync(file).toString('base64')}`;
    shotCache.set(file, uri);
  }
  return uri;
}

// ── Geometry ──────────────────────────────────────────────────────────────────

const W = WIDTH.compact;
const g = {
  pad: PAD.compact,
  gap: GAP.compact,
  /** Window: toolbar height, screenshot inset, corner radius. */
  toolbar: 32,
  inset: 6,
  winR: 18,
  /** Traffic lights. */
  lightR: 5,
  lightGap: 16,
  lightX: 17,
  /** URL capsule. */
  capsuleH: 22,
  capsuleMinW: 168,
  capsuleText: 12,
  /** Info panel: padding, index tile, then two lines of text and a row of numbers, 14px apart. */
  infoPad: 16,
  badge: 40,
  badgeR: 11,
  badgeText: 16,
  lineH: 20,
  statsH: 44,
} as const;

const SHOT_H = Math.round((W - g.pad * 2 - g.inset * 2) / SHOT_ASPECT);
const WINDOW_H = g.toolbar + SHOT_H + g.inset;
const INFO_H = g.infoPad * 2 + g.badge + 14 + g.lineH * 2 + 14 + g.statsH;
const CARD_H = g.pad + WINDOW_H + g.gap + INFO_H + g.pad;

// ── Pieces ────────────────────────────────────────────────────────────────────

function trafficLights(d: GlassDoc, win: Box): void {
  const cy = win.y + g.toolbar / 2;
  ['#FF5F57', '#FEBC2E', '#28C840'].forEach((c, i) => {
    const cx = win.x + g.lightX + i * g.lightGap;
    d.add(
      `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${g.lightR}" fill="${c}"/>` +
        `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(g.lightR - 0.35)}" fill="none" stroke="#000000" stroke-opacity="0.14" stroke-width="0.7"/>`
    );
  });
}

function lockGlyph(x: number, cy: number, color: string, s: number): string {
  const top = cy - 5.2 * s;
  const bodyY = top + 4.2 * s;
  return (
    `<path d="M${fmt(x + 1.9 * s)} ${fmt(bodyY)} V${fmt(top + 2.6 * s)} a${fmt(2.1 * s)} ${fmt(2.1 * s)} 0 0 1 ${fmt(4.2 * s)} 0 V${fmt(bodyY)}" stroke="${color}" stroke-width="${fmt(1.2 * s)}" fill="none"/>` +
    `<rect x="${fmt(x)}" y="${fmt(bodyY)}" width="${fmt(8 * s)}" height="${fmt(6.2 * s)}" rx="${fmt(1.6 * s)}" fill="${color}"/>`
  );
}

function toolbarCenter(d: GlassDoc, win: Box, p: Project): void {
  const cx = win.x + win.w / 2;
  const cy = win.y + g.toolbar / 2;
  const dark = d.mode === 'dark';
  if (!p.domain) {
    // Native app: window title.
    d.text({
      x: cx,
      y: cy + 4.5,
      text: p.title,
      size: 13,
      weight: 600,
      cut: 'text',
      ls: 0.4,
      anchor: 'middle',
      color: d.t.textSecondary,
      maxWidth: win.w / 2,
      container: win,
    });
    return;
  }
  const size = g.capsuleText;
  const textW = d.measure({ text: p.domain, size, weight: 500, cut: 'text', ls: 0 });
  const lockS = 0.9;
  const lockW = 8 * lockS;
  const inner = lockW + 6 + textW;
  const w = Math.max(g.capsuleMinW, Math.ceil(inner + 32));
  const x = cx - w / 2;
  const y = cy - g.capsuleH / 2;
  d.add(
    `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${g.capsuleH}" rx="${g.capsuleH / 2}" ` +
      `fill="${dark ? '#FFFFFF' : '#0B1020'}" fill-opacity="${dark ? 0.08 : 0.05}" ` +
      `stroke="${dark ? '#FFFFFF' : '#0B1020'}" stroke-opacity="${dark ? 0.09 : 0.06}"/>`
  );
  const sx = cx - inner / 2;
  d.add(lockGlyph(sx, cy, d.t.textTertiary, lockS));
  d.text({
    x: sx + lockW + 6,
    y: cy + size * 0.36,
    text: p.domain,
    size,
    weight: 500,
    cut: 'text',
    ls: 0,
    color: d.t.textSecondary,
    maxWidth: w - 24,
    container: win,
  });
}

/** Glass window with toolbar and the inset screenshot. Returns the window box. */
function appWindow(d: GlassDoc, slug: ProjectSlug): Box {
  const p = PROJECTS[slug];
  const x = g.pad;
  const y = g.pad;
  const w = W - g.pad * 2;
  const shotW = w - g.inset * 2;
  const shotH = SHOT_H;
  const win = d.panel({ x, y, w, h: WINDOW_H, r: g.winR });

  trafficLights(d, win);
  toolbarCenter(d, win, p);

  const sx = x + g.inset;
  const sy = y + g.toolbar;
  const r = g.winR - g.inset;
  const clip = d.id('shot');
  d.addDef(`<clipPath id="${clip}"><rect x="${fmt(sx)}" y="${fmt(sy)}" width="${fmt(shotW)}" height="${fmt(shotH)}" rx="${fmt(r)}"/></clipPath>`);
  d.add(
    `<image x="${fmt(sx)}" y="${fmt(sy)}" width="${fmt(shotW)}" height="${fmt(shotH)}" preserveAspectRatio="xMidYMin slice" clip-path="url(#${clip})" href="${shotDataUri(slug)}"/>`
  );
  const dark = d.mode === 'dark';
  d.add(
    `<rect x="${fmt(sx + 0.5)}" y="${fmt(sy + 0.5)}" width="${fmt(shotW - 1)}" height="${fmt(shotH - 1)}" rx="${fmt(r - 0.5)}" fill="none" ` +
      `stroke="${dark ? '#FFFFFF' : '#0B1020'}" stroke-opacity="${dark ? 0.12 : 0.1}"/>`
  );
  return win;
}

/** Index number on a neutral tile (same fill + hairline as icons.ts `glyphTile`). */
function indexBadge(d: GlassDoc, index: number, x: number, y: number, container: Box): void {
  const s = g.badge;
  d.add(
    `<rect x="${fmt(x)}" y="${fmt(y)}" width="${s}" height="${s}" rx="${g.badgeR}" fill="${d.t.fill}" fill-opacity="${fmt(d.t.fillOpacity * 1.1)}"` +
      ` stroke="${d.t.hairline}" stroke-opacity="${fmt(d.t.hairlineOpacity)}" stroke-width="1"/>`
  );
  d.text({
    x: x + s / 2,
    y: y + s / 2 + g.badgeText * 0.36,
    text: String(index).padStart(2, '0'),
    size: g.badgeText,
    weight: 600,
    cut: 'display',
    ls: -0.2,
    anchor: 'middle',
    color: d.t.text,
    tabular: true,
    maxWidth: s - 8,
    container,
  });
}

/** Badge + name + tagline. */
function identityBlock(d: GlassDoc, slug: ProjectSlug, index: number, x: number, y: number, container: Box, maxRight: number): void {
  const p = PROJECTS[slug];
  indexBadge(d, index, x, y, container);
  const tx = x + g.badge + 14;
  d.text({ x: tx, y: y + g.badge / 2 - 1, text: p.title, style: 'title', maxWidth: maxRight - tx - 24, container });
  d.text({
    x: tx,
    y: y + g.badge / 2 + 18,
    text: p.tagline,
    style: 'body',
    color: d.t.textSecondary,
    maxWidth: maxRight - tx,
    container,
  });
}

const LINE = { size: 14, weight: 400, cut: 'text', ls: 0 } as const;
const STAT_VALUE = { size: 18, weight: 700, cut: 'display', ls: -0.3 } as const;
const STAT_LABEL = { size: 12, weight: 500, cut: 'text', ls: 0.1 } as const;

function infoPanel(d: GlassDoc, slug: ProjectSlug, y: number, authored: OpenSourceData['authored'] | undefined): void {
  const p = PROJECTS[slug];
  const info = d.panel({ x: g.pad, y, w: W - g.pad * 2, h: INFO_H });
  const left = info.x + g.infoPad;
  const right = info.x + info.w - g.infoPad;
  const innerW = right - left;
  const top = info.y + g.infoPad;

  identityBlock(d, slug, PROJECT_SLUGS.indexOf(slug) + 1, left, top, info, right);
  glyph(d, 'arrowUpRight', { x: right - 17, y: top + 2, size: 17, color: d.t.textTertiary });

  const lines = wrap(p.line, innerW, LINE);
  if (lines.length > 2) throw new Error(`[projects] "${p.line}" needs ${lines.length} lines, the card has 2`);
  const lineY = top + g.badge + 14;
  lines.forEach((text, i) => d.text({ x: left, y: lineY + 14 + i * g.lineH, text, ...LINE, color: d.t.textSecondary, maxWidth: innerW, container: info }));

  // Three numbers, spread over the full width by their real text widths.
  const stats = p.stats.map((s) => {
    if ('value' in s) return s;
    if (!authored) throw new Error(`[projects] data/profile.json has no "${s.live}" count`);
    return { label: s.label, value: formatNumber(authored[s.live]) };
  });
  const widths = stats.map((s) => Math.ceil(Math.max(d.measure({ text: s.value, ...STAT_VALUE }), d.measure({ text: s.label, ...STAT_LABEL }))));
  const gapX = (innerW - widths.reduce((a, b) => a + b, 0)) / 2;
  if (gapX < 14) throw new Error(`[projects] stats do not fit for ${slug}`);
  const statY = lineY + g.lineH * 2 + 14;
  d.separator(left, statY - 4, right, statY - 4);
  let x = left;
  stats.forEach((s, i) => {
    d.text({ x, y: statY + 23, text: s.value, ...STAT_VALUE, maxWidth: widths[i], container: info });
    d.text({ x, y: statY + 41, text: s.label, ...STAT_LABEL, color: d.t.textSecondary, maxWidth: widths[i], container: info });
    x += widths[i] + gapX;
  });
}

// ── Public API ────────────────────────────────────────────────────────────────

export interface ProjectCardOptions {
  slug: ProjectSlug;
  mode?: Mode;
  data?: Pick<FetchedProfileData, 'openSource'>;
}

export function renderProjectCardSVG({ slug, mode = 'dark', data }: ProjectCardOptions): string {
  const p = PROJECTS[slug];
  if (!p) throw new Error(`[projects] unknown project slug "${slug}"`);
  const profile = data ?? JSON.parse(fs.readFileSync(PROFILE_JSON_PATH, 'utf8'));
  const d = new GlassDoc({ width: W, height: CARD_H, mode, title: `${p.title}: ${p.tagline}`, desc: p.description });
  const win = appWindow(d, slug);
  infoPanel(d, slug, win.y + win.h + g.gap, profile.openSource?.authored);
  return d.render();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  fs.mkdirSync(ASSETS_DIR, { recursive: true });
  for (const slug of PROJECT_SLUGS) {
    for (const mode of ['dark', 'light'] as const) {
      const name = `project-${slug}-compact-${mode}.svg`;
      const svg = renderProjectCardSVG({ slug, mode });
      fs.writeFileSync(path.join(ASSETS_DIR, name), svg);
      console.log(`✓ assets/${name} ${W}×${CARD_H} (${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB)`);
    }
  }
}
