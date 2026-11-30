/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { StepAnimLayerMode, StepItem } from '../types';

export type DrawScriptFn = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stepIndex: number,
  stepProgress: number,
  elapsedTime: number
) => void;

export interface AnimJsonElement {
  type: string;
  x?: number;
  y?: number;
  cx?: number;
  cy?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  r?: number;
  w?: number;
  h?: number;
  startDeg?: number;
  endDeg?: number;
  anticlockwise?: boolean;
  points?: Array<[number, number] | { x: number; y: number }>;
  stroke?: string;
  fill?: string;
  color?: string;
  fillOpacity?: number;
  width?: number;
  size?: number;
  dash?: number[];
  arrow?: boolean;
  rightAngle?: boolean;
  label?: string;
  text?: string;
  labelOffset?: [number, number];
  from?: number;
  to?: number;
}

export interface AnimJsonLayerSpec {
  layer?: StepAnimLayerMode;
  elements?: AnimJsonElement[];
  script?: string;
}

export interface AnimJsonBundleSpec {
  layers: AnimJsonLayerSpec[];
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

function resolveCanvasFont(): string {
  const isHand =
    typeof window !== 'undefined' &&
    (window as unknown as Record<string, unknown>).fontStyle !== 'standard';
  return isHand ? "'Kalam', 'Caveat', cursive, sans-serif" : "Arial, sans-serif";
}

function isLightBoardActive(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window as unknown as Record<string, unknown>).boardTheme === 'white'
  );
}

function resolveColor(c: string | undefined, fallbackDark: string, fallbackLight = '#0f172a'): string {
  if (c && c.trim()) return c.trim();
  return isLightBoardActive() ? fallbackLight : fallbackDark;
}

function hexOrCssWithAlpha(color: string, alpha: number): string {
  const a = clamp01(alpha);
  const hex = color.trim();
  if (/^#[0-9a-f]{6}$/i.test(hex)) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  return color;
}

function renderAnimJsonElements(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elements: AnimJsonElement[],
  stepProgress: number,
  elapsedTime: number
) {
  const R = Math.min(w, h) * 0.34;
  const fontFam = resolveCanvasFont();
  const p = clamp01(stepProgress);

  for (const el of elements) {
    if (!el || typeof el.type !== 'string') continue;
    const from = clamp01(typeof el.from === 'number' ? el.from : 0);
    const rawTo = typeof el.to === 'number' ? clamp01(el.to) : 1;
    const to = Math.max(from + 0.001, rawTo);
    if (p < from) continue;
    const rawT = (p - from) / (to - from);
    const t = easeOutCubic(rawT);

    const kind = el.type.toLowerCase();
    const strokeCol = resolveColor(el.stroke || el.color, '#38bdf8', '#0284c7');
    const fillCol = el.fill ? resolveColor(el.fill, '#38bdf8', '#0284c7') : '';
    const lineW = typeof el.width === 'number' && el.width > 0 ? el.width : 2.4;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = lineW;
    ctx.strokeStyle = strokeCol;
    if (Array.isArray(el.dash) && el.dash.length > 0) {
      ctx.setLineDash(el.dash);
    }

    if (kind === 'circle') {
      const cx = (el.cx ?? el.x ?? 0) * R;
      const cy = (el.cy ?? el.y ?? 0) * R;
      const rad = Math.max(2, (el.r ?? 1) * R);
      const startAngle = -Math.PI / 2;
      const endAngle = startAngle + Math.PI * 2 * t;

      if (fillCol) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fillStyle = hexOrCssWithAlpha(fillCol, (el.fillOpacity ?? 0.16) * t);
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, rad, startAngle, endAngle);
      ctx.stroke();
    } else if (kind === 'arc') {
      const cx = (el.cx ?? el.x ?? 0) * R;
      const cy = (el.cy ?? el.y ?? 0) * R;
      const rad = Math.max(2, (el.r ?? 1) * R);
      const sDeg = el.startDeg ?? 0;
      const eDeg = el.endDeg ?? 90;
      const sRad = (sDeg * Math.PI) / 180;
      const eRad = ((sDeg + (eDeg - sDeg) * t) * Math.PI) / 180;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, sRad, eRad, Boolean(el.anticlockwise));
      ctx.stroke();
    } else if (kind === 'sector') {
      const cx = (el.cx ?? el.x ?? 0) * R;
      const cy = (el.cy ?? el.y ?? 0) * R;
      const rad = Math.max(2, (el.r ?? 1) * R);
      const sDeg = el.startDeg ?? -60;
      const eDeg = el.endDeg ?? 0;
      const sRad = (sDeg * Math.PI) / 180;
      const eRad = ((sDeg + (eDeg - sDeg) * t) * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, rad, sRad, eRad, Boolean(el.anticlockwise));
      ctx.closePath();
      ctx.fillStyle = hexOrCssWithAlpha(
        fillCol || strokeCol,
        (el.fillOpacity ?? 0.24) * Math.min(1, t * 1.15)
      );
      ctx.fill();
      if (el.stroke !== 'none') ctx.stroke();
    } else if (kind === 'line' || kind === 'segment' || kind === 'radius' || kind === 'chord') {
      const x1 = (el.x1 ?? 0) * R;
      const y1 = (el.y1 ?? 0) * R;
      const x2 = (el.x2 ?? 0) * R;
      const y2 = (el.y2 ?? 0) * R;
      const curX = x1 + (x2 - x1) * t;
      const curY = y1 + (y2 - y1) * t;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(curX, curY);
      ctx.stroke();

      if (el.arrow && t > 0.8) {
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const head = Math.max(7, R * 0.08);
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(curX, curY);
        ctx.lineTo(curX - head * Math.cos(ang - 0.45), curY - head * Math.sin(ang - 0.45));
        ctx.moveTo(curX, curY);
        ctx.lineTo(curX - head * Math.cos(ang + 0.45), curY - head * Math.sin(ang + 0.45));
        ctx.stroke();
      }
      if (el.label && t > 0.55) {
        ctx.fillStyle = resolveColor(el.color, '#f8fafc', '#0f172a');
        ctx.font = `bold ${Math.max(12, Math.round(R * 0.13))}px ${fontFam}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const ox = (el.labelOffset?.[0] ?? 0) * R;
        const oy = (el.labelOffset?.[1] ?? -0.1) * R;
        ctx.fillText(el.label, (x1 + x2) / 2 + ox, (y1 + y2) / 2 + oy);
      }
    } else if (kind === 'point') {
      const px = (el.x ?? el.cx ?? 0) * R;
      const py = (el.y ?? el.cy ?? 0) * R;
      const ptCol = resolveColor(el.color || el.stroke || el.fill, '#facc15', '#d97706');
      const dotR = Math.max(3, (el.size ?? 4.5) * (0.4 + 0.6 * t));

      ctx.beginPath();
      ctx.arc(px, py, dotR * 2.1, 0, Math.PI * 2);
      ctx.fillStyle = hexOrCssWithAlpha(ptCol, 0.25 * t);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, dotR, 0, Math.PI * 2);
      ctx.fillStyle = ptCol;
      ctx.fill();

      if (el.label) {
        ctx.globalAlpha = t;
        ctx.fillStyle = ptCol;
        ctx.font = `bold ${Math.max(13, Math.round(R * 0.15))}px ${fontFam}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const ox = (el.labelOffset?.[0] ?? 0.12) * R;
        const oy = (el.labelOffset?.[1] ?? -0.12) * R;
        ctx.fillText(el.label, px + ox, py + oy);
      }
    } else if (kind === 'angle') {
      const cx = (el.cx ?? el.x ?? 0) * R;
      const cy = (el.cy ?? el.y ?? 0) * R;
      const rad = Math.max(8, (el.r ?? 0.22) * R);
      const sDeg = el.startDeg ?? 0;
      const eDeg = el.endDeg ?? 60;
      const col = resolveColor(el.color || el.stroke, '#facc15', '#d97706');
      ctx.strokeStyle = col;

      if (el.rightAngle) {
        const sRad = (sDeg * Math.PI) / 180;
        const eRad = (eDeg * Math.PI) / 180;
        const ax = cx + rad * Math.cos(sRad);
        const ay = cy + rad * Math.sin(sRad);
        const bx = cx + rad * Math.cos(eRad);
        const by = cy + rad * Math.sin(eRad);
        const cornerX = ax + bx - cx;
        const cornerY = ay + by - cy;
        ctx.globalAlpha = t;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(cornerX, cornerY);
        ctx.lineTo(bx, by);
        ctx.stroke();
      } else {
        const sRad = (sDeg * Math.PI) / 180;
        const eRad = ((sDeg + (eDeg - sDeg) * t) * Math.PI) / 180;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, sRad, eRad, Boolean(el.anticlockwise));
        ctx.stroke();
      }
      if (el.label && t > 0.45) {
        const midRad = (((sDeg + eDeg) / 2) * Math.PI) / 180;
        ctx.globalAlpha = t;
        ctx.fillStyle = col;
        ctx.font = `bold ${Math.max(12, Math.round(R * 0.13))}px ${fontFam}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(el.label, cx + rad * 1.45 * Math.cos(midRad), cy + rad * 1.45 * Math.sin(midRad));
      }
    } else if (kind === 'polygon' || kind === 'triangle') {
      const pts = (el.points || []).map(pt =>
        Array.isArray(pt) ? { x: pt[0] * R, y: pt[1] * R } : { x: (pt.x ?? 0) * R, y: (pt.y ?? 0) * R }
      );
      if (pts.length >= 2) {
        if (fillCol) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
          ctx.closePath();
          ctx.fillStyle = hexOrCssWithAlpha(fillCol, (el.fillOpacity ?? 0.18) * t);
          ctx.fill();
          ctx.restore();
        }
        const totalSegs = pts.length;
        const progSegs = totalSegs * t;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 0; i < totalSegs; i++) {
          const segT = Math.min(1, Math.max(0, progSegs - i));
          if (segT <= 0) break;
          const a = pts[i];
          const b = pts[(i + 1) % totalSegs];
          ctx.lineTo(a.x + (b.x - a.x) * segT, a.y + (b.y - a.y) * segT);
        }
        ctx.stroke();
      }
    } else if (kind === 'rect') {
      const rx = (el.x ?? -0.5) * R;
      const ry = (el.y ?? -0.5) * R;
      const rw = (el.w ?? 1) * R;
      const rh = (el.h ?? 1) * R;
      if (fillCol) {
        ctx.fillStyle = hexOrCssWithAlpha(fillCol, (el.fillOpacity ?? 0.18) * t);
        ctx.fillRect(rx, ry, rw * t, rh);
      }
      ctx.globalAlpha = t;
      ctx.strokeRect(rx, ry, rw, rh);
    } else if (kind === 'label') {
      const txt = String(el.text ?? el.label ?? '').trim();
      if (txt) {
        ctx.globalAlpha = t;
        ctx.fillStyle = resolveColor(el.color, '#f8fafc', '#0f172a');
        ctx.font = `bold ${el.size ?? Math.max(13, Math.round(R * 0.14))}px ${fontFam}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, (el.x ?? 0) * R, (el.y ?? 0) * R);
      }
    } else if (kind === 'pulse') {
      const px = (el.x ?? el.cx ?? 0) * R;
      const py = (el.y ?? el.cy ?? 0) * R;
      const baseR = Math.max(6, (el.r ?? 0.14) * R);
      const wave = 0.5 + 0.5 * Math.sin((elapsedTime || 0) * 4.2);
      const col = resolveColor(el.color || el.stroke, '#facc15', '#d97706');
      ctx.strokeStyle = hexOrCssWithAlpha(col, (0.35 + 0.45 * wave) * t);
      ctx.beginPath();
      ctx.arc(px, py, baseR * (0.85 + 0.35 * wave), 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function tryParseAnimJsonSpec(raw: string): {
  isAnimJson: boolean;
  bundle?: AnimJsonBundleSpec;
  error?: string;
} {
  const trimmed = extractDrawScriptCode(raw);
  if (!trimmed || (!trimmed.startsWith('{') && !trimmed.startsWith('['))) {
    return { isAnimJson: false };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    // Only treat as malformed Animation JSON if it clearly mentions animation keys
    if (/"(?:elements|layers)"/i.test(trimmed)) {
      return {
        isAnimJson: true,
        error: err instanceof Error ? `Invalid Animation JSON: ${err.message}` : 'Invalid Animation JSON'
      };
    }
    return { isAnimJson: false };
  }

  if (Array.isArray(parsed)) {
    const looksLikeSteps = parsed.some(
      x => x && typeof x === 'object' && 'text' in (x as Record<string, unknown>) && !('type' in (x as Record<string, unknown>))
    );
    if (looksLikeSteps) return { isAnimJson: false };
    return {
      isAnimJson: true,
      bundle: { layers: [{ layer: 'add', elements: parsed as AnimJsonElement[] }] }
    };
  }

  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.layers)) {
      return {
        isAnimJson: true,
        bundle: { layers: obj.layers as AnimJsonLayerSpec[] }
      };
    }
    if (Array.isArray(obj.elements) || typeof obj.script === 'string') {
      return {
        isAnimJson: true,
        bundle: {
          layers: [
            {
              layer: (['add', 'fresh', 'stepOnly'].includes(String(obj.layer))
                ? String(obj.layer)
                : 'add') as StepAnimLayerMode,
              elements: Array.isArray(obj.elements) ? (obj.elements as AnimJsonElement[]) : undefined,
              script: typeof obj.script === 'string' ? obj.script : undefined
            }
          ]
        }
      };
    }
  }

  return { isAnimJson: false };
}

function compileAnimBundleToFn(bundle: AnimJsonBundleSpec): DrawScriptFn | null {
  const compiledLayers = (bundle.layers || []).map(layer => {
    const customFn =
      typeof layer.script === 'string' && layer.script.trim()
        ? compileRawJsDrawScript(layer.script)
        : null;
    const elements = Array.isArray(layer.elements) ? layer.elements : [];
    return { elements, customFn };
  });

  if (compiledLayers.length === 0) return null;

  return (ctx, w, h, _stepIndex, stepProgress, elapsedTime) => {
    for (let i = 0; i < compiledLayers.length; i++) {
      const isLast = i === compiledLayers.length - 1;
      const layerP = isLast ? stepProgress : 1;
      const layer = compiledLayers[i];
      if (layer.elements.length > 0) {
        renderAnimJsonElements(ctx, w, h, layer.elements, layerP, elapsedTime);
      }
      if (layer.customFn) {
        ctx.save();
        layer.customFn(ctx, w, h, 0, layerP, elapsedTime);
        ctx.restore();
      }
    }
  };
}

/**
 * Extracts raw JS from markdown fences + AI prose if present.
 */
function stripMarkdownCodeFences(raw: string): string {
  const input = String(raw || '').trim();
  if (!input) return '';

  const fenceRegex = /```(?:javascript|js|typescript|ts|json|html)?\s*([\s\S]*?)```/gi;
  const blocks: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = fenceRegex.exec(input)) !== null) {
    const candidate = (m[1] || '').trim();
    if (candidate) blocks.push(candidate);
  }
  if (blocks.length > 0) {
    blocks.sort((a, b) => b.length - a.length);
    return blocks[0];
  }

  return input
    .replace(/^```(?:javascript|js|ts|typescript|json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

export function extractDrawScriptCode(raw: string): string {
  const code = stripMarkdownCodeFences(raw);
  if (!code) return '';

  if (code.startsWith('{') || code.startsWith('[')) {
    try {
      const parsed = JSON.parse(code) as unknown;
      const wrapperKeys = ['questionDrawScript', 'drawScript', 'explanationDrawScript', 'script'];
      if (Array.isArray(parsed)) {
        const looksLikeElements = parsed.some(
          el => el && typeof el === 'object' && typeof (el as Record<string, unknown>).type === 'string'
        );
        if (!looksLikeElements && parsed[0] && typeof parsed[0] === 'object') {
          const first = parsed[0] as Record<string, unknown>;
          for (const k of wrapperKeys) {
            if (typeof first[k] === 'string' && (first[k] as string).trim()) {
              return stripMarkdownCodeFences(first[k] as string);
            }
          }
        }
      } else if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        if (!Array.isArray(obj.layers) && !Array.isArray(obj.elements)) {
          for (const k of wrapperKeys) {
            if (typeof obj[k] === 'string' && (obj[k] as string).trim()) {
              return stripMarkdownCodeFences(obj[k] as string);
            }
          }
          if (Array.isArray(obj.questions) && obj.questions[0] && typeof obj.questions[0] === 'object') {
            const firstQ = obj.questions[0] as Record<string, unknown>;
            for (const k of wrapperKeys) {
              if (typeof firstQ[k] === 'string' && (firstQ[k] as string).trim()) {
                return stripMarkdownCodeFences(firstQ[k] as string);
              }
            }
          }
        }
      }
    } catch {
      // Keep original string if not valid JSON
    }
  }

  return code;
}

/**
 * Finds the index of the matching closing brace `}` for the `{` at `openIdx`,
 * respecting strings, template literals, and single/multi-line comments.
 */
function findMatchingBrace(code: string, openIdx: number): number {
  let depth = 0;
  const n = code.length;
  for (let i = openIdx; i < n; i++) {
    const ch = code[i];
    const next = code[i + 1];

    // Line comment
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < n && code[i] !== '\n') i++;
      continue;
    }
    // Block comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) i++;
      i++;
      continue;
    }
    // String or template literal
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      i++;
      while (i < n) {
        if (code[i] === '\\') {
          i += 2;
          continue;
        }
        if (code[i] === quote) break;
        i++;
      }
      continue;
    }

    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Normalizes AI-generated drawScript so wrapper functions, arrow functions,
 * or uncalled top-level named functions (e.g. `function draw(ctx, ...) { ... }`)
 * execute cleanly with DevAMathLab's `(ctx, w, h, stepIndex, stepProgress, elapsedTime)`.
 */
export function normalizeDrawScript(raw: string): { code: string; autoWrapped: boolean } {
  let code = extractDrawScriptCode(raw);
  if (!code) return { code: '', autoWrapped: false };

  // If user pasted full Preset/Feed JSON containing `"drawScript"`, unwrap it cleanly
  if (code.startsWith('{')) {
    try {
      const parsed = JSON.parse(code);
      if (parsed && typeof parsed === 'object' && typeof parsed.drawScript === 'string' && parsed.drawScript.trim()) {
        code = extractDrawScriptCode(parsed.drawScript);
      }
    } catch {
      // Not valid JSON — continue normal JS normalization
    }
  }

  // Strip optional `export default` or trailing semicolon on single expression wrappers
  code = code.replace(/^\s*export\s+default\s+/, '').trim();

  // Strip leading comments only for checking single-function wrappers
  const codeNoLeadComments = code.replace(/^(?:\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/))*\s*/, '');

  // Case 1: Single wrapped IIFE-less function expression: `(function(...) { ... })` or `function(...) { ... }`
  const anonFnMatch = codeNoLeadComments.match(
    /^\(?\s*(?:async\s+)?function(?:\s+([A-Za-z_$][\w$]*))?\s*\([^)]*\)\s*\{/
  );
  if (anonFnMatch) {
    const openBrace = codeNoLeadComments.indexOf('{', anonFnMatch.index || 0);
    const closeBrace = findMatchingBrace(codeNoLeadComments, openBrace);
    if (closeBrace !== -1) {
      const after = codeNoLeadComments.slice(closeBrace + 1).replace(/^\s*\)?\s*;?\s*/, '').trim();
      if (!after) {
        const stripped = codeNoLeadComments.replace(/^\(/, '').replace(/\)?\s*;?\s*$/, '');
        return {
          code: `return (${stripped})(ctx, w, h, stepIndex, stepProgress, elapsedTime);`,
          autoWrapped: true
        };
      }
    }
  }

  // Case 2: Single top-level arrow function or `const/let/var draw = (...) => { ... }`
  const arrowDeclMatch = codeNoLeadComments.match(
    /^\s*(?:(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*)?\(?\s*(?:async\s*)?\([^)]*\)\s*=>\s*\{/
  );
  if (arrowDeclMatch) {
    const openBrace = codeNoLeadComments.indexOf('{');
    const closeBrace = findMatchingBrace(codeNoLeadComments, openBrace);
    if (closeBrace !== -1) {
      const rawAfter = codeNoLeadComments.slice(closeBrace + 1);
      const after = rawAfter.replace(/^\s*\)?\s*;?\s*/, '').trim();
      if (!after) {
        const hadOuterParen = !arrowDeclMatch[1] && /^\s*\)/.test(rawAfter);
        const fnExpr = arrowDeclMatch[1]
          ? codeNoLeadComments.replace(/^\s*(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*/, '').replace(/;\s*$/, '')
          : hadOuterParen
            ? codeNoLeadComments.replace(/^\s*\(/, '').replace(/\)?\s*;?\s*$/, '')
            : codeNoLeadComments.replace(/;\s*$/, '');
        return {
          code: `return (${fnExpr})(ctx, w, h, stepIndex, stepProgress, elapsedTime);`,
          autoWrapped: true
        };
      }
    }
  }

  // Strip comments when testing whether a named function is already called in the script
  const stripComments = (src: string) =>
    src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');

  // Case 3: Helper functions + a named entry draw function like `function drawDiagram(ctx, ...)`
  // that was defined at top level and never called anywhere in the snippet.
  const entryNames = [
    'drawScript',
    'drawDiagram',
    'drawScene',
    'draw',
    'renderDiagram',
    'render',
    'animate',
    'paint'
  ];
  for (const name of entryNames) {
    const declRe = new RegExp(`(?:function\\s+${name}\\s*\\(|(?:const|let|var)\\s+${name}\\s*=)`);
    const match = declRe.exec(code);
    if (match) {
      const restNoComments = stripComments(
        code.slice(0, match.index) + code.slice(match.index + match[0].length)
      );
      const callRe = new RegExp(`\\b${name}\\s*\\(`);
      if (!callRe.test(restNoComments)) {
        return {
          code: `${code}\nif (typeof ${name} === 'function') { ${name}(ctx, w, h, stepIndex, stepProgress, elapsedTime); }`,
          autoWrapped: true
        };
      }
    }
  }

  // Case 4: Custom named function/arrow whose first parameter is `ctx` (e.g. `function drawClock(ctx, w, h, ...)`),
  // defined at top level and never invoked anywhere else in the script.
  const ctxEntryRe =
    /(?:^|\n)\s*(?:function\s+([A-Za-z_$][\w$]*)\s*\(\s*ctx\b|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:\(\s*ctx\b|function\s*\(\s*ctx\b))/g;
  let ctxMatch: RegExpExecArray | null;
  while ((ctxMatch = ctxEntryRe.exec(code)) !== null) {
    const fnName = ctxMatch[1] || ctxMatch[2];
    if (!fnName) continue;
    const declStart = ctxMatch.index;
    const restNoComments = stripComments(
      code.slice(0, declStart) + code.slice(declStart + ctxMatch[0].length)
    );
    const callRe = new RegExp(`\\b${fnName}\\s*\\(`);
    if (!callRe.test(restNoComments)) {
      return {
        code: `${code}\nif (typeof ${fnName} === 'function') { ${fnName}(ctx, w, h, stepIndex, stepProgress, elapsedTime); }`,
        autoWrapped: true
      };
    }
  }

  return { code, autoWrapped: false };
}

function compileRawJsDrawScript(raw: string): DrawScriptFn | null {
  const { code } = normalizeDrawScript(raw);
  if (!code) return null;
  try {
    return new Function(
      'ctx',
      'w',
      'h',
      'stepIndex',
      'stepProgress',
      'elapsedTime',
      code
    ) as DrawScriptFn;
  } catch {
    return null;
  }
}

export function compileDrawScript(raw: string): DrawScriptFn | null {
  const jsonCheck = tryParseAnimJsonSpec(raw);
  if (jsonCheck.isAnimJson) {
    if (jsonCheck.error || !jsonCheck.bundle) return null;
    return compileAnimBundleToFn(jsonCheck.bundle);
  }
  return compileRawJsDrawScript(raw);
}

function isDuplicateStepContent(a: StepItem | undefined, b: StepItem | undefined): boolean {
  if (!a || !b) return false;
  const textA = (a.text || '').trim();
  const textB = (b.text || '').trim();
  if (!textA || textA !== textB) return false;
  return (a.narration || '').trim() === (b.narration || '').trim();
}

function isEmptyAnimJsonSpec(raw: string): boolean {
  const checked = tryParseAnimJsonSpec(raw);
  if (!checked.isAnimJson || !checked.bundle) return false;
  return checked.bundle.layers.every(
    l => (!Array.isArray(l.elements) || l.elements.length === 0) && !(l.script || '').trim()
  );
}

/**
 * Compiles layered per-step standalone animation JSONs together with optional legacy drawScript.
 * - Each step's animJson uses normalized 0..1 progress (independent of stepIndex & clock seconds).
 * - 'add' (default) layers onto prior surviving steps; 'fresh' resets base layers; 'stepOnly' displays only while that step is active.
 */
export function compileLessonDrawFn(
  steps: StepItem[],
  legacyDrawScript: string
): DrawScriptFn | null {
  // Resolve logical step index for each step so both newly duplicated steps (with animStepIndex)
  // and legacy/Script-Studio duplicated steps (identical consecutive text + narration) keep their animation aligned.
  const resolvedAnimIndices: number[] = [];
  let nextLogicalIdx = 0;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (typeof s.animStepIndex === 'number') {
      resolvedAnimIndices[i] = s.animStepIndex;
      nextLogicalIdx = Math.max(nextLogicalIdx, s.animStepIndex + 1);
    } else if (
      i > 0 &&
      typeof steps[i - 1].animStepIndex !== 'number' &&
      isDuplicateStepContent(steps[i - 1], s)
    ) {
      resolvedAnimIndices[i] = resolvedAnimIndices[i - 1];
    } else {
      resolvedAnimIndices[i] = nextLogicalIdx;
      nextLogicalIdx += 1;
    }
  }

  const stepFns = steps.map((s, idx) => {
    const raw = (s.animJson || '').trim();
    if (!raw) return null;
    const parsed = tryParseAnimJsonSpec(raw);
    const layerMode: StepAnimLayerMode =
      s.animLayerMode ||
      parsed.bundle?.layers?.[0]?.layer ||
      'add';
    const fn = compileDrawScript(raw);
    const mappedIdx = resolvedAnimIndices[idx];
    const isEmpty = isEmptyAnimJsonSpec(raw);
    const rawKey = parsed.isAnimJson && parsed.bundle ? JSON.stringify(parsed.bundle) : raw;
    return fn ? { fn, layerMode, rawKey, mappedIdx, isEmpty } : null;
  });

  // If a duplicated step has no animJson (or an empty elements: [] placeholder) right after
  // a duplicate-content source step that DOES have an animation layer, inherit it so the animation repeats.
  for (let i = 1; i < steps.length; i++) {
    const prevEntry = stepFns[i - 1];
    const currEntry = stepFns[i];
    const isDupOfPrev =
      resolvedAnimIndices[i] === resolvedAnimIndices[i - 1] ||
      isDuplicateStepContent(steps[i - 1], steps[i]);
    if (isDupOfPrev && prevEntry && !prevEntry.isEmpty && (!currEntry || currEntry.isEmpty)) {
      stepFns[i] = { ...prevEntry };
    }
  }

  const hasPerStepAnim = stepFns.some(Boolean);
  const legacyFn = compileDrawScript(legacyDrawScript || '');

  if (!hasPerStepAnim) {
    if (!legacyFn) return null;
    return (ctx, w, h, stepIndex, stepProgress, elapsedTime) => {
      const clampedIdx = Math.max(0, Math.min(steps.length - 1, stepIndex));
      const mappedIdx = resolvedAnimIndices[clampedIdx] ?? clampedIdx;
      legacyFn(ctx, w, h, mappedIdx, stepProgress, elapsedTime);
    };
  }

  return (ctx, w, h, stepIndex, stepProgress, elapsedTime) => {
    const clampedIdx = Math.max(0, Math.min(steps.length - 1, stepIndex));
    let startIdx = 0;
    for (let i = clampedIdx; i >= 0; i--) {
      if (stepFns[i]?.layerMode === 'fresh') {
        startIdx = i;
        break;
      }
    }

    const latestIdxByRawKey = new Map<string, number>();
    for (let i = startIdx; i <= clampedIdx; i++) {
      const entry = stepFns[i];
      if (!entry) continue;
      if (i < clampedIdx && entry.layerMode === 'stepOnly') continue;
      latestIdxByRawKey.set(entry.rawKey, i);
    }

    for (let i = startIdx; i <= clampedIdx; i++) {
      const entry = stepFns[i];
      if (!entry) continue;
      if (i < clampedIdx && entry.layerMode === 'stepOnly') continue;
      if (latestIdxByRawKey.get(entry.rawKey) !== i) continue;
      const p = i === clampedIdx ? stepProgress : 1;
      ctx.save();
      entry.fn(ctx, w, h, entry.mappedIdx, p, elapsedTime);
      ctx.restore();
    }
  };
}

/**
 * Builds a standalone Animation JSON payload from a step (optionally bundling base layers up to that step)
 * so it can be transferred cleanly to Assessment Question or Option slots.
 */
export function buildStepAssessmentAnimJson(
  steps: StepItem[],
  targetIdx: number,
  includeBaseLayers: boolean
): string {
  const safeIdx = Math.max(0, Math.min(steps.length - 1, targetIdx));
  const targetStep = steps[safeIdx];
  if (!targetStep?.animJson?.trim()) return '';

  if (!includeBaseLayers) {
    return targetStep.animJson.trim();
  }

  let startIdx = 0;
  for (let i = safeIdx; i >= 0; i--) {
    const raw = (steps[i]?.animJson || '').trim();
    const parsed = raw ? tryParseAnimJsonSpec(raw) : null;
    const mode = steps[i]?.animLayerMode || parsed?.bundle?.layers?.[0]?.layer || 'add';
    if (mode === 'fresh') {
      startIdx = i;
      break;
    }
  }

  const layers: AnimJsonLayerSpec[] = [];
  for (let i = startIdx; i <= safeIdx; i++) {
    const raw = (steps[i]?.animJson || '').trim();
    if (!raw) continue;
    const parsed = tryParseAnimJsonSpec(raw);
    if (!parsed.isAnimJson || !parsed.bundle) {
      if (i < safeIdx && steps[i]?.animLayerMode === 'stepOnly') continue;
      layers.push({ layer: steps[i]?.animLayerMode || 'add', script: raw });
      continue;
    }
    const mode = steps[i]?.animLayerMode || parsed.bundle.layers[0]?.layer || 'add';
    if (i < safeIdx && mode === 'stepOnly') continue;
    layers.push(...parsed.bundle.layers);
  }

  if (layers.length <= 1) return targetStep.animJson.trim();
  return JSON.stringify({ layers }, null, 2);
}

export function diagnoseDrawScript(
  raw: string,
  stepIndex = 0,
  stepProgress = 1,
  elapsedTime = 1.2
): {
  normalized: string;
  autoWrapped: boolean;
  error: string | null;
  drewPixels: boolean;
} {
  const trimmedRaw = String(raw || '').trim();
  if (
    /^\s*Write\s+DevAMathLab\b/i.test(trimmedRaw) ||
    /SANDBOX RULES\s*\(CRITICAL/i.test(trimmedRaw) ||
    /STEP-BY-STEP TIMELINE:/i.test(trimmedRaw)
  ) {
    return {
      normalized: trimmedRaw,
      autoWrapped: false,
      error:
        'You pasted the AI Prompt itself! First paste it into ChatGPT / Gemini / Claude Free, then copy the JavaScript or JSON reply and paste that here.',
      drewPixels: false
    };
  }

  // Check declarative Animation JSON first
  const jsonCheck = tryParseAnimJsonSpec(trimmedRaw);
  if (jsonCheck.isAnimJson) {
    if (jsonCheck.error || !jsonCheck.bundle) {
      return {
        normalized: extractDrawScriptCode(trimmedRaw),
        autoWrapped: false,
        error: jsonCheck.error || 'Invalid Animation JSON.',
        drewPixels: false
      };
    }
    const bundleFn = compileAnimBundleToFn(jsonCheck.bundle);
    if (!bundleFn) {
      return {
        normalized: extractDrawScriptCode(trimmedRaw),
        autoWrapped: false,
        error: 'Animation JSON has no renderable elements.',
        drewPixels: false
      };
    }
    if (typeof document === 'undefined') {
      return { normalized: extractDrawScriptCode(trimmedRaw), autoWrapped: false, error: null, drewPixels: true };
    }
    const testW = 360;
    const testH = 220;
    const canvas = document.createElement('canvas');
    canvas.width = testW;
    canvas.height = testH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, testW, testH);
      ctx.save();
      ctx.translate(testW / 2, testH / 2);
      try {
        (window as unknown as Record<string, unknown>).fontStyle = 'handwritten';
        bundleFn(ctx, testW, testH, stepIndex, stepProgress, elapsedTime);
      } catch (err) {
        ctx.restore();
        return {
          normalized: extractDrawScriptCode(trimmedRaw),
          autoWrapped: false,
          error: err instanceof Error ? err.message : 'Runtime error in Animation JSON',
          drewPixels: false
        };
      }
      ctx.restore();
      let drewPixels = false;
      try {
        const pixels = ctx.getImageData(0, 0, testW, testH).data;
        for (let i = 3; i < pixels.length; i += 4) {
          if (pixels[i] > 4) {
            drewPixels = true;
            break;
          }
        }
      } catch {
        drewPixels = true;
      }
      return {
        normalized: extractDrawScriptCode(trimmedRaw),
        autoWrapped: false,
        error: null,
        drewPixels
      };
    }
    return { normalized: extractDrawScriptCode(trimmedRaw), autoWrapped: false, error: null, drewPixels: true };
  }

  if (trimmedRaw.startsWith('{') || trimmedRaw.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmedRaw);
      const hasSteps = Array.isArray(parsed) || (parsed && Array.isArray(parsed.steps));
      const hasEmbeddedDraw = Boolean(
        parsed && !Array.isArray(parsed) && typeof parsed.drawScript === 'string' && parsed.drawScript.trim()
      );
      if (hasSteps && !hasEmbeddedDraw) {
        return {
          normalized: trimmedRaw,
          autoWrapped: false,
          error:
            'This is Lesson Steps JSON (no diagram code inside). Paste Steps JSON in the green "Import Lesson Script Feed" box above, or run the AI Prompt in ChatGPT/Gemini to get drawScript JS.',
          drewPixels: false
        };
      }
    } catch {
      // Fall through to JS normalization
    }
  }

  const { code, autoWrapped } = normalizeDrawScript(raw);
  if (!code) {
    return { normalized: '', autoWrapped: false, error: null, drewPixels: false };
  }

  let fn: DrawScriptFn;
  try {
    fn = new Function(
      'ctx',
      'w',
      'h',
      'stepIndex',
      'stepProgress',
      'elapsedTime',
      code
    ) as DrawScriptFn;
  } catch (err) {
    return {
      normalized: code,
      autoWrapped,
      error: err instanceof Error ? err.message : 'Syntax error in drawScript',
      drewPixels: false
    };
  }

  // Offscreen dry-run matching DevAMathLab's centered coordinate space
  if (typeof document === 'undefined') {
    return { normalized: code, autoWrapped, error: null, drewPixels: true };
  }

  const testW = 360;
  const testH = 220;
  const canvas = document.createElement('canvas');
  canvas.width = testW;
  canvas.height = testH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { normalized: code, autoWrapped, error: null, drewPixels: true };
  }

  ctx.clearRect(0, 0, testW, testH);
  ctx.save();
  ctx.translate(testW / 2, testH / 2);
  try {
    (window as unknown as Record<string, unknown>).fontStyle = 'handwritten';
    fn(ctx, testW, testH, stepIndex, stepProgress, elapsedTime);
  } catch (err) {
    ctx.restore();
    return {
      normalized: code,
      autoWrapped,
      error: err instanceof Error ? err.message : 'Runtime error executing drawScript',
      drewPixels: false
    };
  }
  ctx.restore();

  // Check if anything was actually painted on the canvas
  let drewPixels = false;
  try {
    const pixels = ctx.getImageData(0, 0, testW, testH).data;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] > 4) {
        drewPixels = true;
        break;
      }
    }
  } catch {
    drewPixels = true;
  }

  return { normalized: code, autoWrapped, error: null, drewPixels };
}
