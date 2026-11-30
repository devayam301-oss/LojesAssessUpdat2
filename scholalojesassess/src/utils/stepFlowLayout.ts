/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BoardAppearanceConfig,
  BoardTheme,
  DEFAULT_BOARD_APPEARANCE,
  QCardRect,
  StepItem
} from '../types';
import { ResolvedNeonBoxKind, stripBoxTags } from './mathRenderer';

export interface BoardThemePalette {
  id: BoardTheme;
  label: string;
  isLight: boolean;
  outerBg: string;
  frameBg: string;
  frameGradient: string;
  frameLight: string;
  frameDark: string;
  frameInnerLip: string;
  wsBg: string;
  wsRadial: string;
  colBg: string;
  colBgSolid: string;
  dividerBg: string;
  dividerBorder: string;
  dividerHandle: string;
  qCardBg: string;
  qCardBorder: string;
  calloutBg: string;
  calloutBorder: string;
  pinnedBg: string;
  pinnedBorder: string;
  gridColor: string;
  textPrimary: string;
  textSecondary: string;
  stepNumColor: string;
  qLabelColor: string;
  qTextColor: string;
  pinnedTextColor: string;
  pinnedNumColor: string;
  simpBg: string;
  simpBorder: string;
  simpTextColor: string;
  simpRuleColor: string;
  timerBg: string;
  timerBorder: string;
  timerText: string;
  cancelOldColor: string;
  cancelReplColor: string;
  cancelSimpleColor: string;
}

const BOARD_THEME_PALETTES: Record<BoardTheme, BoardThemePalette> = {
  green: {
    id: 'green',
    label: 'Green',
    isLight: false,
    outerBg: '#0b1915',
    frameBg: '#7a4b23',
    frameGradient:
      'linear-gradient(135deg, #9c6635 0%, #6f421c 38%, #8b5629 72%, #593313 100%)',
    frameLight: '#b87d48',
    frameDark: '#47280e',
    frameInnerLip: '#271506',
    wsBg: '#122620',
    wsRadial:
      'radial-gradient(circle at 25% 20%, rgba(255, 255, 255, 0.045) 0%, transparent 50%), radial-gradient(circle at 80% 75%, rgba(255, 255, 255, 0.03) 0%, transparent 55%)',
    colBg: 'rgba(18, 38, 32, 0.96)',
    colBgSolid: '#122620',
    dividerBg: '#0c1c17',
    dividerBorder: 'rgba(52, 211, 153, 0.32)',
    dividerHandle: 'rgba(110, 231, 183, 0.65)',
    qCardBg: 'rgba(11, 31, 25, 0.93)',
    qCardBorder: 'rgba(110, 231, 183, 0.58)',
    calloutBg: 'rgba(10, 28, 22, 0.94)',
    calloutBorder: 'rgba(134, 239, 172, 0.16)',
    pinnedBg: 'rgba(69, 26, 3, 0.30)',
    pinnedBorder: 'rgba(251, 191, 36, 0.52)',
    gridColor: 'rgba(134, 239, 172, 0.07)',
    textPrimary: '#ffffff',
    textSecondary: '#f1f5f9',
    stepNumColor: '#22d3ee',
    qLabelColor: '#67e8f9',
    qTextColor: '#f8fafc',
    pinnedTextColor: '#fef3c7',
    pinnedNumColor: '#fcd34d',
    simpBg: 'rgba(46, 16, 101, 0.28)',
    simpBorder: 'rgba(167, 139, 250, 0.58)',
    simpTextColor: '#c4b5fd',
    simpRuleColor: 'rgba(167, 139, 250, 0.30)',
    timerBg: 'rgba(2, 44, 34, 0.85)',
    timerBorder: 'rgba(4, 120, 87, 0.75)',
    timerText: '#6ee7b7',
    cancelOldColor: '#94a3b8',
    cancelReplColor: '#34d399',
    cancelSimpleColor: '#fda4af'
  },
  navy: {
    id: 'navy',
    label: 'Navy',
    isLight: false,
    outerBg: '#040e20',
    frameBg: '#573c29',
    frameGradient:
      'linear-gradient(135deg, #745139 0%, #4b3322 42%, #63442e 74%, #372417 100%)',
    frameLight: '#8a6347',
    frameDark: '#2c1c12',
    frameInnerLip: '#180f09',
    wsBg: '#06152d',
    wsRadial:
      'radial-gradient(circle at 25% 20%, rgba(56, 189, 248, 0.045) 0%, transparent 50%), radial-gradient(circle at 80% 75%, rgba(255, 255, 255, 0.025) 0%, transparent 55%)',
    colBg: 'rgba(8, 24, 52, 0.95)',
    colBgSolid: '#081834',
    dividerBg: '#041024',
    dividerBorder: 'rgba(56, 189, 248, 0.32)',
    dividerHandle: 'rgba(103, 232, 249, 0.65)',
    qCardBg: 'rgba(7, 22, 48, 0.93)',
    qCardBorder: 'rgba(56, 189, 248, 0.65)',
    calloutBg: 'rgba(7, 20, 44, 0.94)',
    calloutBorder: 'rgba(56, 189, 248, 0.16)',
    pinnedBg: 'rgba(69, 26, 3, 0.28)',
    pinnedBorder: 'rgba(251, 191, 36, 0.52)',
    gridColor: 'rgba(56, 189, 248, 0.07)',
    textPrimary: '#ffffff',
    textSecondary: '#f1f5f9',
    stepNumColor: '#22d3ee',
    qLabelColor: '#67e8f9',
    qTextColor: '#f8fafc',
    pinnedTextColor: '#fef3c7',
    pinnedNumColor: '#fcd34d',
    simpBg: 'rgba(46, 16, 101, 0.28)',
    simpBorder: 'rgba(167, 139, 250, 0.58)',
    simpTextColor: '#c4b5fd',
    simpRuleColor: 'rgba(167, 139, 250, 0.30)',
    timerBg: 'rgba(2, 44, 34, 0.85)',
    timerBorder: 'rgba(4, 120, 87, 0.75)',
    timerText: '#6ee7b7',
    cancelOldColor: '#94a3b8',
    cancelReplColor: '#34d399',
    cancelSimpleColor: '#fda4af'
  },
  slate: {
    id: 'slate',
    label: 'Slate',
    isLight: false,
    outerBg: '#060911',
    frameBg: '#6e431f',
    frameGradient:
      'linear-gradient(135deg, #8e5a2f 0%, #5e3818 40%, #7a4b24 72%, #47290f 100%)',
    frameLight: '#a9703f',
    frameDark: '#38200b',
    frameInnerLip: '#1b0f04',
    wsBg: '#070a12',
    wsRadial: 'none',
    colBg: 'rgba(13, 19, 33, 0.95)',
    colBgSolid: '#0d1321',
    dividerBg: '#090f1d',
    dividerBorder: '#334155',
    dividerHandle: 'rgba(100, 116, 139, 0.85)',
    qCardBg: 'rgba(8, 21, 38, 0.92)',
    qCardBorder: 'rgba(34, 211, 238, 0.65)',
    calloutBg: 'rgba(10, 18, 34, 0.92)',
    calloutBorder: 'rgba(34, 211, 238, 0.14)',
    pinnedBg: 'rgba(69, 26, 3, 0.25)',
    pinnedBorder: 'rgba(251, 191, 36, 0.50)',
    gridColor: 'rgba(56, 189, 248, 0.07)',
    textPrimary: '#ffffff',
    textSecondary: '#f1f5f9',
    stepNumColor: '#22d3ee',
    qLabelColor: '#67e8f9',
    qTextColor: '#f8fafc',
    pinnedTextColor: '#fef3c7',
    pinnedNumColor: '#fcd34d',
    simpBg: 'rgba(46, 16, 101, 0.28)',
    simpBorder: 'rgba(167, 139, 250, 0.58)',
    simpTextColor: '#c4b5fd',
    simpRuleColor: 'rgba(167, 139, 250, 0.30)',
    timerBg: 'rgba(2, 44, 34, 0.85)',
    timerBorder: 'rgba(4, 120, 87, 0.75)',
    timerText: '#6ee7b7',
    cancelOldColor: '#94a3b8',
    cancelReplColor: '#34d399',
    cancelSimpleColor: '#fda4af'
  },
  white: {
    id: 'white',
    label: 'Whiteboard',
    isLight: true,
    outerBg: '#cbd5e1',
    frameBg: '#cbd5e1',
    frameGradient:
      'linear-gradient(135deg, #f1f5f9 0%, #cbd5e1 40%, #e2e8f0 72%, #94a3b8 100%)',
    frameLight: '#f8fafc',
    frameDark: '#64748b',
    frameInnerLip: '#334155',
    wsBg: '#ffffff',
    wsRadial:
      'radial-gradient(circle at 25% 20%, rgba(255, 255, 255, 0.95) 0%, transparent 55%), radial-gradient(circle at 80% 75%, rgba(226, 232, 240, 0.38) 0%, transparent 60%)',
    colBg: 'rgba(255, 255, 255, 0.96)',
    colBgSolid: '#ffffff',
    dividerBg: '#e2e8f0',
    dividerBorder: 'rgba(148, 163, 184, 0.75)',
    dividerHandle: 'rgba(100, 116, 139, 0.75)',
    qCardBg: 'rgba(240, 249, 255, 0.96)',
    qCardBorder: 'rgba(2, 132, 199, 0.55)',
    calloutBg: 'rgba(255, 255, 255, 0.97)',
    calloutBorder: 'rgba(2, 132, 199, 0.38)',
    pinnedBg: 'rgba(254, 243, 199, 0.88)',
    pinnedBorder: 'rgba(217, 119, 6, 0.55)',
    gridColor: 'rgba(15, 23, 42, 0.08)',
    textPrimary: '#0f172a',
    textSecondary: '#1e293b',
    stepNumColor: '#0369a1',
    qLabelColor: '#0369a1',
    qTextColor: '#0f172a',
    pinnedTextColor: '#78350f',
    pinnedNumColor: '#b45309',
    simpBg: 'rgba(237, 233, 254, 0.75)',
    simpBorder: 'rgba(124, 58, 237, 0.48)',
    simpTextColor: '#5b21b6',
    simpRuleColor: 'rgba(124, 58, 237, 0.25)',
    timerBg: 'rgba(209, 250, 229, 0.92)',
    timerBorder: 'rgba(5, 150, 105, 0.58)',
    timerText: '#065f46',
    cancelOldColor: '#64748b',
    cancelReplColor: '#047857',
    cancelSimpleColor: '#be123c'
  }
};

export function getBoardThemePalette(theme?: BoardTheme): BoardThemePalette {
  return BOARD_THEME_PALETTES[theme || 'slate'] || BOARD_THEME_PALETTES.slate;
}

export interface StepBoxVisuals {
  hasBorder: boolean;
  fillCol: string;
  strokeCol: string;
  glowCol: string;
  boxShadow: string;
}

export function resolveStepBoxVisuals(
  boxKind: ResolvedNeonBoxKind,
  isCurrent: boolean,
  isLight: boolean,
  appearance?: BoardAppearanceConfig
): StepBoxVisuals {
  const hasBox = boxKind !== 'none' || isCurrent;
  if (!hasBox) {
    return {
      hasBorder: false,
      fillCol: 'transparent',
      strokeCol: 'transparent',
      glowCol: '',
      boxShadow: 'none'
    };
  }

  const cfg = appearance || DEFAULT_BOARD_APPEARANCE;
  const fillPct = Math.max(0, Math.min(100, cfg.boxFillOpacity ?? 0));
  const colorKey = cfg.boxColor && cfg.boxColor !== 'auto'
    ? cfg.boxColor
    : boxKind !== 'none'
      ? boxKind
      : 'sky';

  const specs: Record<
    string,
    {
      darkRgb: string;
      lightRgb: string;
      darkStroke: string;
      lightStroke: string;
      darkGlow: string;
      lightGlow: string;
      darkCssShadow: string;
      lightCssShadow: string;
    }
  > = {
    cyan: {
      darkRgb: '8, 51, 68',
      lightRgb: '207, 250, 254',
      darkStroke: 'rgba(34, 211, 238, 0.85)',
      lightStroke: 'rgba(8, 145, 178, 0.78)',
      darkGlow: 'rgba(34, 211, 238, 0.22)',
      lightGlow: 'rgba(8, 145, 178, 0.14)',
      darkCssShadow: '0 0 12px rgba(34, 211, 238, 0.16)',
      lightCssShadow: '0 2px 10px rgba(8, 145, 178, 0.12)'
    },
    amber: {
      darkRgb: '69, 26, 3',
      lightRgb: '254, 243, 199',
      darkStroke: 'rgba(251, 191, 36, 0.82)',
      lightStroke: 'rgba(217, 119, 6, 0.78)',
      darkGlow: 'rgba(251, 191, 36, 0.20)',
      lightGlow: 'rgba(217, 119, 6, 0.14)',
      darkCssShadow: '0 0 12px rgba(251, 191, 36, 0.14)',
      lightCssShadow: '0 2px 10px rgba(217, 119, 6, 0.12)'
    },
    emerald: {
      darkRgb: '2, 44, 34',
      lightRgb: '209, 250, 229',
      darkStroke: 'rgba(52, 211, 153, 0.85)',
      lightStroke: 'rgba(5, 150, 105, 0.78)',
      darkGlow: 'rgba(16, 185, 129, 0.24)',
      lightGlow: 'rgba(5, 150, 105, 0.14)',
      darkCssShadow: '0 0 14px rgba(16, 185, 129, 0.20)',
      lightCssShadow: '0 2px 10px rgba(5, 150, 105, 0.14)'
    },
    violet: {
      darkRgb: '46, 16, 101',
      lightRgb: '237, 233, 254',
      darkStroke: 'rgba(167, 139, 250, 0.85)',
      lightStroke: 'rgba(124, 58, 237, 0.75)',
      darkGlow: 'rgba(167, 139, 250, 0.22)',
      lightGlow: 'rgba(124, 58, 237, 0.14)',
      darkCssShadow: '0 0 12px rgba(167, 139, 250, 0.16)',
      lightCssShadow: '0 2px 10px rgba(124, 58, 237, 0.12)'
    },
    rose: {
      darkRgb: '76, 5, 25',
      lightRgb: '255, 228, 230',
      darkStroke: 'rgba(251, 113, 133, 0.85)',
      lightStroke: 'rgba(225, 29, 72, 0.75)',
      darkGlow: 'rgba(244, 63, 94, 0.22)',
      lightGlow: 'rgba(225, 29, 72, 0.14)',
      darkCssShadow: '0 0 12px rgba(244, 63, 94, 0.16)',
      lightCssShadow: '0 2px 10px rgba(225, 29, 72, 0.12)'
    },
    chalk: {
      darkRgb: '241, 245, 249',
      lightRgb: '15, 23, 42',
      darkStroke: 'rgba(241, 245, 249, 0.78)',
      lightStroke: 'rgba(30, 41, 59, 0.75)',
      darkGlow: 'rgba(241, 245, 249, 0.12)',
      lightGlow: 'rgba(15, 23, 42, 0.10)',
      darkCssShadow: '0 0 10px rgba(241, 245, 249, 0.12)',
      lightCssShadow: '0 2px 8px rgba(15, 23, 42, 0.10)'
    },
    sky: {
      darkRgb: '8, 47, 73',
      lightRgb: '224, 242, 254',
      darkStroke: 'rgba(56, 189, 248, 0.72)',
      lightStroke: 'rgba(2, 132, 199, 0.72)',
      darkGlow: '',
      lightGlow: '',
      darkCssShadow: '0 1px 4px rgba(0, 0, 0, 0.22)',
      lightCssShadow: '0 1px 4px rgba(2, 132, 199, 0.12)'
    }
  };

  const s = specs[colorKey] || specs.cyan;
  const maxAlpha = colorKey === 'chalk' ? 0.22 : isLight ? 0.92 : 0.65;
  const fillAlpha = Number(((fillPct / 100) * maxAlpha).toFixed(3));
  const rgb = isLight ? s.lightRgb : s.darkRgb;

  return {
    hasBorder: true,
    fillCol: fillPct <= 0 || fillAlpha <= 0.004 ? 'transparent' : `rgba(${rgb}, ${fillAlpha})`,
    strokeCol: isLight ? s.lightStroke : s.darkStroke,
    glowCol: isLight ? s.lightGlow : s.darkGlow,
    boxShadow: isLight ? s.lightCssShadow : s.darkCssShadow
  };
}

export interface FloatBoxVisuals {
  backgroundColor: string;
  borderColor: string;
  hasBorder: boolean;
  backdropBlur: boolean;
  boxShadow: string;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetY: number;
}

export function resolveFloatBoxVisuals(
  themePalette: BoardThemePalette,
  appearance?: BoardAppearanceConfig
): FloatBoxVisuals {
  const cfg = appearance || DEFAULT_BOARD_APPEARANCE;
  const floatPct = Math.max(0, Math.min(100, cfg.floatOpacity ?? 45));
  const hasBorder = cfg.floatBorder ?? true;
  const floatColor = cfg.floatColor || 'board';
  const isLight = themePalette.isLight;

  const boardDarkRgb =
    themePalette.id === 'green'
      ? '10, 28, 22'
      : themePalette.id === 'navy'
        ? '7, 20, 44'
        : '10, 18, 34';
  const boardDarkBorder =
    themePalette.id === 'green'
      ? 'rgba(110, 231, 183, 0.62)'
      : 'rgba(56, 189, 248, 0.62)';

  const colorMap: Record<string, { darkRgb: string; lightRgb: string; darkBorder: string; lightBorder: string; darkGlow: string }> = {
    board: {
      darkRgb: boardDarkRgb,
      lightRgb: '255, 255, 255',
      darkBorder: boardDarkBorder,
      lightBorder: 'rgba(2, 132, 199, 0.58)',
      darkGlow: 'rgba(34, 211, 238, 0.14)'
    },
    cyan: {
      darkRgb: '8, 51, 68',
      lightRgb: '236, 254, 255',
      darkBorder: 'rgba(34, 211, 238, 0.72)',
      lightBorder: 'rgba(8, 145, 178, 0.68)',
      darkGlow: 'rgba(34, 211, 238, 0.18)'
    },
    amber: {
      darkRgb: '69, 26, 3',
      lightRgb: '255, 251, 235',
      darkBorder: 'rgba(251, 191, 36, 0.72)',
      lightBorder: 'rgba(217, 119, 6, 0.68)',
      darkGlow: 'rgba(251, 191, 36, 0.16)'
    },
    emerald: {
      darkRgb: '2, 44, 34',
      lightRgb: '236, 253, 245',
      darkBorder: 'rgba(52, 211, 153, 0.72)',
      lightBorder: 'rgba(5, 150, 105, 0.68)',
      darkGlow: 'rgba(16, 185, 129, 0.18)'
    },
    violet: {
      darkRgb: '46, 16, 101',
      lightRgb: '245, 243, 255',
      darkBorder: 'rgba(167, 139, 250, 0.72)',
      lightBorder: 'rgba(124, 58, 237, 0.68)',
      darkGlow: 'rgba(167, 139, 250, 0.18)'
    },
    rose: {
      darkRgb: '76, 5, 25',
      lightRgb: '255, 241, 242',
      darkBorder: 'rgba(251, 113, 133, 0.72)',
      lightBorder: 'rgba(225, 29, 72, 0.68)',
      darkGlow: 'rgba(244, 63, 94, 0.18)'
    }
  };

  const c = colorMap[floatColor] || colorMap.board;
  const alpha = Number((floatPct / 100).toFixed(3));
  const rgb = isLight ? c.lightRgb : c.darkRgb;
  const borderColor = hasBorder ? (isLight ? c.lightBorder : c.darkBorder) : 'transparent';
  const backgroundColor = floatPct <= 0 || alpha <= 0.005 ? 'transparent' : `rgba(${rgb}, ${alpha})`;
  const shadowScale = Math.min(1, floatPct / 55);
  const backdropBlur = floatPct > 5;

  let boxShadow = 'none';
  if (shadowScale > 0.04) {
    boxShadow = isLight
      ? `0 12px 30px rgba(15, 23, 42, ${(0.15 * shadowScale).toFixed(3)})`
      : `0 12px 34px rgba(0, 0, 0, ${(0.48 * shadowScale).toFixed(3)}), 0 0 18px ${c.darkGlow}`;
  } else if (hasBorder && !isLight) {
    boxShadow = `0 0 14px ${c.darkGlow}`;
  }

  return {
    backgroundColor,
    borderColor,
    hasBorder,
    backdropBlur,
    boxShadow,
    shadowColor:
      shadowScale <= 0.04
        ? 'transparent'
        : isLight
          ? `rgba(15, 23, 42, ${(0.16 * shadowScale).toFixed(3)})`
          : `rgba(0, 0, 0, ${(0.52 * shadowScale).toFixed(3)})`,
    shadowBlur: shadowScale <= 0.04 ? 0 : Math.round((isLight ? 22 : 26) * shadowScale),
    shadowOffsetY: shadowScale <= 0.04 ? 0 : Math.round((isLight ? 8 : 9) * shadowScale)
  };
}

export interface InlineChunk {
  kind: 'text' | 'sup' | 'cancel' | 'cancelReplace' | 'cancelReplaceBelow';
  text: string;
  replacement?: string;
}

export interface MathToken {
  kind: 'inline' | 'fraction' | 'newline';
  highlighted: boolean;
  chunks?: InlineChunk[];
  numChunks?: InlineChunk[];
  denChunks?: InlineChunk[];
  width: number;
  height: number;
  numWidth?: number;
  denWidth?: number;
}

export interface WrappedRow {
  tokens: MathToken[];
  height: number;
}

export type StepColId = 'col1' | 'col2' | 'col3';

export function replaceMathSymbols(raw: string): string {
  return raw
    .replace(/\\theta/g, 'θ')
    .replace(/\\pi/g, 'π')
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\approx/g, '≈')
    .replace(/\\angle/g, '∠')
    .replace(/\\Delta/g, '△')
    .replace(/\\le/g, '≤')
    .replace(/\\ge/g, '≥')
    .replace(/\^2/g, '²')
    .replace(/\^3/g, '³')
    .replace(/\^\circ/g, '°');
}

export function parseInlineChunks(raw: string): InlineChunk[] {
  const out: InlineChunk[] = [];
  const cancelRegex = /(\\cancelb?\[[^\]]+\]\{(?:[^{}]|\{[^{}]*\})+\}|\\cancel\{(?:[^{}]|\{[^{}]*\})+\})/g;
  const cancelParts = raw.split(cancelRegex);

  const flattenNestedCancelText = (s: string) => s.replace(/\\cancelb?\[[^\]]*\]\{([^{}]*)\}/g, '$1').replace(/\\cancel\{([^{}]*)\}/g, '$1');

  for (const cPart of cancelParts) {
    if (!cPart) continue;
    const belowMatch = cPart.match(/^\\cancelb\[([^\]]+)\]\{((?:[^{}]|\{[^{}]*\})+)\}$/);
    if (belowMatch) {
      out.push({ kind: 'cancelReplaceBelow', replacement: belowMatch[1], text: flattenNestedCancelText(belowMatch[2]) });
      continue;
    }
    const replMatch = cPart.match(/^\\cancel\[([^\]]+)\]\{((?:[^{}]|\{[^{}]*\})+)\}$/);
    if (replMatch) {
      out.push({ kind: 'cancelReplace', replacement: replMatch[1], text: flattenNestedCancelText(replMatch[2]) });
      continue;
    }
    const simpleMatch = cPart.match(/^\\cancel\{((?:[^{}]|\{[^{}]*\})+)\}$/);
    if (simpleMatch) {
      out.push({ kind: 'cancel', text: flattenNestedCancelText(simpleMatch[1]) });
      continue;
    }

    const formatted = replaceMathSymbols(cPart);
    const expParts = formatted.split(/(\^[a-zA-Z0-9°]+|\^\{[^{}]+\})/g);
    for (const ep of expParts) {
      if (!ep) continue;
      if (ep.startsWith('^{') && ep.endsWith('}')) {
        out.push({ kind: 'sup', text: ep.slice(2, -1) });
      } else if (ep.startsWith('^')) {
        out.push({ kind: 'sup', text: ep.slice(1) });
      } else {
        out.push({ kind: 'text', text: ep });
      }
    }
  }
  return out;
}

export function measureInlineChunks(
  ctx: CanvasRenderingContext2D,
  chunks: InlineChunk[],
  fontPx: number,
  fontFam: string
): { width: number; height: number } {
  let w = 0;
  let hasCancelRepl = false;
  for (const ch of chunks) {
    if (ch.kind === 'sup') {
      ctx.font = `700 ${Math.round(fontPx * 0.72)}px ${fontFam}`;
      w += ctx.measureText(ch.text).width;
    } else if (ch.kind === 'cancelReplace' || ch.kind === 'cancelReplaceBelow') {
      hasCancelRepl = true;
      ctx.font = `600 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const baseW = ctx.measureText(ch.text).width;
      ctx.font = `700 ${Math.round(fontPx * 0.68)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const replW = ctx.measureText(ch.replacement || '').width;
      w += Math.max(baseW, replW) + 5;
    } else if (ch.kind === 'cancel') {
      ctx.font = `600 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      w += ctx.measureText(ch.text).width + 4;
    } else {
      ctx.font = `500 ${fontPx}px ${fontFam}`;
      w += ctx.measureText(ch.text).width;
    }
  }
  return { width: w, height: hasCancelRepl ? fontPx * 1.72 : fontPx * 1.42 };
}

export function tokenizeMathLine(
  ctx: CanvasRenderingContext2D,
  rawText: string,
  fontPx: number,
  fontFam: string
): MathToken[] {
  const displaySource = stripBoxTags(rawText);
  const tokens: MathToken[] = [];
  const rawLines = displaySource.split(/\r?\n/);
  const fractionRegex =
    /(\\frac\{[^{}]+\}\{[^{}]+\}|\[(?:\\cancelb?\[[^\]]*\]\{(?:[^{}]|\{[^{}]*\})*\}|[^\[\]])+\/(?:\\cancelb?\[[^\]]*\]\{(?:[^{}]|\{[^{}]*\})*\}|[^\[\]])+\]|(?<![\/\w])\d+(?:\.\d+)?(?:\s*(?:mm|cm|m|km|dm|kg|g|ml|l|s|min|hr|hrs|π|°))?\s*\/\s*\d+(?:\.\d+)?(?:\s*(?:mm|cm|m|km|dm|kg|g|ml|l|s|min|hr|hrs|π|°))?(?![\/\w]))/g;

  const anchorEqRe = /^([^\n=≈]+?)([ \t\u00A0\u2002\u2003\u2007\u2009]+)([=≈][\s\S]*)$/;
  const wideSpaceRe = /(?:[ \t\u00A0\u2002\u2003\u2007\u2009]{2,}|\t)/;
  const contEqRe = /^[ \t\u00A0\u2002\u2003\u2007\u2009]+([=≈][\s\S]*)$/;
  const alignedPadByLine = new Map<number, { rhs: string; padW: number; lhs?: string; isAnchor?: boolean }>();

  for (let i = 0; i < rawLines.length; i++) {
    const anchorMatch = rawLines[i].match(anchorEqRe);
    const lhsCandidate = anchorMatch ? anchorMatch[1].trim() : '';
    const hasWideGap = Boolean(anchorMatch && wideSpaceRe.test(anchorMatch[2]));
    const nextAnchorMatch = i + 1 < rawLines.length ? rawLines[i + 1].match(anchorEqRe) : null;
    const nextLhs = nextAnchorMatch ? nextAnchorMatch[1].trim() : '';
    const nextIsWideAnchor = Boolean(
      hasWideGap &&
      nextAnchorMatch &&
      wideSpaceRe.test(nextAnchorMatch[2]) &&
      nextLhs.length > 0 &&
      nextLhs.length <= 30
    );
    const nextIsCont = i + 1 < rawLines.length && contEqRe.test(rawLines[i + 1]);

    if (anchorMatch && lhsCandidate.length > 0 && lhsCandidate.length <= 30 && (nextIsCont || nextIsWideAnchor)) {
      const gapSpaces = Math.min(6, Math.max(2, anchorMatch[2].replace(/\t/g, '    ').length));
      const gapW = tokenizeMathLine(ctx, ' '.repeat(gapSpaces), fontPx, fontFam).reduce((s, t) => s + t.width, 0);
      const blockAnchors: Array<{ lineIdx: number; lhs: string; rhs: string; lhsPureW: number }> = [];
      const contLines: Array<{ lineIdx: number; rhs: string }> = [];

      const measurePureLhs = (txt: string) =>
        tokenizeMathLine(ctx, txt, fontPx, fontFam).reduce((acc, t) => acc + t.width, 0);

      blockAnchors.push({ lineIdx: i, lhs: lhsCandidate, rhs: anchorMatch[3].trimStart(), lhsPureW: measurePureLhs(lhsCandidate) });

      while (i + 1 < rawLines.length) {
        const nextCont = rawLines[i + 1].match(contEqRe);
        if (nextCont) {
          i++;
          contLines.push({ lineIdx: i, rhs: nextCont[1].trimStart() });
          continue;
        }
        const subAnchor = rawLines[i + 1].match(anchorEqRe);
        const subLhs = subAnchor ? subAnchor[1].trim() : '';
        const subCont = i + 2 < rawLines.length && contEqRe.test(rawLines[i + 2]);
        if (subAnchor && subLhs.length > 0 && subLhs.length <= 30 && (wideSpaceRe.test(subAnchor[2]) || subCont)) {
          i++;
          blockAnchors.push({ lineIdx: i, lhs: subLhs, rhs: subAnchor[3].trimStart(), lhsPureW: measurePureLhs(subLhs) });
          continue;
        }
        if (!rawLines[i + 1].trim() && i + 2 < rawLines.length) {
          const afterCont = contEqRe.test(rawLines[i + 2]);
          const afterAnchor = rawLines[i + 2].match(anchorEqRe);
          const afterLhs = afterAnchor ? afterAnchor[1].trim() : '';
          const afterSubCont = i + 3 < rawLines.length && contEqRe.test(rawLines[i + 3]);
          if (
            afterCont ||
            (afterAnchor && afterLhs.length > 0 && afterLhs.length <= 30 && (wideSpaceRe.test(afterAnchor[2]) || afterSubCont))
          ) {
            i++;
            continue;
          }
        }
        break;
      }

      const maxCol1W = Math.max(...blockAnchors.map(a => a.lhsPureW)) + gapW;
      for (const a of blockAnchors) {
        alignedPadByLine.set(a.lineIdx, {
          lhs: a.lhs,
          rhs: a.rhs,
          padW: Math.max(0, maxCol1W - a.lhsPureW),
          isAnchor: true
        });
      }
      for (const c of contLines) {
        alignedPadByLine.set(c.lineIdx, { rhs: c.rhs, padW: maxCol1W });
      }
    }
  }

  rawLines.forEach((origLine, lineIdx) => {
    if (lineIdx > 0) {
      tokens.push({
        kind: 'newline',
        highlighted: false,
        width: 0,
        height: fontPx * 1.42
      });
    }
    const alignedInfo = alignedPadByLine.get(lineIdx);
    const rawLine = alignedInfo ? alignedInfo.rhs : origLine;
    if (alignedInfo?.isAnchor && alignedInfo.lhs) {
      tokens.push(...tokenizeMathLine(ctx, alignedInfo.lhs, fontPx, fontFam));
    }
    if (alignedInfo && alignedInfo.padW > 0) {
      tokens.push({
        kind: 'inline',
        highlighted: false,
        chunks: [{ kind: 'text', text: '' }],
        width: alignedInfo.padW,
        height: fontPx * 1.42
      });
    }
    const hlParts = rawLine.split(/(==.*?==)/g);

    for (const hlPart of hlParts) {
      if (!hlPart) continue;
      let isHl = false;
      let content = hlPart;
      if (hlPart.startsWith('==') && hlPart.endsWith('==') && hlPart.length > 4) {
        isHl = true;
        content = hlPart.slice(2, -2);
      }

      const subParts = content.split(fractionRegex);
    for (const part of subParts) {
      if (!part) continue;

      let numStr: string | null = null;
      let denStr: string | null = null;

      const fracMatch = part.match(/^\\frac\{([^{}]+)\}\{([^{}]+)\}$/);
      if (fracMatch) {
        numStr = fracMatch[1];
        denStr = fracMatch[2];
      }

      if (!numStr && part.startsWith('[') && part.endsWith(']')) {
        const inner = part.slice(1, -1);
        let slashIdx = -1;
        let braceDepth = 0;
        for (let i = 0; i < inner.length; i++) {
          if (inner[i] === '{') braceDepth++;
          else if (inner[i] === '}') braceDepth--;
          else if (inner[i] === '/' && braceDepth === 0) {
            slashIdx = i;
            break;
          }
        }
        if (slashIdx !== -1) {
          numStr = inner.slice(0, slashIdx).trim();
          denStr = inner.slice(slashIdx + 1).trim();
        }
      }

      if (!numStr) {
        const numFracMatch = part.match(
          /^(\d+(?:\.\d+)?(?:\s*(?:mm|cm|m|km|dm|kg|g|ml|l|s|min|hr|hrs|π|°))?)\s*\/\s*(\d+(?:\.\d+)?(?:\s*(?:mm|cm|m|km|dm|kg|g|ml|l|s|min|hr|hrs|π|°))?)$/
        );
        if (numFracMatch) {
          numStr = numFracMatch[1].trim();
          denStr = numFracMatch[2].trim();
        }
      }

      if (numStr !== null && denStr !== null) {
        const fracFont = fontPx * 0.88;
        const numChunks = parseInlineChunks(numStr);
        const denChunks = parseInlineChunks(denStr);
        const nm = measureInlineChunks(ctx, numChunks, fracFont, fontFam);
        const dm = measureInlineChunks(ctx, denChunks, fracFont, fontFam);
        const fracW = Math.max(nm.width, dm.width) + 8;
        const fracH = nm.height + dm.height + 3;
        tokens.push({
          kind: 'fraction',
          highlighted: isHl,
          numChunks,
          denChunks,
          numWidth: nm.width,
          denWidth: dm.width,
          width: fracW + 4,
          height: fracH
        });
      } else {
        const wordParts = part.split(/(\s+)/);
        for (const wp of wordParts) {
          if (!wp) continue;
          const chunks = parseInlineChunks(wp);
          const m = measureInlineChunks(ctx, chunks, fontPx, fontFam);
          tokens.push({
            kind: 'inline',
            highlighted: isHl,
            chunks,
            width: m.width,
            height: m.height
          });
        }
      }
    }
  }
  });

  return tokens;
}

export function wrapMathTokens(tokens: MathToken[], maxWidth: number, fontPx: number): WrappedRow[] {
  const rows: WrappedRow[] = [];
  let current: MathToken[] = [];
  let curW = 0;
  let curH = fontPx * 1.42;

  let justSoftWrapped = false;

  for (const tok of tokens) {
    if (tok.kind === 'newline') {
      rows.push({ tokens: current, height: current.length > 0 ? curH : fontPx * 0.9 });
      current = [];
      curW = 0;
      curH = fontPx * 1.42;
      justSoftWrapped = false;
      continue;
    }

    const isWhitespaceOnly =
      tok.kind === 'inline' &&
      tok.chunks?.length === 1 &&
      tok.chunks[0].kind === 'text' &&
      /^\s+$/.test(tok.chunks[0].text);

    if (justSoftWrapped && current.length === 0 && isWhitespaceOnly) {
      justSoftWrapped = false;
      continue;
    }

    if (current.length > 0 && curW + tok.width > maxWidth && !isWhitespaceOnly) {
      rows.push({ tokens: current, height: curH });
      current = [tok];
      curW = tok.width;
      curH = Math.max(fontPx * 1.42, tok.height);
      justSoftWrapped = true;
    } else {
      current.push(tok);
      curW += tok.width;
      curH = Math.max(curH, tok.height);
      justSoftWrapped = false;
    }
  }

  if (current.length > 0) {
    rows.push({ tokens: current, height: curH });
  }
  return rows;
}

let sharedMeasureCanvas: HTMLCanvasElement | null = null;
function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!sharedMeasureCanvas) {
    sharedMeasureCanvas = document.createElement('canvas');
  }
  return sharedMeasureCanvas.getContext('2d');
}

const FONT_FAM = "'Plus Jakarta Sans', system-ui, sans-serif";

export function measureStepCardBox(
  ctx: CanvasRenderingContext2D | null,
  step: StepItem,
  idx: number,
  colW: number,
  fontPx: number,
  textScale: number,
  showMarginTimers: boolean,
  showStepNumbers = false,
  fontFam: string = FONT_FAM
): { cardH: number; rows: WrappedRow[]; prefixW: number; numBadgeW: number; timerBadgeW: number } {
  const padX = 12 * textScale;
  const cardInnerPadX = 10 * textScale;
  const cardInnerPadY = 6 * textScale;
  const stepNumPx = Math.round(11 * textScale);
  const timerPx = Math.round(10 * textScale);

  if (!ctx) {
    const estChars = Math.max(12, Math.floor((colW - 60) / Math.max(6, fontPx * 0.54)));
    const lines = stripBoxTags(step.text)
      .split(/\r?\n/)
      .reduce((acc, ln) => acc + Math.max(1, Math.ceil(ln.length / estChars)), 0);
    return {
      cardH: Math.max(1, lines) * fontPx * 1.48 + cardInnerPadY * 2,
      rows: [],
      prefixW: (showStepNumbers ? 24 : 0) + (showMarginTimers ? 36 : 0),
      numBadgeW: showStepNumbers ? 18 : 0,
      timerBadgeW: showMarginTimers ? 30 : 0
    };
  }

  let numBadgeW = 0;
  if (showStepNumbers) {
    ctx.font = `700 ${stepNumPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    numBadgeW = Math.max(18 * textScale, ctx.measureText(`${idx + 1}.`).width + 4);
  }

  let timerBadgeW = 0;
  if (showMarginTimers) {
    ctx.font = `600 ${timerPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    timerBadgeW = ctx.measureText(`+${step.holdSecs}s`).width + 10 * textScale;
  }

  const gapCount = (numBadgeW > 0 ? 1 : 0) + (timerBadgeW > 0 ? 1 : 0);
  const prefixW = numBadgeW + timerBadgeW + gapCount * 8 * textScale;
  const availTextW = Math.max(60, colW - padX * 2 - cardInnerPadX * 2 - prefixW);
  const tokens = tokenizeMathLine(ctx, step.text, fontPx, fontFam);
  const rows = wrapMathTokens(tokens, availTextW, fontPx);
  const textBlockH = rows.reduce((sum, r, rIdx) => sum + r.height + (rIdx > 0 ? 3 : 0), 0);
  const cardH = Math.max(fontPx * 1.45, textBlockH) + cardInnerPadY * 2;

  return { cardH, rows, prefixW, numBadgeW, timerBadgeW };
}

export type StepPlacement = 'col1' | 'col2' | 'col3' | 'pinned' | 'callout' | 'hidden';

export interface SimplificationRun {
  startIdx: number;
  endIdx: number;
  isOpen: boolean;
  indices: number[];
}

export interface CalloutAnchorInfo {
  col: StepColId;
  topY: number;
  anchorStepIdx: number;
}

export interface StepFlowLayoutInput {
  steps: StepItem[];
  autoFlowColumns: boolean;
  overflowMode?: 'conveyor' | 'scroll' | 'col3';
  activeStepIdx?: number;
  activeStepTextRevealed?: boolean;
  wsWidth: number;
  wsHeight: number;
  col1Width: number;
  col2Width: number;
  col3CandidateWidth: number;
  stepFontSize: number;
  textFocusZoom: number;
  showMarginTimers: boolean;
  showStepNumbers?: boolean;
  fontFamily?: string;
  showQuestionBox: boolean;
  qCardRect: QCardRect;
  headerOffsetPx?: number;
  textScale?: number;
  ctxOverride?: CanvasRenderingContext2D | null;
}

export interface StepFlowLayoutResult {
  assignments: StepPlacement[];
  pinnedIndices: number[];
  pinnedBlockHeight: number;
  simplificationRuns: SimplificationRun[];
  openSimplificationStepSet: Set<number>;
  activeCalloutIndices: number[];
  calloutAnchor: CalloutAnchorInfo | null;
  needsCol3: boolean;
  activePanelIdx: number;
  totalPanels: number;
  maxFocusFontByStep: number[];
  colTopPads: Record<StepColId, number>;
  colUsableHeights: Record<StepColId, number>;
}

export function computeEffectiveShowQuestionBox(
  steps: StepItem[],
  activeStepIdx: number,
  showQuestionBox: boolean,
  autoHideQuestion?: boolean
): boolean {
  if (!showQuestionBox) return false;
  if (!autoHideQuestion) return true;
  let revealUntilIdx = 1;
  const maxScan = Math.min(steps.length - 1, 6);
  for (let i = 0; i <= maxScan; i++) {
    if ((steps[i]?.questionHighlight || '').trim()) {
      revealUntilIdx = i;
    }
  }
  return activeStepIdx <= revealUntilIdx;
}

export function computeColumnTopPads(
  wsWidth: number,
  wsHeight: number,
  col1W: number,
  col2W: number,
  col3W: number,
  showQuestionBox: boolean,
  qCardRect: QCardRect,
  headerOffsetPx: number,
  textScale: number
): Record<StepColId, number> {
  const basePad = Math.round(12 * textScale);
  if (!showQuestionBox || qCardRect.y >= 0.12) {
    return { col1: basePad, col2: basePad, col3: basePad };
  }
  const qBottom = Math.max(
    basePad,
    Math.round((qCardRect.y + qCardRect.h + 0.015) * wsHeight) - headerOffsetPx
  );
  const safeWsW = Math.max(1, wsWidth);
  const qLeft = qCardRect.x;
  const qRight = qCardRect.x + qCardRect.w;

  const col1Right = col1W / safeWsW;
  const col2Left = col1Right;
  const col2Right = (col1W + (col1W > 0 && col2W > 0 ? 6 : 0) + col2W) / safeWsW;
  const col3Left = col2Right;
  const col3Right = (col1W + col2W + col3W + 12) / safeWsW;

  const overlaps = (a0: number, a1: number, b0: number, b1: number) => a1 > b0 && a0 < b1;

  return {
    col1: col1W > 0 && overlaps(0, col1Right, qLeft, qRight) ? qBottom : basePad,
    col2: col2W > 0 && overlaps(col2Left, col2Right, qLeft, qRight) ? qBottom : basePad,
    col3: col3W > 0 && overlaps(col3Left, col3Right, qLeft, qRight) ? qBottom : basePad
  };
}

const getStepBaseFontPx = (
  step: StepItem | undefined,
  globalStepFontSize: number,
  textScale: number
): number => {
  const custom = step?.customFontSize;
  const px =
    typeof custom === 'number' && Number.isFinite(custom) && custom >= 10
      ? Math.min(48, Math.max(10, custom))
      : globalStepFontSize;
  return px * textScale;
};

export function computeStepColumnAssignments(input: StepFlowLayoutInput): StepFlowLayoutResult {
  const {
    steps,
    autoFlowColumns,
    overflowMode = 'conveyor',
    activeStepIdx = Math.max(0, steps.length - 1),
    activeStepTextRevealed = true,
    wsWidth,
    wsHeight,
    col1Width,
    col2Width,
    col3CandidateWidth,
    stepFontSize,
    textFocusZoom,
    showMarginTimers,
    showStepNumbers = false,
    fontFamily = FONT_FAM,
    showQuestionBox,
    qCardRect,
    headerOffsetPx = 0,
    textScale = 1,
    ctxOverride
  } = input;

  const ctx = ctxOverride ?? getMeasureCtx();
  const baseFontPx = stepFontSize * textScale;
  const focusScale = Math.max(1, textFocusZoom / 100);
  const cardGap = Math.round(8 * textScale);
  const bottomGuard = Math.round(8 * textScale);
  const curtainHeaderH = Math.round(22 * textScale);

  const colTopPads = computeColumnTopPads(
    wsWidth,
    wsHeight,
    col1Width,
    col2Width,
    col3CandidateWidth,
    showQuestionBox,
    qCardRect,
    headerOffsetPx,
    textScale
  );

  const usableH = (col: StepColId) =>
    Math.max(90, wsHeight - headerOffsetPx - colTopPads[col] - bottomGuard);

  const colUsableHeights: Record<StepColId, number> = {
    col1: usableH('col1'),
    col2: usableH('col2'),
    col3: usableH('col3')
  };

  // 1. Identify consecutive Simplification Curtain blocks and whether each curtain is OPEN or LIFTED
  const simplificationRuns: SimplificationRun[] = [];
  const openSimplificationStepSet = new Set<number>();
  const liftedSimplificationStepSet = new Set<number>();
  const firstOpenSimpStepSet = new Set<number>();

  let rStart = -1;
  for (let i = 0; i <= steps.length; i++) {
    const isSimp =
      i < steps.length && Boolean(steps[i].isSimplification) && !steps[i].pinned && !steps[i].isCallout;
    if (isSimp && rStart === -1) {
      rStart = i;
    } else if (!isSimp && rStart !== -1) {
      const rEnd = i - 1;
      const isOpen = activeStepIdx >= rStart && activeStepIdx <= rEnd;
      const isLifted = activeStepIdx > rEnd;
      const indices: number[] = [];
      for (let k = rStart; k <= rEnd; k++) {
        indices.push(k);
        if (isOpen && k <= activeStepIdx) openSimplificationStepSet.add(k);
        if (isLifted) liftedSimplificationStepSet.add(k);
      }
      if (isOpen) firstOpenSimpStepSet.add(rStart);
      simplificationRuns.push({ startIdx: rStart, endIdx: rEnd, isOpen, indices });
      rStart = -1;
    }
  }

  // 2. Collect revealed Pinned steps (anchored at top of Column 1 till the end)
  const hideActiveStep = !activeStepTextRevealed;
  const pinnedIndices: number[] = [];
  if (col1Width > 16) {
    for (let i = 0; i < steps.length && i <= activeStepIdx; i++) {
      if (i === activeStepIdx && hideActiveStep) continue;
      if (steps[i].pinned) {
        pinnedIndices.push(i);
      }
    }
  }

  let pinnedBlockHeight = 0;
  if (pinnedIndices.length > 0 && col1Width > 16) {
    const pinCardsH = pinnedIndices.reduce((acc, idx, pIdx) => {
      const pStep = steps[idx];
      const pCustom = pStep?.customFontSize;
      const pFontPx =
        typeof pCustom === 'number' && Number.isFinite(pCustom) && pCustom >= 10
          ? Math.min(48, Math.max(10, pCustom)) * textScale
          : Math.max(11 * textScale, baseFontPx * 0.92);
      const m = measureStepCardBox(
        ctx,
        pStep,
        idx,
        Math.max(140, col1Width - 8 * textScale),
        pFontPx,
        textScale,
        false,
        showStepNumbers,
        fontFamily
      );
      return acc + m.cardH + (pIdx > 0 ? Math.round(5 * textScale) : 0);
    }, 0);
    pinnedBlockHeight = Math.min(
      Math.round(colUsableHeights.col1 * 0.52),
      pinCardsH + Math.round(12 * textScale)
    );
  }

  const col1FlowCapH = Math.max(70, colUsableHeights.col1 - pinnedBlockHeight);

  // Determine Active Floating Callout Run (if current step is marked isCallout)
  const activeCalloutIndices: number[] = [];
  const curStep = steps[activeStepIdx];
  let calloutRunStart = -1;
  if (curStep && curStep.isCallout && !curStep.pinned) {
    calloutRunStart = activeStepIdx;
    const grp = (curStep.calloutGroup || '').trim();
    if (grp) {
      while (
        calloutRunStart > 0 &&
        steps[calloutRunStart - 1].isCallout &&
        !steps[calloutRunStart - 1].pinned &&
        (steps[calloutRunStart - 1].calloutGroup || '').trim() === grp
      ) {
        calloutRunStart--;
      }
    }
    for (let k = calloutRunStart; k <= activeStepIdx; k++) {
      if (k === activeStepIdx && hideActiveStep) continue;
      activeCalloutIndices.push(k);
    }
  }

  // Manual (non-Auto-Flow) mode
  if (!autoFlowColumns) {
    const assignments: StepPlacement[] = [];
    const colUsed: Record<StepColId, number> = { col1: 0, col2: 0, col3: 0 };
    const usedBeforeStep: number[] = new Array(steps.length).fill(0);
    let needsCol3 = false;

    steps.forEach((s, idx) => {
      if (!s.text || !s.text.trim() || (idx === activeStepIdx && hideActiveStep)) {
        assignments.push('hidden');
        return;
      }
      if (s.pinned) {
        assignments.push(idx <= activeStepIdx && !(idx === activeStepIdx && hideActiveStep) && col1Width > 16 ? 'pinned' : 'hidden');
        return;
      }
      if (s.isCallout) {
        assignments.push(activeCalloutIndices.includes(idx) ? 'callout' : 'hidden');
        return;
      }
      if (liftedSimplificationStepSet.has(idx)) {
        assignments.push('hidden');
        return;
      }
      const target: StepColId =
        s.col === 'col1' && col1Width > 0
          ? 'col1'
          : s.col === 'col3'
            ? 'col3'
            : col2Width > 0
              ? 'col2'
              : col1Width > 0
                ? 'col1'
                : 'col3';
      if (target === 'col3' && idx <= activeStepIdx) needsCol3 = true;
      assignments.push(target);
      const w = target === 'col1' ? col1Width : target === 'col2' ? col2Width : col3CandidateWidth;
      const stepBaseFontPx = getStepBaseFontPx(s, stepFontSize, textScale);
      const m = measureStepCardBox(
        ctx,
        s,
        idx,
        Math.max(140, w),
        stepBaseFontPx,
        textScale,
        showMarginTimers,
        showStepNumbers,
        fontFamily
      );
      const extraH = firstOpenSimpStepSet.has(idx) ? curtainHeaderH : 0;
      usedBeforeStep[idx] = colUsed[target];
      colUsed[target] += (colUsed[target] > 0 ? cardGap : 0) + m.cardH + extraH;
    });

    const maxFocusFontByStep = steps.map((s, idx) => {
      const col = assignments[idx];
      const stepBaseFontPx = getStepBaseFontPx(s, stepFontSize, textScale);
      if (col === 'pinned' || col === 'callout' || col === 'hidden') return stepBaseFontPx;
      const w = col === 'col1' ? col1Width : col === 'col2' ? col2Width : col3CandidateWidth;
      const capH = col === 'col1' ? col1FlowCapH : colUsableHeights[col];
      const remH = Math.max(stepBaseFontPx * 2, capH - usedBeforeStep[idx] - (usedBeforeStep[idx] > 0 ? cardGap : 0));
      return findMaxFittingFontPx(
        ctx,
        s,
        idx,
        Math.max(140, w),
        stepBaseFontPx,
        stepBaseFontPx * focusScale,
        remH,
        textScale,
        showMarginTimers,
        showStepNumbers,
        fontFamily
      );
    });

    let calloutAnchor: CalloutAnchorInfo | null = null;
    if (activeCalloutIndices.length > 0) {
      let anchorIdx = -1;
      let anchorIsPinned = false;
      for (let j = calloutRunStart - 1; j >= 0; j--) {
        const p = assignments[j];
        if (p === 'pinned') {
          anchorIdx = j;
          anchorIsPinned = true;
          break;
        }
        if (p === 'col1' || p === 'col2' || p === 'col3') {
          anchorIdx = j;
          break;
        }
      }
      if (anchorIdx !== -1 && anchorIsPinned) {
        calloutAnchor = {
          col: col1Width > 0 ? 'col1' : 'col2',
          topY: colTopPads.col1,
          anchorStepIdx: anchorIdx
        };
      } else if (anchorIdx !== -1) {
        const aCol = assignments[anchorIdx] as StepColId;
        const baseTop = colTopPads[aCol] + (aCol === 'col1' ? pinnedBlockHeight : 0);
        const stepOffset =
          usedBeforeStep[anchorIdx] + (usedBeforeStep[anchorIdx] > 0 ? cardGap : 0);
        calloutAnchor = {
          col: aCol,
          topY: baseTop + stepOffset,
          anchorStepIdx: anchorIdx
        };
      } else {
        calloutAnchor = {
          col: col1Width > 0 ? 'col1' : 'col2',
          topY: colTopPads.col1 + pinnedBlockHeight,
          anchorStepIdx: -1
        };
      }
    }

    return {
      assignments,
      pinnedIndices,
      pinnedBlockHeight,
      simplificationRuns,
      openSimplificationStepSet,
      activeCalloutIndices,
      calloutAnchor,
      needsCol3,
      activePanelIdx: 0,
      totalPanels: 2,
      maxFocusFontByStep,
      colTopPads,
      colUsableHeights
    };
  }

  // 3. Auto-Flow across Panels (Panel 0 fills Col 1, Panel 1 fills Col 2, Panel 2+ handles Conveyor/Scroll/Col3)
  const effectiveCol1W = col1Width > 16 ? col1Width : 0;
  const effectiveCol2W = col2Width > 16 ? col2Width : 0;

  const widthForPanel = (panelIdx: number): number => {
    if (effectiveCol1W > 0 && effectiveCol2W > 0) {
      if (overflowMode === 'conveyor') {
        return panelIdx === 0 ? effectiveCol1W : effectiveCol2W;
      }
      if (overflowMode === 'scroll') {
        return panelIdx === 0 ? effectiveCol1W : effectiveCol2W;
      }
      return panelIdx === 0 ? effectiveCol1W : panelIdx === 1 ? effectiveCol2W : col3CandidateWidth;
    }
    if (effectiveCol1W > 0) return effectiveCol1W;
    if (effectiveCol2W > 0) return effectiveCol2W;
    return col3CandidateWidth;
  };

  const heightCapForPanel = (panelIdx: number): number => {
    if (effectiveCol1W > 0 && effectiveCol2W > 0) {
      if (panelIdx === 0) return col1FlowCapH;
      if (overflowMode === 'conveyor') return colUsableHeights.col2;
      if (overflowMode === 'scroll') return colUsableHeights.col2;
      return panelIdx === 1 ? colUsableHeights.col2 : colUsableHeights.col3;
    }
    if (effectiveCol1W > 0) return col1FlowCapH;
    if (effectiveCol2W > 0) return colUsableHeights.col2;
    return colUsableHeights.col3;
  };

  // Pack all non-pinned, non-callout, non-lifted steps up to activeStepIdx into panels sequentially
  const stepPanel = new Array<number>(steps.length).fill(-1);
  const usedInPanelBeforeStep = new Array<number>(steps.length).fill(0);
  const panelUsedHeights: number[] = [0];
  let curPanel = 0;

  for (let idx = 0; idx < steps.length; idx++) {
    const step = steps[idx];
    if (!step.text || !step.text.trim() || step.pinned || step.isCallout || liftedSimplificationStepSet.has(idx)) {
      continue;
    }
    // Never let future unrevealed steps (or current step waiting for spoken phrase) shift the conveyor early
    if (idx > activeStepIdx || (idx === activeStepIdx && hideActiveStep)) {
      continue;
    }

    const panelW = Math.max(140, widthForPanel(curPanel));
    const stepBaseFontPx = getStepBaseFontPx(step, stepFontSize, textScale);
    const measured = measureStepCardBox(
      ctx,
      step,
      idx,
      panelW,
      stepBaseFontPx,
      textScale,
      showMarginTimers,
      showStepNumbers,
      fontFamily
    );
    const extraH = firstOpenSimpStepSet.has(idx) ? curtainHeaderH : 0;
    const cardTotalH = measured.cardH + extraH;
    const nextUsed = panelUsedHeights[curPanel] + (panelUsedHeights[curPanel] > 0 ? cardGap : 0) + cardTotalH;

    // Decide whether to advance to the next panel
    const canAdvancePanel =
      effectiveCol1W > 0 && effectiveCol2W > 0
        ? overflowMode === 'conveyor' || (overflowMode === 'col3' && curPanel < 2) || (overflowMode === 'scroll' && curPanel < 1)
        : false;

    if (canAdvancePanel && panelUsedHeights[curPanel] > 0 && nextUsed > heightCapForPanel(curPanel)) {
      curPanel++;
      if (panelUsedHeights[curPanel] === undefined) {
        panelUsedHeights[curPanel] = 0;
      }
      // Re-measure cleanly at the new panel's width
      const nextPanelW = Math.max(140, widthForPanel(curPanel));
      const remeasured = measureStepCardBox(
        ctx,
        step,
        idx,
        nextPanelW,
        stepBaseFontPx,
        textScale,
        showMarginTimers,
        showStepNumbers,
        fontFamily
      );
      usedInPanelBeforeStep[idx] = panelUsedHeights[curPanel];
      panelUsedHeights[curPanel] += remeasured.cardH + extraH;
      stepPanel[idx] = curPanel;
    } else {
      usedInPanelBeforeStep[idx] = panelUsedHeights[curPanel];
      panelUsedHeights[curPanel] = nextUsed;
      stepPanel[idx] = curPanel;
    }
  }

  // Determine the highest panel reached up to activeStepIdx
  let activePanelIdx = 0;
  for (let i = 0; i <= activeStepIdx && i < steps.length; i++) {
    if (stepPanel[i] > activePanelIdx) {
      activePanelIdx = stepPanel[i];
    }
  }

  const totalPanels = Math.max(1, curPanel + 1);
  const assignments: StepPlacement[] = new Array(steps.length).fill('hidden');
  let needsCol3 = false;

  // Map panels onto visible columns
  const leftPanelIdx =
    overflowMode === 'conveyor' && effectiveCol1W > 0 && effectiveCol2W > 0 && activePanelIdx >= 2
      ? activePanelIdx - 1
      : 0;
  const rightPanelIdx =
    overflowMode === 'conveyor' && effectiveCol1W > 0 && effectiveCol2W > 0 && activePanelIdx >= 2
      ? activePanelIdx
      : 1;

  for (let idx = 0; idx < steps.length; idx++) {
    if (!steps[idx].text || !steps[idx].text.trim() || (idx === activeStepIdx && hideActiveStep)) {
      assignments[idx] = 'hidden';
      continue;
    }
    if (steps[idx].pinned) {
      assignments[idx] = idx <= activeStepIdx && effectiveCol1W > 0 ? 'pinned' : 'hidden';
      continue;
    }
    if (steps[idx].isCallout) {
      assignments[idx] = activeCalloutIndices.includes(idx) ? 'callout' : 'hidden';
      continue;
    }
    if (liftedSimplificationStepSet.has(idx) || idx > activeStepIdx) {
      assignments[idx] = 'hidden';
      continue;
    }

    const p = stepPanel[idx];
    if (effectiveCol1W > 0 && effectiveCol2W > 0) {
      if (overflowMode === 'conveyor') {
        if (p === leftPanelIdx) assignments[idx] = 'col1';
        else if (p === rightPanelIdx) assignments[idx] = 'col2';
        else assignments[idx] = 'hidden';
      } else if (overflowMode === 'scroll') {
        assignments[idx] = p === 0 ? 'col1' : 'col2';
      } else {
        if (p === 0) assignments[idx] = 'col1';
        else if (p === 1) assignments[idx] = 'col2';
        else {
          assignments[idx] = 'col3';
          needsCol3 = true;
        }
      }
    } else if (effectiveCol1W > 0) {
      assignments[idx] = 'col1';
    } else if (effectiveCol2W > 0) {
      assignments[idx] = 'col2';
    } else {
      assignments[idx] = 'col3';
      needsCol3 = true;
    }
  }

  let calloutAnchor: CalloutAnchorInfo | null = null;
  if (activeCalloutIndices.length > 0) {
    let anchorIdx = -1;
    let anchorIsPinned = false;
    for (let j = calloutRunStart - 1; j >= 0; j--) {
      const p = assignments[j];
      if (p === 'pinned') {
        anchorIdx = j;
        anchorIsPinned = true;
        break;
      }
      if (p === 'col1' || p === 'col2' || p === 'col3') {
        anchorIdx = j;
        break;
      }
    }
    if (anchorIdx !== -1 && anchorIsPinned) {
      calloutAnchor = {
        col: effectiveCol1W > 0 ? 'col1' : 'col2',
        topY: colTopPads.col1,
        anchorStepIdx: anchorIdx
      };
    } else if (anchorIdx !== -1) {
      const aCol = assignments[anchorIdx] as StepColId;
      const baseTop = colTopPads[aCol] + (aCol === 'col1' ? pinnedBlockHeight : 0);
      const stepOffset =
        usedInPanelBeforeStep[anchorIdx] + (usedInPanelBeforeStep[anchorIdx] > 0 ? cardGap : 0);
      calloutAnchor = {
        col: aCol,
        topY: baseTop + stepOffset,
        anchorStepIdx: anchorIdx
      };
    } else {
      calloutAnchor = {
        col: effectiveCol1W > 0 ? 'col1' : 'col2',
        topY: colTopPads.col1 + pinnedBlockHeight,
        anchorStepIdx: -1
      };
    }
  }

  const maxFocusFontByStep = steps.map((s, idx) => {
    const col = assignments[idx];
    const stepBaseFontPx = getStepBaseFontPx(s, stepFontSize, textScale);
    if (col === 'pinned' || col === 'callout' || col === 'hidden') return stepBaseFontPx;
    const w = col === 'col1' ? col1Width : col === 'col2' ? col2Width : col3CandidateWidth;
    const capH = col === 'col1' ? col1FlowCapH : colUsableHeights[col];
    const prefixUsed = usedInPanelBeforeStep[idx] + (usedInPanelBeforeStep[idx] > 0 ? cardGap : 0);
    const remH = Math.max(stepBaseFontPx * 2, capH - prefixUsed);
    return findMaxFittingFontPx(
      ctx,
      s,
      idx,
      Math.max(140, w),
      stepBaseFontPx,
      stepBaseFontPx * focusScale,
      remH,
      textScale,
      showMarginTimers,
      showStepNumbers,
      fontFamily
    );
  });

  return {
    assignments,
    pinnedIndices,
    pinnedBlockHeight,
    simplificationRuns,
    openSimplificationStepSet,
    activeCalloutIndices,
    calloutAnchor,
    needsCol3,
    activePanelIdx,
    totalPanels,
    maxFocusFontByStep,
    colTopPads,
    colUsableHeights
  };
}

function findMaxFittingFontPx(
  ctx: CanvasRenderingContext2D | null,
  step: StepItem,
  idx: number,
  colW: number,
  baseFontPx: number,
  desiredFontPx: number,
  remainingHeight: number,
  textScale: number,
  showMarginTimers: boolean,
  showStepNumbers = false,
  fontFam: string = FONT_FAM
): number {
  if (desiredFontPx <= baseFontPx + 0.25) return baseFontPx;
  const fullM = measureStepCardBox(
    ctx,
    step,
    idx,
    colW,
    desiredFontPx,
    textScale,
    showMarginTimers,
    showStepNumbers,
    fontFam
  );
  if (fullM.cardH <= remainingHeight) {
    return desiredFontPx;
  }

  let lo = baseFontPx;
  let hi = desiredFontPx;
  for (let iter = 0; iter < 7; iter++) {
    const mid = (lo + hi) / 2;
    const m = measureStepCardBox(
      ctx,
      step,
      idx,
      colW,
      mid,
      textScale,
      showMarginTimers,
      showStepNumbers,
      fontFam
    );
    if (m.cardH <= remainingHeight) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return Math.max(baseFontPx, Math.round(lo * 10) / 10);
}
