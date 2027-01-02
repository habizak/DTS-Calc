// Static scan of an app's source for MONOFORM rule violations (agent/rules.md).
// CSS is parsed into blocks (needed for @keyframes and viewport units). TSX/JSX/HTML are scanned for
// inline CSS properties, <style> blocks, and Tailwind class tokens inside string literals.
// TS/TSX/JSX are also scanned for colour literals in any string (meta theme-color, canvas fills) and for unitless
// numbers on spacing and font-size props in style objects (React reads them as px).
// Ratchet: baseline stores a count per file + rule. More than the baseline fails; fewer asks you to tighten.
// Apps run their synced copy: node .monoform/tools/scan.mjs . (the colour values live in .monoform/theme.css and theme.json).
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, basename, extname, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
const SKIP_DIRS = new Set(['node_modules', '.next', '.git', 'dist', 'build', 'out', 'coverage', 'docs', 'tasks', 'e2e', 'tests', 'test', '__tests__', '.cursor', '.github', 'supabase', 'migrations']);
const EXTS = new Set(['.css', '.html', '.tsx', '.jsx', '.ts']);
const SCALE_REM = new Set(['0.8125', '1', '1.1875', '1.4375', '1.75', '2.0625'])
// Steps the scale no longer has. A var() to one fails silently and a Tailwind class falls back to Tailwind's own size.
const REMOVED_STEP = /--(?:text|lh)-(?:xs|xl|3xl)(?![\w-])/;
const SPACE_SCALE = new Set(['0', '0.5', '1', '2', '3', '4', '6', '8', '10', '16']);
const MOTION_PROPS = new Set(['transform', 'clip-path', 'opacity', 'visibility', 'translate', 'scale', 'rotate', 'animation-timing-function']);
const SMOOTH_PROPS = new Set(['transform', 'translate', 'scale', 'background-color', 'color']);
const PALETTE = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';

export const RULES = {
  'no-shadow': 'No shadows, glows or drop-shadows.',
  'no-gradient': 'No gradients.',
  'radius': 'Radius is 0, or 9999 on badges and icon-only buttons.',
  'font-weight': 'Weights are 400 / 500 / 700 only.',
  'font-family': 'JetBrains Mono, Silkscreen for large display (Noto Sans Arabic for Arabic) only.',
  'font-size': 'Sizes come from the rem scale (s, m, l, 2xl, 4xl, 5xl). No px.',
  'letter-spacing': 'Tracking is 0, -0.01em (4xl+) or 0.05em (uppercase s labels).',
  'no-italic': 'No italics in UI (taglines and block quotes only).',
  'no-easing': 'No easing keywords or curves of your own. Motion is steps(); press and drag use var(--motion-curve).',
  'stepped-only': 'Animations use steps() (marquee: linear infinite alternate).',
  'transition': 'No transitions on hover or colour, none of width, height or margin. steps() on transform, clip-path, opacity, visibility; press and drag use var(--motion-curve).',
  'keyframe-props': 'Animate only transform, clip-path, opacity, visibility.',
  'reduced-motion': 'Motion needs a prefers-reduced-motion rule.',
  'colour-literal': 'Colours are roles (var(--color-*)), not hex/rgb/hsl. Outside CSS, import them from .monoform/theme.json.',
  'spacing': 'Spacing comes from the rem scale. px only for 1px/2px borders.',
  'viewport-unit': '100vh needs a dvh/svh partner.',
  'aria-live': 'aria-live is polite, never assertive (unless it is an error).',
  'google-fonts': 'No Google Fonts. Use the files in fonts/.',
  'ui-lock': 'Files in .monoform/ui must match .monoform/ui.lock.json. Change the design system, not the copy.',
};

// ---------- declaration checks: (prop, value) -> rule id | null ----------
const kebab = (p) => p.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
const num = (s) => parseFloat(s);
function checkDecl(prop, value) {
  const v = value.trim().replace(/\s*!important$/, '').toLowerCase();
  const out = [];
  switch (prop) {
    case 'box-shadow': case 'text-shadow': if (!/^(none|0|initial|unset|inherit)$/.test(v)) out.push('no-shadow'); break;
    case 'filter': case 'backdrop-filter': if (/drop-shadow\(/.test(v)) out.push('no-shadow'); break;
    case 'border-radius': case 'border-top-left-radius': case 'border-top-right-radius': case 'border-bottom-left-radius': case 'border-bottom-right-radius':
      if (!v.split(/[\s/]+/).every((p) => /^(0|0px|0rem|9999px|inherit|unset|initial)$/.test(p) || p.startsWith('var('))) out.push('radius'); break;
    case 'font-weight': if (/^(lighter|bolder)$/.test(v) || (/^\d+$/.test(v) && ![400, 500, 700].includes(+v))) out.push('font-weight'); break;
    case 'font-family': if (!/jetbrains mono|silkscreen|noto sans arabic/.test(v) && !/^(inherit|unset|initial)$/.test(v) && !v.startsWith('var(')) out.push('font-family'); break;
    case 'font-size': {
      const m = /^(-?[\d.]+)rem$/.exec(v);
      if (!(m && SCALE_REM.has(String(num(m[1])))) && !/^(inherit|unset|initial)$/.test(v) && !v.startsWith('var(')) out.push('font-size');
      break;
    }
    case 'letter-spacing': if (!/^(0|0em|0px|normal|-0\.01em|0\.05em|inherit|unset|initial)$/.test(v) && !v.startsWith('var(')) out.push('letter-spacing'); break;
    case 'font-style': if (/italic|oblique/.test(v)) out.push('no-italic'); break;
    case 'animation': case 'animation-timing-function': case 'transition': case 'transition-timing-function': {
      if (/(^|[\s,])(ease|ease-in|ease-out|ease-in-out)([\s,;]|$)|cubic-bezier\(/.test(v)) out.push('no-easing');
      else if (prop.startsWith('transition') && /(^|[\s,])linear([\s,;!]|$)/.test(v)) out.push('no-easing');
      if (prop.startsWith('animation') && v !== 'none' && !/^(0s|0ms|inherit|unset|initial)$/.test(v) && !v.includes('steps(') && !v.includes('step-end') && !v.includes('step-start')
        && !(/\blinear\b/.test(v) && /infinite/.test(v) || (prop === 'animation-timing-function' && v === 'linear'))) out.push('stepped-only');
      if (prop === 'transition') {
        const parts = v.split(/,(?![^(]*\))/).map((s) => s.trim());
        const bad = v !== 'none' && !/^(0s|0ms|inherit|unset|initial)$/.test(v) && parts.some((p) => {
          const propName = (p.match(/(^|\s)(all|[a-z-]+)(?=\s|$)/g) || []).map((s) => s.trim()).find((t) => !/^(\d|steps|linear|ease|step-)/.test(t) && !/^\d/.test(t));
          // Press and drag are smooth (MOT-18, MOT-19): the one curve, through its variable.
          if (p.includes('var(--motion-curve)')) return !SMOOTH_PROPS.has(propName || 'all');
          return !p.includes('steps(') || !MOTION_PROPS.has(propName || 'all');
        });
        if (bad) out.push('transition');
      }
      break;
    }
    case 'transition-property':
      if (/(^|[\s,])(all|width|height|min-height|max-height|margin[\w-]*|padding[\w-]*|top|right|bottom|left)([\s,;!]|$)/.test(v)) out.push('transition');
      break;
    case 'padding': case 'margin': case 'gap': case 'row-gap': case 'column-gap':
    case 'padding-top': case 'padding-right': case 'padding-bottom': case 'padding-left': case 'margin-top': case 'margin-right': case 'margin-bottom': case 'margin-left':
    case 'padding-inline': case 'padding-block': case 'margin-inline': case 'margin-block':
      if (!/^(0|auto|inherit|unset|initial)$/.test(v) && !v.includes('var(')) {
        const bad = [...v.matchAll(/(-?[\d.]+)(px|rem|em|pt)\b/g)].some(([, n, u]) =>
          u === 'px' ? ![0, 1, 2].includes(Math.abs(num(n))) : u === 'rem' ? !SPACE_SCALE.has(String(Math.abs(num(n)) * 4)) : num(n) !== 0);
        if (bad) out.push('spacing');
      }
      break;
    case 'height': case 'min-height': case 'max-height': if (/(^|[^\d.])100vh\b/.test(v)) out.push('viewport-unit'); break;
    default: break;
  }
  if (/(linear|radial|conic)-gradient\(/.test(v)) out.push('no-gradient');
  if (!prop.startsWith('--') && /(^|[^\w])(#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/.test(v) && /^(color|background|background-color|border|border-color|border-top|border-right|border-bottom|border-left|border-top-color|border-right-color|border-bottom-color|border-left-color|outline|outline-color|fill|stroke|caret-color|text-decoration-color|accent-color|column-rule-color)$/.test(prop)) out.push('colour-literal');
  if (/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(v)) out.push('google-fonts');
  if (REMOVED_STEP.test(v) && !out.includes('font-size')) out.push('font-size');
  return out;
}

// ---------- CSS parser (comments stripped, line numbers kept) ----------
function parseCss(text, lineOffset = 0) {
  const stripped = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  const findings = []; let sawMotion = false, sawReduced = /prefers-reduced-motion/.test(stripped);
  const stack = []; let buf = '', line = 1 + lineOffset, bufStart = line, inStr = null;
  const flushDecls = (body, startLine, ctx) => {
    let ln = startLine;
    for (const raw of body.split(';')) {
      const nl = (raw.match(/\n/g) || []).length;
      const d = /^\s*([-\w]+)\s*:\s*([\s\S]+?)\s*$/.exec(raw);
      if (d) {
        const prop = d[1].toLowerCase(), value = d[2];
        const at = ln + (raw.slice(0, raw.indexOf(d[1])).match(/\n/g) || []).length;
        if (/^(animation|animation-name|transition|transition-property)$/.test(prop) && !/^(none|0s|0ms)$/.test(value.trim())) sawMotion = true;
        if (ctx.keyframes) { if (!MOTION_PROPS.has(prop)) findings.push({ rule: 'keyframe-props', line: at, text: `${prop}: ${value}` }); else if (prop === 'animation-timing-function' && !value.includes('steps')) findings.push({ rule: 'stepped-only', line: at, text: `${prop}: ${value}` }); }
        for (const rule of checkDecl(prop, value)) findings.push({ rule, line: at, text: `${prop}: ${value.slice(0, 60)}` });
      }
      ln += nl;
    }
  };
  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i];
    if (ch === '\n') line++;
    if (inStr) { buf += ch; if (ch === inStr && stripped[i - 1] !== '\\') inStr = null; continue; }
    if (ch === '"' || ch === "'") { inStr = ch; buf += ch; continue; }
    if (ch === '{') {
      const prelude = buf.trim();
      stack.push({ prelude, keyframes: /^@(-\w+-)?keyframes/.test(prelude) || (stack.length && stack[stack.length - 1].keyframes), line });
      if (/^@(-\w+-)?keyframes/.test(prelude)) sawMotion = true;
      buf = ''; bufStart = line; continue;
    }
    if (ch === '}') { const top = stack.pop(); if (top && buf.trim()) flushDecls(buf, bufStart, top); buf = ''; bufStart = line; continue; }
    if (ch === ';' && stack.length === 0) { buf = ''; bufStart = line; continue; } // @import / @charset
    buf += ch;
  }
  // 100vh needs a dvh/svh partner in the same rule: re-check per block
  const blocks = stripped.split('}');
  let ln = 1 + lineOffset;
  for (const b of blocks) {
    if (/(^|[^\d.])100vh\b/.test(b) && !/\d(dvh|svh|lvh)\b/.test(b)) {
      const idx = b.search(/(^|[^\d.])100vh\b/); const at = ln + (b.slice(0, idx).match(/\n/g) || []).length;
      findings.push({ rule: 'viewport-unit', line: at, text: '100vh without dvh/svh in the same rule' });
    }
    ln += (b.match(/\n/g) || []).length;
  }
  // checkDecl already flags 100vh in height props; drop duplicates where a dvh partner exists
  const dedup = findings.filter((f) => !(f.rule === 'viewport-unit' && f.text !== '100vh without dvh/svh in the same rule'));
  const imports = [...stripped.matchAll(/@import[^;]*fonts\.googleapis\.com[^;]*;/g)].map((m) => ({ rule: 'google-fonts', line: 1 + lineOffset + (stripped.slice(0, m.index).match(/\n/g) || []).length, text: '@import Google Fonts' }));
  return { findings: [...dedup, ...imports], sawMotion, sawReduced };
}

// ---------- Tailwind class tokens ----------
const TW = [
  [/^(?:[\w-]+:)*shadow(?:-(?!none$).+)?$/, 'no-shadow'], [/^(?:[\w-]+:)*drop-shadow(?:-.+)?$/, 'no-shadow'],
  [/^(?:[\w-]+:)*(?:bg-gradient-|bg-(?:linear|radial|conic)-)/, 'no-gradient'], [/^(?:[\w-]+:)*(?:from|via|to)-/, 'no-gradient'],
  [/^(?:[\w-]+:)*rounded(?:-(?!none$|full$).+)?$/, 'radius'],
  [/^(?:[\w-]+:)*font-(?:thin|extralight|light|semibold|extrabold|black)$/, 'font-weight'],
  [/^(?:[\w-]+:)*font-(?:sans|serif)$/, 'font-family'],
  [/^(?:[\w-]+:)*text-(?:xs|sm|base|lg|xl|3xl|[6-9]xl)$/, 'font-size'], [/^(?:[\w-]+:)*text-\[[\d.]+(?:px|em|pt|%)\]$/, 'font-size'],
  [/^(?:[\w-]+:)*tracking-(?:tighter|tight|normal|wide|wider|widest|\[.+\])$/, 'letter-spacing'],
  [/^(?:[\w-]+:)*italic$/, 'no-italic'],
  [/^(?:[\w-]+:)*ease-(?:in|out|in-out|linear)$/, 'no-easing'],
  [/^(?:[\w-]+:)*transition(?:-(?!none$).+)?$/, 'transition'],
  [new RegExp(`^(?:[\\w-]+:)*(?:bg|text|border|ring|fill|stroke|outline|divide|decoration|caret|accent|placeholder|from|via|to)-(?:${PALETTE})-\\d+(?:/\\d+)?$`), 'colour-literal'],
  [/^(?:[\w-]+:)*(?:bg|text|border|ring|fill|stroke|outline|divide|decoration|caret|accent|placeholder)-\[(?:#|rgb|hsl)/, 'colour-literal'],
  [/^(?:[\w-]+:)*-?(?:p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y|space-x|space-y)-\[.+\]$/, 'spacing'],
  [/^(?:[\w-]+:)*h-screen$/, 'viewport-unit'],
];
const TW_SPACE = /^(?:[\w-]+:)*-?(?:p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y|space-x|space-y)-(\d+(?:\.\d+)?)$/;
// #rgb, #rgba, #rrggbb, #rrggbbaa standing alone (not part of a word or an id like #main), or rgb()/hsl() with a number.
const COLOUR_IN_STRING = /(?:^|[^\w&#-])#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})(?![\w-])|\b(?:rgba?|hsla?)\(\s*[\d.]/i;
const FONT_SHORTHAND = /^(?:(\d00)\s+)?(\d+(?:\.\d+)?(?:px|rem|pt))(?:\/[\d.]+\w*)?\s+((?:["']?[a-z][\w -]*["']?)(?:\s*,\s*["']?[a-z][\w -]*["']?)*)$/i;
const NUMERIC_STYLE = /(?:^|[{,\s])((?:padding|margin)(?:Top|Right|Bottom|Left|Inline|Block)?|gap|rowGap|columnGap|fontSize)\s*:\s*(-?\d+(?:\.\d+)?)(?=\s*[,}\n]|\s*$)/g;
function checkClass(tok) {
  const out = [];
  for (const [re, rule] of TW) if (re.test(tok)) out.push(rule);
  const sp = TW_SPACE.exec(tok); if (sp && !SPACE_SCALE.has(sp[1])) out.push('spacing');
  return out;
}

// ---------- non-CSS files ----------
const KNOWN_PROPS = ['box-shadow', 'text-shadow', 'filter', 'backdrop-filter', 'border-radius', 'font-weight', 'font-family', 'font-size', 'letter-spacing', 'font-style', 'animation', 'animation-timing-function', 'transition', 'transition-timing-function', 'transition-property', 'outline', 'outline-style', 'padding', 'margin', 'gap', 'background', 'background-image', 'height', 'min-height', 'max-height'];
function scanMarkup(text, ext) {
  const findings = []; let sawMotion = false, sawReduced = /prefers-reduced-motion/.test(text);
  const lines = text.split('\n');
  // <style> blocks → CSS parser
  for (const m of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
    const off = (text.slice(0, m.index).match(/\n/g) || []).length;
    const r = parseCss(m[1], off); findings.push(...r.findings); sawMotion ||= r.sawMotion;
  }
  const inlineStyle = new RegExp(`(?:^|[^\\w-])((?:${KNOWN_PROPS.map((p) => p.replace(/-([a-z])/g, (_, c) => `(?:-${c}|${c.toUpperCase()})`)).join('|')}))\\s*:\\s*(['"\`])([^'"\`]*)\\2`, 'g');
  lines.forEach((l, i) => {
    if (/aria-live\s*=\s*["{']*assertive/.test(l)) findings.push({ rule: 'aria-live', line: i + 1, text: l.trim().slice(0, 80) });
    if (/fonts\.googleapis\.com|next\/font\/google/.test(l)) findings.push({ rule: 'google-fonts', line: i + 1, text: l.trim().slice(0, 80) });
    for (const m of l.matchAll(inlineStyle)) {
      const prop = kebab(m[1]);
      for (const rule of checkDecl(prop, m[3])) findings.push({ rule, line: i + 1, text: `${prop}: ${m[3].slice(0, 60)}` });
      if (/^(animation|transition)$/.test(prop)) sawMotion = true;
    }
    for (const m of l.matchAll(/style\s*=\s*"([^"]*)"/g)) for (const d of m[1].split(';')) {
      const k = /^\s*([-\w]+)\s*:\s*(.+)$/.exec(d); if (k) for (const rule of checkDecl(k[1].toLowerCase(), k[2])) findings.push({ rule, line: i + 1, text: `${k[1]}: ${k[2].slice(0, 60)}` });
    }
    // Tailwind tokens from string literals and class attributes
    const strs = [...l.matchAll(/(["'`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]);
    if (ext !== '.html') {
      // A colour literal anywhere in a string: theme-color metas, canvas fills, boot scripts. One finding per line.
      if (!findings.some((f) => f.line === i + 1 && f.rule === 'colour-literal') && strs.some((x) => COLOUR_IN_STRING.test(x)))
        findings.push({ rule: 'colour-literal', line: i + 1, text: l.trim().slice(0, 80) });
      // A CSS font shorthand in a string, as canvas uses it: ctx.font = '12px monospace'.
      for (const x of strs) { const f = FONT_SHORTHAND.exec(x.trim()); if (f) { if (f[1]) for (const rule of checkDecl('font-weight', f[1])) findings.push({ rule, line: i + 1, text: x }); for (const rule of checkDecl('font-size', f[2])) findings.push({ rule, line: i + 1, text: x }); for (const rule of checkDecl('font-family', f[3])) findings.push({ rule, line: i + 1, text: x }); } }
      // A removed step read from script: getPropertyValue('--text-xs').
      if (strs.some((x) => /^(?:var\()?--(?:text|lh)-(?:xs|xl|3xl)\)?$/.test(x.trim()))) findings.push({ rule: 'font-size', line: i + 1, text: l.trim().slice(0, 80) });
      // Unitless numbers in a style object are px to React: padding: 32, fontSize: 14.
      for (const m of l.matchAll(NUMERIC_STYLE)) for (const rule of checkDecl(kebab(m[1]), `${m[2]}px`)) findings.push({ rule, line: i + 1, text: `${m[1]}: ${m[2]}` });
    }
    for (const s of strs) {
      if (s.length > 400) continue;
      for (const tok of s.split(/\s+/)) {
        if (!tok || tok.length > 60 || /[(){};,=<>]/.test(tok.replace(/\[[^\]]*\]/g, ''))) continue;
        for (const rule of checkClass(tok)) findings.push({ rule, line: i + 1, text: tok });
        if (/^(?:[\w-]+:)*(?:animate-|motion-)/.test(tok) || /^(?:[\w-]+:)*transition/.test(tok)) sawMotion = true;
      }
    }
  });
  return { findings, sawMotion, sawReduced };
}

function* walk(dir, base = dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n); const st = statSync(p);
    if (st.isDirectory()) { if (!SKIP_DIRS.has(n) && !n.startsWith('.')) yield* walk(p, base); }
    else if (EXTS.has(extname(n)) && !/\.(test|spec|stories)\./.test(n) && !/\.min\./.test(n)) yield p;
  }
}

// The shared components in an app are a generated copy. Every file must match the sha256 in the lock, and no other file may sit there.
function uiLockFindings(dir) {
  const lockPath = join(dir, '.monoform', 'ui.lock.json'); const uiDir = join(dir, '.monoform', 'ui');
  const out = [];
  if (!existsSync(lockPath)) return existsSync(uiDir) ? [{ rule: 'ui-lock', line: 0, text: '.monoform/ui exists but .monoform/ui.lock.json is missing' }] : out;
  const listed = JSON.parse(readFileSync(lockPath, 'utf8')).files || {};
  for (const [rel, want] of Object.entries(listed)) {
    const p = join(uiDir, rel);
    if (!existsSync(p)) out.push({ rule: 'ui-lock', line: 0, text: `${rel} is in the lock but missing` });
    else if (createHash('sha256').update(readFileSync(p)).digest('hex') !== want) out.push({ rule: 'ui-lock', line: 0, text: `${rel} was edited (hash differs from the lock)` });
  }
  const all = (d) => (existsSync(d) ? readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? all(join(d, n)) : [relative(uiDir, join(d, n)).split('\\').join('/')])) : []);
  for (const rel of all(uiDir)) if (!(rel in listed)) out.push({ rule: 'ui-lock', line: 0, text: `${rel} is not in the lock` });
  return out;
}

export function scanDir(dir) {
  const files = {}; let motion = false, reduced = false;
  const lock = uiLockFindings(dir); if (lock.length) files['.monoform/ui.lock.json'] = lock;
  for (const f of walk(dir)) {
    const text = readFileSync(f, 'utf8'); const ext = extname(f);
    const r = ext === '.css' ? parseCss(text) : scanMarkup(text, ext);
    motion ||= r.sawMotion; reduced ||= r.sawReduced;
    if (r.findings.length) files[relative(dir, f)] = r.findings;
  }
  if (motion && !reduced) files['(app)'] = [{ rule: 'reduced-motion', line: 0, text: 'animations found, no prefers-reduced-motion rule in any scanned file' }];
  return files;
}

const count = (files) => { const c = {}; for (const [f, list] of Object.entries(files)) for (const x of list) { const k = `${f}::${x.rule}`; c[k] = (c[k] || 0) + 1; } return c; };

export function evaluateScan(files, baseline = {}) {
  const now = count(files); const fail = [], tighten = [];
  for (const [k, n] of Object.entries(now)) { const b = baseline[k] || 0; if (n > b) fail.push({ key: k, now: n, base: b }); else if (n < b) tighten.push({ key: k, now: n, base: b }); }
  for (const k of Object.keys(baseline)) if (!(k in now)) tighten.push({ key: k, now: 0, base: baseline[k] });
  return { now, fail, tighten };
}

export async function runScan({ dir, name, update = false, baselinePath, quiet = false } = {}) {
  if (!dir) { console.log('usage: node tools/check scan <app-dir> [--name <app>] [--update]'); return { ok: false }; }
  const app = name || basename(resolve(dir));
  const owned = join(dir, '.monoform', 'baseline.json');
  const bpath = baselinePath || (existsSync(owned) ? owned : join(here, 'baseline', `scan.${app}.json`)); // the app's own baseline wins once synced
  const files = scanDir(dir); const now = count(files);
  if (update) { writeFileSync(bpath, JSON.stringify(Object.fromEntries(Object.entries(now).sort()), null, 2) + '\n'); if (!quiet) console.log(`${app}: baseline written, ${Object.values(now).reduce((a, b) => a + b, 0)} known finding(s) in ${Object.keys(now).length} file/rule pair(s)`); return { ok: true, files }; }
  const baseline = existsSync(bpath) ? JSON.parse(readFileSync(bpath, 'utf8')) : {};
  const res = evaluateScan(files, baseline);
  if (!quiet) {
    const total = Object.values(now).reduce((a, b) => a + b, 0);
    console.log(`${app}: ${total} finding(s); ${res.fail.length} over baseline`);
    for (const f of res.fail) {
      const [file, rule] = f.key.split('::');
      console.log(`  FAIL  ${file}  [${rule}] ${f.now} found, baseline ${f.base}. ${RULES[rule]}`);
      for (const x of files[file].filter((x) => x.rule === rule).slice(0, 8)) console.log(`          ${file}:${x.line}  ${x.text}`);
    }
    for (const t of res.tighten) console.log(`  better ${t.key} ${t.base} → ${t.now}  (run --update to lock in)`);
  }
  return { ok: res.fail.length === 0, files, res };
}

// Run directly, so an app can use its synced copy: node .monoform/tools/scan.mjs . [--name <app>] [--update]
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const i = args.indexOf('--name');
  const r = await runScan({ dir: args.find((a, n) => !a.startsWith('--') && args[n - 1] !== '--name') || '.', name: i >= 0 ? args[i + 1] : undefined, update: args.includes('--update') });
  process.exit(r.ok ? 0 : 1);
}
