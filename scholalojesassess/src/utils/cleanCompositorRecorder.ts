/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { StageSyncSnapshot } from '../types';
import { resolveStepNeonBox } from './mathRenderer';
import { renderOpticsLayer } from './opticsRenderer';
import {
  computeEffectiveShowQuestionBox,
  computeStepColumnAssignments,
  getBoardThemePalette,
  InlineChunk,
  resolveFloatBoxVisuals,
  resolveStepBoxVisuals,
  StepColId,
  tokenizeMathLine,
  WrappedRow,
  wrapMathTokens
} from './stepFlowLayout';

export type RecordQualityMode = '4k' | '2k' | '1080p' | 'tab';

export const RECORD_QUALITY_PRESETS: Record<
  Exclude<RecordQualityMode, 'tab'>,
  { label: string; width: number; height: number; bitrate: number }
> = {
  '4k': { label: '4K Clean (3840×2160)', width: 3840, height: 2160, bitrate: 16_000_000 },
  '2k': { label: '2K Clean (2560×1440)', width: 2560, height: 1440, bitrate: 10_000_000 },
  '1080p': { label: '1080p Clean (1920×1080)', width: 1920, height: 1080, bitrate: 6_500_000 }
};

export interface CleanCompositeFrameInput {
  snapshot: StageSyncSnapshot;
  compiledDrawFn:
    | ((
        ctx: CanvasRenderingContext2D,
        w: number,
        h: number,
        stepIndex: number,
        stepProgress: number,
        elapsedTime: number
      ) => void)
    | null;
  now: number;
  logoImage: HTMLImageElement | null;
}

const LOGICAL_W = 1920;
const LOGICAL_H = 1080;

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}



function drawInlineChunks(
  ctx: CanvasRenderingContext2D,
  chunks: InlineChunk[],
  x: number,
  centerY: number,
  fontPx: number,
  fontFam: string,
  textColor: string,
  cancelColors?: { oldCol: string; replCol: string; simpleCol: string }
) {
  let curX = x;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const oldCol = cancelColors?.oldCol ?? '#94a3b8';
  const replCol = cancelColors?.replCol ?? '#34d399';
  const simpleCol = cancelColors?.simpleCol ?? '#fda4af';

  for (const ch of chunks) {
    if (ch.kind === 'sup') {
      ctx.font = `700 ${Math.round(fontPx * 0.72)}px ${fontFam}`;
      ctx.fillStyle = textColor;
      ctx.fillText(ch.text, curX, centerY - fontPx * 0.28);
      curX += ctx.measureText(ch.text).width;
    } else if (ch.kind === 'cancelReplaceBelow') {
      ctx.font = `600 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const baseW = ctx.measureText(ch.text).width;
      const replFontPx = Math.round(fontPx * 0.68);
      ctx.font = `700 ${replFontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const replW = ctx.measureText(ch.replacement || '').width;
      const boxW = Math.max(baseW, replW);
      const midX = curX + 2 + boxW / 2;

      ctx.font = `600 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = oldCol;
      ctx.fillText(ch.text, midX, centerY - fontPx * 0.16);

      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = Math.max(1.8, fontPx * 0.12);
      ctx.beginPath();
      ctx.moveTo(midX - baseW / 2 - 2, centerY - fontPx * 0.04);
      ctx.lineTo(midX + baseW / 2 + 2, centerY - fontPx * 0.30);
      ctx.stroke();

      ctx.font = `700 ${replFontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillStyle = replCol;
      ctx.fillText(ch.replacement || '', midX, centerY + fontPx * 0.56);

      ctx.textAlign = 'left';
      curX += boxW + 5;
    } else if (ch.kind === 'cancelReplace') {
      ctx.font = `600 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const baseW = ctx.measureText(ch.text).width;
      const replFontPx = Math.round(fontPx * 0.68);
      ctx.font = `700 ${replFontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const replW = ctx.measureText(ch.replacement || '').width;
      const boxW = Math.max(baseW, replW);
      const midX = curX + 2 + boxW / 2;

      ctx.textAlign = 'center';
      ctx.fillStyle = replCol;
      ctx.fillText(ch.replacement || '', midX, centerY - fontPx * 0.56);

      ctx.font = `600 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillStyle = oldCol;
      ctx.fillText(ch.text, midX, centerY + fontPx * 0.14);

      // Diagonal/horizontal rose strike-through
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = Math.max(1.8, fontPx * 0.12);
      ctx.beginPath();
      ctx.moveTo(midX - baseW / 2 - 2, centerY + fontPx * 0.24);
      ctx.lineTo(midX + baseW / 2 + 2, centerY - fontPx * 0.02);
      ctx.stroke();

      ctx.textAlign = 'left';
      curX += boxW + 5;
    } else if (ch.kind === 'cancel') {
      ctx.font = `600 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const tw = ctx.measureText(ch.text).width;
      ctx.fillStyle = simpleCol;
      ctx.fillText(ch.text, curX + 2, centerY);

      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = Math.max(1.8, fontPx * 0.12);
      ctx.beginPath();
      ctx.moveTo(curX + 1, centerY + fontPx * 0.12);
      ctx.lineTo(curX + tw + 3, centerY - fontPx * 0.12);
      ctx.stroke();

      curX += tw + 4;
    } else {
      ctx.font = `500 ${fontPx}px ${fontFam}`;
      ctx.fillStyle = textColor;
      ctx.fillText(ch.text, curX, centerY);
      curX += ctx.measureText(ch.text).width;
    }
  }
}



function wrapPlainWords(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(cand).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = cand;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawWrappedMathRows(
  ctx: CanvasRenderingContext2D,
  rows: WrappedRow[],
  startX: number,
  startY: number,
  fontPx: number,
  fontFam: string,
  textColor: string,
  highlightColor?: string,
  cancelColors?: { oldCol: string; replCol: string; simpleCol: string }
) {
  let curY = startY;
  const fracFont = fontPx * 0.88;

  for (const row of rows) {
    const centerY = curY + row.height / 2;
    let curX = startX;

    for (const tok of row.tokens) {
      if (tok.highlighted) {
        ctx.save();
        ctx.fillStyle = highlightColor || 'rgba(250, 204, 21, 0.35)';
        drawRoundedRectPath(ctx, curX - 2, curY + 1, tok.width + 4, row.height - 2, 4);
        ctx.fill();
        ctx.restore();
      }

      if (tok.kind === 'fraction' && tok.numChunks && tok.denChunks) {
        const barW = tok.width - 8;
        const barX = curX + 4;
        const numX = barX + (barW - (tok.numWidth || 0)) / 2;
        const denX = barX + (barW - (tok.denWidth || 0)) / 2;
        const numY = centerY - fracFont * 0.58;
        const denY = centerY + fracFont * 0.62;

        drawInlineChunks(ctx, tok.numChunks, numX, numY, fracFont, fontFam, textColor, cancelColors);
        drawInlineChunks(ctx, tok.denChunks, denX, denY, fracFont, fontFam, textColor, cancelColors);

        ctx.save();
        ctx.strokeStyle = textColor;
        ctx.lineWidth = Math.max(1.4, fontPx * 0.08);
        ctx.beginPath();
        ctx.moveTo(barX, centerY);
        ctx.lineTo(barX + barW, centerY);
        ctx.stroke();
        ctx.restore();
      } else if (tok.chunks) {
        drawInlineChunks(ctx, tok.chunks, curX, centerY, fontPx, fontFam, textColor, cancelColors);
      }

      curX += tok.width;
    }

    curY += row.height + 4;
  }
}

let sharedWbDiagCanvas: HTMLCanvasElement | null = null;

export function renderCleanCompositeFrame(
  canvas: HTMLCanvasElement,
  outWidth: number,
  outHeight: number,
  input: CleanCompositeFrameInput
) {
  if (canvas.width !== outWidth || canvas.height !== outHeight) {
    canvas.width = outWidth;
    canvas.height = outHeight;
  }

  const ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
  if (!ctx) return;

  const { snapshot, compiledDrawFn, now, logoImage } = input;
  const scale = outWidth / LOGICAL_W;

  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  // Full-Bleed Frame with active Board Theme & subtle radial sheen/glow
  const themePalette = getBoardThemePalette(snapshot.boardTheme);
  const cancelColors = {
    oldCol: themePalette.cancelOldColor,
    replCol: themePalette.cancelReplColor,
    simpleCol: themePalette.cancelSimpleColor
  };
  const frameThick = 14;
  const wsX = frameThick;
  const wsY = frameThick;
  const wsW = LOGICAL_W - frameThick * 2;
  const wsH = LOGICAL_H - frameThick * 2;

  // Outer Classroom Wooden / Aluminum Board Frame with subtle 3D bevel + corner miters
  const frameGrad = ctx.createLinearGradient(0, 0, LOGICAL_W, LOGICAL_H);
  if (themePalette.isLight) {
    frameGrad.addColorStop(0, '#f1f5f9');
    frameGrad.addColorStop(0.4, '#cbd5e1');
    frameGrad.addColorStop(0.75, '#e2e8f0');
    frameGrad.addColorStop(1, '#94a3b8');
  } else if (themePalette.id === 'navy') {
    frameGrad.addColorStop(0, '#745139');
    frameGrad.addColorStop(0.45, '#4b3322');
    frameGrad.addColorStop(0.78, '#63442e');
    frameGrad.addColorStop(1, '#372417');
  } else {
    frameGrad.addColorStop(0, '#9c6635');
    frameGrad.addColorStop(0.42, '#6f421c');
    frameGrad.addColorStop(0.75, '#8b5629');
    frameGrad.addColorStop(1, '#522f11');
  }
  ctx.fillStyle = frameGrad;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Subtle top/left highlight & bottom/right shadow bevel on outer frame
  ctx.strokeStyle = themePalette.frameLight;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(1, LOGICAL_H - 1);
  ctx.lineTo(1, 1);
  ctx.lineTo(LOGICAL_W - 1, 1);
  ctx.stroke();

  ctx.strokeStyle = themePalette.frameDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(LOGICAL_W - 1, 1);
  ctx.lineTo(LOGICAL_W - 1, LOGICAL_H - 1);
  ctx.lineTo(1, LOGICAL_H - 1);
  ctx.stroke();

  // Corner miter lines
  ctx.strokeStyle = themePalette.frameDark;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(wsX, wsY);
  ctx.moveTo(LOGICAL_W, 0);
  ctx.lineTo(wsX + wsW, wsY);
  ctx.moveTo(0, LOGICAL_H);
  ctx.lineTo(wsX, wsY + wsH);
  ctx.moveTo(LOGICAL_W, LOGICAL_H);
  ctx.lineTo(wsX + wsW, wsY + wsH);
  ctx.stroke();

  // Inner Board Surface
  ctx.fillStyle = themePalette.wsBg;
  ctx.fillRect(wsX, wsY, wsW, wsH);
  if (themePalette.id !== 'slate' && !themePalette.isLight) {
    const g1 = ctx.createRadialGradient(
      wsX + wsW * 0.25,
      wsY + wsH * 0.2,
      0,
      wsX + wsW * 0.25,
      wsY + wsH * 0.2,
      wsW * 0.5
    );
    g1.addColorStop(0, themePalette.id === 'green' ? 'rgba(255, 255, 255, 0.045)' : 'rgba(56, 189, 248, 0.045)');
    g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(wsX, wsY, wsW, wsH);

    const g2 = ctx.createRadialGradient(
      wsX + wsW * 0.8,
      wsY + wsH * 0.75,
      0,
      wsX + wsW * 0.8,
      wsY + wsH * 0.75,
      wsW * 0.55
    );
    g2.addColorStop(0, 'rgba(255, 255, 255, 0.03)');
    g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(wsX, wsY, wsW, wsH);
  } else if (themePalette.isLight) {
    const g2 = ctx.createRadialGradient(
      wsX + wsW * 0.8,
      wsY + wsH * 0.75,
      0,
      wsX + wsW * 0.8,
      wsY + wsH * 0.75,
      wsW * 0.55
    );
    g2.addColorStop(0, 'rgba(226, 232, 240, 0.35)');
    g2.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(wsX, wsY, wsW, wsH);
  }
  ctx.strokeStyle = themePalette.frameInnerLip;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(wsX - 1, wsY - 1, wsW + 2, wsH + 2);

  ctx.save();
  ctx.translate(wsX, wsY);
  ctx.beginPath();
  ctx.rect(0, 0, wsW, wsH);
  ctx.clip();

  // Optional Coordinate Grid
  if (snapshot.showGrid) {
    ctx.save();
    ctx.strokeStyle = themePalette.gridColor;
    ctx.lineWidth = 1;
    const step = 40;
    for (let x = 0; x <= wsW; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, wsH);
      ctx.stroke();
    }
    for (let y = 0; y <= wsH; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(wsW, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  const srcW = Math.max(1050, snapshot.srcWsWidth || 1200);
  const srcH = Math.max(580, snapshot.srcWsHeight || 680);
  const textScale = Math.max(1.22, Math.min(1.75, Math.min(wsW / srcW, wsH / srcH)));

  const maxTextW = Math.max(0, wsW - 28);
  const autoFlow = snapshot.autoFlowColumns ?? false;
  const overflowMode = snapshot.overflowMode ?? 'conveyor';
  const showStepNumbers = snapshot.showStepNumbers ?? false;
  const isKalamPreset = snapshot.presetFontStyle !== 'sans';
  const fontFam = isKalamPreset
    ? "'Kalam', cursive"
    : "'Plus Jakarta Sans', system-ui, sans-serif";
  const autoHideQuestion = snapshot.autoHideQuestion ?? false;
  const effectiveShowQuestionBox = computeEffectiveShowQuestionBox(
    snapshot.steps,
    snapshot.activeStepIdx,
    snapshot.showQuestionBox,
    autoHideQuestion
  );

  const col1W = Math.min(Math.round((snapshot.col1Ratio || 0) * wsW), maxTextW);
  const col2W = Math.min(Math.round((snapshot.col2Ratio || 0) * wsW), Math.max(0, maxTextW - col1W));

  const qr = snapshot.qCardRect || { x: 0.015, y: 0.015, w: 0.96, h: 0.085 };
  const rawCol3Candidate = Math.round((snapshot.col3Ratio || 0.17) * wsW);
  const remAfter12 = Math.max(0, wsW - col1W - col2W - 28);
  let flowLayout = computeStepColumnAssignments({
    steps: snapshot.steps,
    autoFlowColumns: autoFlow,
    overflowMode,
    activeStepIdx: snapshot.activeStepIdx,
    activeStepTextRevealed: snapshot.activeStepTextRevealed ?? true,
    wsWidth: wsW,
    wsHeight: wsH,
    col1Width: col1W,
    col2Width: col2W,
    col3CandidateWidth: Math.max(160, Math.min(rawCol3Candidate, remAfter12)),
    stepFontSize: snapshot.stepFontSize ?? 14,
    textFocusZoom: snapshot.textFocusZoom ?? 100,
    showMarginTimers: snapshot.showMarginTimers,
    showStepNumbers,
    fontFamily: fontFam,
    showQuestionBox: effectiveShowQuestionBox,
    qCardRect: qr,
    headerOffsetPx: 0,
    textScale,
    ctxOverride: ctx
  });

  // Column 3 stays hidden unless Overflow Mode is '3rd Col', Col 1 & Col 2 are exhausted, AND playback reaches an overflow step
  const hasRevealedCol3Step = flowLayout.assignments.some(
    (col, idx) => col === 'col3' && idx <= snapshot.activeStepIdx
  );
  let col3W = 0;
  if (overflowMode === 'col3' && flowLayout.needsCol3 && hasRevealedCol3Step) {
    col3W = Math.min(Math.max(180, rawCol3Candidate), remAfter12);
    if (col3W < 120) {
      col3W = 0;
    } else {
      flowLayout = computeStepColumnAssignments({
        steps: snapshot.steps,
        autoFlowColumns: autoFlow,
        overflowMode,
        activeStepIdx: snapshot.activeStepIdx,
        activeStepTextRevealed: snapshot.activeStepTextRevealed ?? true,
        wsWidth: wsW,
        wsHeight: wsH,
        col1Width: col1W,
        col2Width: col2W,
        col3CandidateWidth: col3W,
        stepFontSize: snapshot.stepFontSize ?? 14,
        textFocusZoom: snapshot.textFocusZoom ?? 100,
        showMarginTimers: snapshot.showMarginTimers,
        showStepNumbers,
        fontFamily: fontFam,
        showQuestionBox: effectiveShowQuestionBox,
        qCardRect: qr,
        headerOffsetPx: 0,
        textScale,
        ctxOverride: ctx
      });
      if (!flowLayout.needsCol3) {
        col3W = 0;
      }
    }
  }

  const resolvedCols = flowLayout.assignments;

  const hasDiv12 = col1W > 0 && col2W > 0;
  const hasDiv23 = (col1W > 0 || col2W > 0) && col3W > 0;
  const hasRightColDiv = col1W > 0 || col2W > 0 || col3W > 0;
  const diagX =
    col1W + (hasDiv12 ? 6 : 0) + col2W + (hasDiv23 ? 6 : 0) + col3W + (hasRightColDiv ? 8 : 0);
  const diagW = Math.max(0, wsW - diagX - 8);

  // Helper to draw a Steps Column (Column 1, Column 2, or Column 3) cleanly at 4K vector crispness
  const renderStepsColumn = (colId: StepColId, colX: number, colW: number, padTop: number) => {
    if (colW <= 12) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(colX, 0, colW, wsH);
    ctx.clip();

    ctx.fillStyle = themePalette.colBg;
    ctx.fillRect(colX, 0, colW, wsH);

    const padX = 12 * textScale;
    const cardInnerPadX = 10 * textScale;
    const cardInnerPadY = 7 * textScale;
    const cardGap = Math.round(9 * textScale);

    // Draw Pinned Reference Strip anchored at the top of Column 1
    let effectivePadTop = padTop;
    if (colId === 'col1' && flowLayout.pinnedIndices.length > 0) {
      const pinBoxX = colX + padX;
      const pinBoxW = colW - padX * 2;
      const pinFontPx = Math.max(11 * textScale, ((snapshot.stepFontSize ?? 14) * textScale) * 0.92);
      const pinNumPx = Math.round(10 * textScale);
      const pinInnerPadX = Math.round(9 * textScale);
      const pinInnerPadY = Math.round(6 * textScale);
      const pinRowGap = Math.round(4 * textScale);

      interface PreparedPinRow {
        globalIdx: number;
        numW: number;
        rows: WrappedRow[];
        h: number;
        fontPx: number;
        highlightColor?: string;
      }
      const pinRows: PreparedPinRow[] = [];
      let pinBodyH = 0;

      for (let pIdx = 0; pIdx < flowLayout.pinnedIndices.length; pIdx++) {
        const gIdx = flowLayout.pinnedIndices[pIdx];
        const ps = snapshot.steps[gIdx];
        if (!ps) continue;
        const rowPinFontPx =
          typeof ps.customFontSize === 'number' && Number.isFinite(ps.customFontSize) && ps.customFontSize >= 10
            ? Math.min(48, Math.max(10, ps.customFontSize)) * textScale
            : pinFontPx;
        let numW = 0;
        if (showStepNumbers) {
          ctx.font = `700 ${pinNumPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          numW = Math.max(pinNumPx * 1.7, ctx.measureText(`${gIdx + 1}.`).width + 6);
        }
        const availW = Math.max(50, pinBoxW - pinInnerPadX * 2 - (numW > 0 ? numW + 4 : 0));
        const tokens = tokenizeMathLine(ctx, ps.text, rowPinFontPx, fontFam);
        const wrapped = wrapMathTokens(tokens, availW, rowPinFontPx);
        const textH = wrapped.reduce((sum, r, rIdx) => sum + r.height + (rIdx > 0 ? 3 : 0), 0);
        const rowH = Math.max(rowPinFontPx * 1.35, textH);
        pinRows.push({
          globalIdx: gIdx,
          numW,
          rows: wrapped,
          h: rowH,
          fontPx: rowPinFontPx,
          highlightColor: ps.highlightColor
        });
        pinBodyH += rowH + (pIdx > 0 ? pinRowGap : 0);
      }

      const pinBoxH = pinInnerPadY * 2 + pinBodyH;
      const pinnedBoxVis = resolveStepBoxVisuals(
        'amber',
        false,
        themePalette.isLight,
        snapshot.boardAppearance
      );
      drawRoundedRectPath(ctx, pinBoxX, effectivePadTop, pinBoxW, pinBoxH, 9);
      if (pinnedBoxVis.fillCol !== 'transparent') {
        ctx.fillStyle = pinnedBoxVis.fillCol;
        ctx.fill();
      }
      ctx.strokeStyle = pinnedBoxVis.strokeCol;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      let py = effectivePadTop + pinInnerPadY;
      for (const pr of pinRows) {
        if (showStepNumbers && pr.numW > 0) {
          const centerY = py + (pr.rows[0]?.height || pr.fontPx * 1.35) / 2;
          ctx.font = `700 ${pinNumPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.fillStyle = themePalette.pinnedNumColor;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${pr.globalIdx + 1}.`, pinBoxX + pinInnerPadX, centerY);
        }

        drawWrappedMathRows(
          ctx,
          pr.rows,
          pinBoxX + pinInnerPadX + (pr.numW > 0 ? pr.numW + 4 : 0),
          py,
          pr.fontPx,
          fontFam,
          themePalette.pinnedTextColor,
          pr.highlightColor,
          cancelColors
        );
        py += pr.h + pinRowGap;
      }

      effectivePadTop += pinBoxH + Math.round(8 * textScale);
    }

    const colSteps = snapshot.steps
      .map((s, globalIdx) => ({ ...s, globalIdx }))
      .filter(s => resolvedCols[s.globalIdx] === colId && s.globalIdx <= snapshot.activeStepIdx);

    const focusScale = snapshot.textFocusZoom / 100;
    const isFocusMode = snapshot.textFocusZoom > 102;
    const stepNumPx = Math.round(11 * textScale);
    const timerPx = Math.round(10 * textScale);
    const curtainHeaderH = Math.round(22 * textScale);
    const curtainPadX = Math.round(5 * textScale);
    const curtainPadY = Math.round(6 * textScale);

    interface PreparedCard {
      idx: number;
      isCurrent: boolean;
      isSimp: boolean;
      isSimpStart: boolean;
      isSimpEnd: boolean;
      opacity: number;
      boxKind: ReturnType<typeof resolveStepNeonBox>;
      holdSecs: number;
      fontPx: number;
      rows: WrappedRow[];
      cardH: number;
      prefixW: number;
      numBadgeW: number;
      timerBadgeW: number;
      highlightColor?: string;
    }

    const cards: PreparedCard[] = [];
    let totalHeight = 0;

    for (let sIdx = 0; sIdx < colSteps.length; sIdx++) {
      const s = colSteps[sIdx];
      const idx = s.globalIdx;
      const isSimp = flowLayout.openSimplificationStepSet.has(idx);
      const prevIsSimp = sIdx > 0 && flowLayout.openSimplificationStepSet.has(colSteps[sIdx - 1].globalIdx);
      const nextIsSimp =
        sIdx + 1 < colSteps.length && flowLayout.openSimplificationStepSet.has(colSteps[sIdx + 1].globalIdx);
      const isSimpStart = isSimp && !prevIsSimp;
      const isSimpEnd = isSimp && !nextIsSimp;

      const isCurrent = idx === snapshot.activeStepIdx;
      const stepRawFont =
        typeof s.customFontSize === 'number' && Number.isFinite(s.customFontSize) && s.customFontSize >= 10
          ? Math.min(48, Math.max(10, s.customFontSize))
          : snapshot.stepFontSize ?? 14;
      const basePx = stepRawFont * textScale;
      const cappedCurrentPx = flowLayout.maxFocusFontByStep[idx] ?? basePx * focusScale;
      const activePx = isCurrent ? cappedCurrentPx : basePx;
      const opacity = isCurrent
        ? 1
        : isFocusMode
          ? Math.max(0.38, 1 - (focusScale - 1) * 0.72)
          : 0.94;

      const boxKind = resolveStepNeonBox(s.text, s.boxStyle, snapshot.showNeonBoxes);

      let numBadgeW = 0;
      if (showStepNumbers) {
        ctx.font = `700 ${stepNumPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        numBadgeW = Math.max(stepNumPx * 1.8, ctx.measureText(`${idx + 1}.`).width + 8);
      }

      let timerBadgeW = 0;
      if (snapshot.showMarginTimers) {
        ctx.font = `600 ${timerPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        timerBadgeW = ctx.measureText(`+${s.holdSecs}s`).width + 14;
      }

      const prefixW = numBadgeW + timerBadgeW + (numBadgeW > 0 ? 6 : 0) + (timerBadgeW > 0 ? 10 : 0);
      const innerCurtainInset = isSimp ? curtainPadX * 2 : 0;
      const availTextW = Math.max(60, colW - padX * 2 - innerCurtainInset - cardInnerPadX * 2 - prefixW);
      const tokens = tokenizeMathLine(ctx, s.text, activePx, fontFam);
      const rows = wrapMathTokens(tokens, availTextW, activePx);
      const textBlockH = rows.reduce((sum, r, rIdx) => sum + r.height + (rIdx > 0 ? 4 : 0), 0);
      const cardH = Math.max(activePx * 1.5, textBlockH) + cardInnerPadY * 2 + 2;

      cards.push({
        idx,
        isCurrent,
        isSimp,
        isSimpStart,
        isSimpEnd,
        opacity,
        boxKind,
        holdSecs: s.holdSecs,
        fontPx: activePx,
        rows,
        cardH,
        prefixW,
        numBadgeW,
        timerBadgeW,
        highlightColor: s.highlightColor
      });
      if (isSimpStart) {
        totalHeight += curtainHeaderH + curtainPadY;
      }
      totalHeight += cardH + cardGap;
      if (isSimpEnd) {
        totalHeight += curtainPadY;
      }
    }

    const bottomGuard = Math.round(16 * textScale);
    const availColH = wsH - effectivePadTop - bottomGuard;
    let scrollOffset = 0;
    if (totalHeight > availColH) {
      let curBottom = 0;
      for (const c of cards) {
        if (c.isSimpStart) curBottom += curtainHeaderH + curtainPadY;
        curBottom += c.cardH + cardGap;
        if (c.isSimpEnd) curBottom += curtainPadY;
        if (c.isCurrent) break;
      }
      if (curBottom > availColH) {
        scrollOffset = curBottom - availColH + 8;
      }
    }

    // Clip normal step cards cleanly below pinned strip
    ctx.save();
    ctx.beginPath();
    ctx.rect(colX, effectivePadTop - 2, colW, Math.max(0, wsH - effectivePadTop + 2));
    ctx.clip();

    // First pass: draw open Simplification Curtain dropdown banners enclosing contiguous simplification runs
    let layoutY = effectivePadTop - scrollOffset;
    let cIdx = 0;
    while (cIdx < cards.length) {
      const card = cards[cIdx];
      if (card.isSimpStart) {
        const bannerTop = layoutY;
        let runEnd = cIdx;
        let innerH = curtainHeaderH + curtainPadY;
        while (runEnd < cards.length) {
          innerH += cards[runEnd].cardH;
          if (cards[runEnd].isSimpEnd) {
            break;
          }
          innerH += cardGap;
          runEnd++;
        }
        const bannerH = innerH + curtainPadY;
        const bannerX = colX + padX;
        const bannerW = colW - padX * 2;

        drawRoundedRectPath(ctx, bannerX, bannerTop, bannerW, bannerH, 9);
        ctx.fillStyle = themePalette.simpBg;
        ctx.fill();
        ctx.strokeStyle = themePalette.simpBorder;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        const hdrFontPx = Math.round(10 * textScale);
        const subFontPx = Math.round(8.5 * textScale);
        ctx.font = `700 ${hdrFontPx}px ${fontFam}`;
        ctx.fillStyle = themePalette.simpTextColor;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('▾ SIMPLIFICATION', bannerX + curtainPadX + 4, bannerTop + curtainHeaderH * 0.52);

        ctx.font = `500 ${subFontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillStyle = themePalette.isLight ? 'rgba(91, 33, 182, 0.72)' : 'rgba(196, 181, 253, 0.72)';
        ctx.textAlign = 'right';
        ctx.fillText(
          'curtain lifts after result',
          bannerX + bannerW - curtainPadX - 4,
          bannerTop + curtainHeaderH * 0.52
        );
        ctx.textAlign = 'left';

        ctx.strokeStyle = themePalette.simpRuleColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bannerX + curtainPadX, bannerTop + curtainHeaderH);
        ctx.lineTo(bannerX + bannerW - curtainPadX, bannerTop + curtainHeaderH);
        ctx.stroke();

        layoutY += bannerH + cardGap;
        cIdx = runEnd + 1;
      } else {
        layoutY += card.cardH + cardGap;
        cIdx++;
      }
    }

    let curY = effectivePadTop - scrollOffset;
    for (const card of cards) {
      if (card.isSimpStart) {
        curY += curtainHeaderH + curtainPadY;
      }

      const insetX = card.isSimp ? curtainPadX : 0;
      const cardX = colX + padX + insetX;
      const cardW = colW - padX * 2 - insetX * 2;

      ctx.save();

      // Smooth top-left emergence animation for active step rectangle (never overlaps earlier steps above it)
      let emergeScale = 1;
      let emergeAlpha = 1;
      if (card.isCurrent && snapshot.isPlaying) {
        const elapsedStepSec = snapshot.stepProgress * Math.max(1, card.holdSecs);
        const rawT = Math.min(1, Math.max(0.04, elapsedStepSec / 0.58));
        const easeT = 1 - Math.pow(1 - rawT, 3);
        emergeScale = 0.24 + 0.76 * easeT;
        emergeAlpha = Math.min(1, rawT * 1.5);
      }

      ctx.globalAlpha = card.opacity * emergeAlpha;
      if (emergeScale < 0.999) {
        ctx.translate(cardX, curY);
        ctx.scale(emergeScale, emergeScale);
        ctx.translate(-cardX, -curY);
      }

      // Box Fill & Border (transparent outline-only by default, optional tint/fill via boardAppearance)
      const stepBoxVis = resolveStepBoxVisuals(
        card.boxKind,
        card.isCurrent,
        themePalette.isLight,
        snapshot.boardAppearance
      );

      if (stepBoxVis.hasBorder || stepBoxVis.fillCol !== 'transparent') {
        drawRoundedRectPath(ctx, cardX, curY, cardW, card.cardH, 9);
        if (stepBoxVis.glowCol) {
          ctx.strokeStyle = stepBoxVis.glowCol;
          ctx.lineWidth = 4.5;
          ctx.stroke();
        }
        if (stepBoxVis.fillCol !== 'transparent') {
          ctx.fillStyle = stepBoxVis.fillCol;
          ctx.fill();
        }
        if (stepBoxVis.hasBorder) {
          ctx.strokeStyle = stepBoxVis.strokeCol;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Step Number (hidden unless showStepNumbers is enabled)
      const contentTop = curY + cardInnerPadY;
      const firstRowCenterY =
        contentTop + (card.rows[0]?.height || card.fontPx * 1.42) / 2;
      if (showStepNumbers && card.numBadgeW > 0) {
        ctx.font = `700 ${stepNumPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillStyle = themePalette.stepNumColor;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${card.idx + 1}.`, cardX + cardInnerPadX, firstRowCenterY);
      }

      // Optional Margin Timer (+Xs)
      if (snapshot.showMarginTimers && card.timerBadgeW > 0) {
        const bx = cardX + cardInnerPadX + (card.numBadgeW > 0 ? card.numBadgeW + 4 : 0);
        const bh = timerPx * 1.55;
        const by = firstRowCenterY - bh / 2;
        drawRoundedRectPath(ctx, bx, by, card.timerBadgeW, bh, 4);
        ctx.fillStyle = themePalette.timerBg;
        ctx.fill();
        ctx.strokeStyle = themePalette.timerBorder;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.font = `600 ${timerPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillStyle = themePalette.timerText;
        ctx.textAlign = 'center';
        ctx.fillText(`+${card.holdSecs}s`, bx + card.timerBadgeW / 2, firstRowCenterY);
        ctx.textAlign = 'left';
      }

      // Math Text
      const textX = cardX + cardInnerPadX + card.prefixW;
      const textCol = card.isCurrent ? themePalette.textPrimary : themePalette.textSecondary;
      drawWrappedMathRows(
        ctx,
        card.rows,
        textX,
        contentTop,
        card.fontPx,
        fontFam,
        textCol,
        card.highlightColor,
        cancelColors
      );

      ctx.restore();
      curY += card.cardH + cardGap;
      if (card.isSimpEnd) {
        curY += curtainPadY;
      }
    }

    ctx.restore();
    ctx.restore();
  };

  if (col1W > 0) {
    renderStepsColumn('col1', 0, col1W, flowLayout.colTopPads.col1);
  }
  if (hasDiv12) {
    ctx.fillStyle = themePalette.dividerBg;
    ctx.fillRect(col1W, 0, 6, wsH);
    ctx.strokeStyle = themePalette.dividerBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(col1W, 0, 6, wsH);
  }
  if (col2W > 0) {
    const col2X = col1W + (hasDiv12 ? 6 : 0);
    renderStepsColumn('col2', col2X, col2W, flowLayout.colTopPads.col2);
  }
  if (hasDiv23) {
    const div23X = col1W + (hasDiv12 ? 6 : 0) + col2W;
    ctx.fillStyle = themePalette.dividerBg;
    ctx.fillRect(div23X, 0, 6, wsH);
    ctx.strokeStyle = themePalette.dividerBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(div23X, 0, 6, wsH);
  }
  if (col3W > 0) {
    const col3X = col1W + (hasDiv12 ? 6 : 0) + col2W + (hasDiv23 ? 6 : 0);
    renderStepsColumn('col3', col3X, col3W, flowLayout.colTopPads.col3);
  }
  if (hasRightColDiv) {
    const divX = col1W + (hasDiv12 ? 6 : 0) + col2W + (hasDiv23 ? 6 : 0) + col3W;
    ctx.fillStyle = themePalette.dividerBg;
    ctx.fillRect(divX, 0, 8, wsH);
    ctx.strokeStyle = themePalette.dividerBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(divX, 0, 8, wsH);
    ctx.fillStyle = themePalette.dividerHandle;
    drawRoundedRectPath(ctx, divX + 2.5, wsH / 2 - 28, 3, 56, 2);
    ctx.fill();
  }

  // Terminal Right Divider (drawn before Top-Layer Diagram so Diagram floats freely on top)
  ctx.fillStyle = themePalette.dividerBg;
  ctx.fillRect(wsW - 8, 0, 8, wsH);
  ctx.strokeStyle = themePalette.dividerBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(wsW - 8, 0, 8, wsH);
  ctx.fillStyle = themePalette.dividerHandle;
  drawRoundedRectPath(ctx, wsW - 5.5, wsH / 2 - 28, 3, 56, 2);
  ctx.fill();

  // Floating Neon Question Card (auto-hides after opening steps when enabled; supports phrase highlight)
  if (effectiveShowQuestionBox) {
    const qx = qr.x * wsW;
    const qy = qr.y * wsH;
    const qw = qr.w * wsW;
    const qh = qr.h * wsH;
    const qFont = Math.round((snapshot.qCardFontSize || 14) * textScale);

    ctx.save();
    drawRoundedRectPath(ctx, qx, qy, qw, qh, 9);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.2)';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = themePalette.qCardBg;
    ctx.fill();
    ctx.strokeStyle = themePalette.qCardBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.rect(qx + 6, qy + 4, Math.max(0, qw - 12), Math.max(0, qh - 8));
    ctx.clip();

    ctx.font = `600 ${qFont}px ${fontFam}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const qTextX = qx + 14;
    const qAvailW = Math.max(80, qw - 28);
    const qLineH = qFont * 1.32;
    const hlPhrase = (snapshot.steps[snapshot.activeStepIdx]?.questionHighlight || '').trim();

    if (!hlPhrase) {
      ctx.fillStyle = themePalette.qTextColor;
      const qLines = wrapPlainWords(ctx, snapshot.title, qAvailW);
      qLines.forEach((line, lIdx) => {
        ctx.fillText(line, qTextX, qy + 9 + lIdx * qLineH);
      });
    } else {
      // Mask characters matching hlPhrase (case-insensitive) and wrap word-by-word preserving highlight pills
      const hlMask = new Array<boolean>(snapshot.title.length).fill(false);
      const lowerTitle = snapshot.title.toLowerCase();
      const lowerPhrase = hlPhrase.toLowerCase();
      let searchFrom = 0;
      while (searchFrom < lowerTitle.length) {
        const hit = lowerTitle.indexOf(lowerPhrase, searchFrom);
        if (hit === -1) break;
        for (let k = hit; k < hit + lowerPhrase.length; k++) hlMask[k] = true;
        searchFrom = hit + lowerPhrase.length;
      }

      interface QWord {
        text: string;
        hl: boolean;
        w: number;
      }
      const qWords: QWord[] = [];
      const wordRegex = /\S+/g;
      let m: RegExpExecArray | null;
      const spaceW = ctx.measureText(' ').width;
      while ((m = wordRegex.exec(snapshot.title)) !== null) {
        const wordStr = m[0];
        let anyHl = false;
        for (let k = m.index; k < m.index + wordStr.length; k++) {
          if (hlMask[k]) {
            anyHl = true;
            break;
          }
        }
        qWords.push({ text: wordStr, hl: anyHl, w: ctx.measureText(wordStr).width });
      }

      let curX = qTextX;
      let curY = qy + 9;
      for (let wi = 0; wi < qWords.length; wi++) {
        const wObj = qWords[wi];
        if (curX > qTextX && curX + wObj.w > qTextX + qAvailW) {
          curX = qTextX;
          curY += qLineH;
        }
        if (wObj.hl) {
          drawRoundedRectPath(ctx, curX - 3, curY - 1, wObj.w + 6, qFont * 1.24, 4);
          ctx.fillStyle = themePalette.isLight ? 'rgba(254, 205, 211, 0.85)' : 'rgba(244, 63, 94, 0.28)';
          ctx.fill();
          ctx.strokeStyle = themePalette.isLight ? 'rgba(225, 29, 72, 0.72)' : 'rgba(251, 113, 133, 0.72)';
          ctx.lineWidth = 1.1;
          ctx.stroke();
          ctx.fillStyle = themePalette.isLight ? '#881337' : '#fecdd3';
        } else {
          ctx.fillStyle = themePalette.qTextColor;
        }
        ctx.fillText(wObj.text, curX, curY);
        curX += wObj.w + spaceW;
      }
    }

    ctx.restore();
  }

  // Top-Layer Workspace-Wide Diagram Canvas (True 4K Vector Execution; moves freely over Col 1/2/3 & Question Card)
  if (compiledDrawFn) {
    const drawDiagW = diagW < wsW * 0.18 ? Math.round(wsW * 0.2) : diagW;
    const invokeScript = (targetCtx: CanvasRenderingContext2D) => {
      targetCtx.save();
      targetCtx.beginPath();
      targetCtx.rect(0, 0, wsW, wsH);
      targetCtx.clip();
      targetCtx.translate(
        diagX + diagW / 2 + (snapshot.figPanRatio?.x || 0) * wsW,
        wsH / 2 + (snapshot.figPanRatio?.y || 0) * wsH
      );
      targetCtx.scale(snapshot.figZoom || 1, snapshot.figZoom || 1);
      try {
        (window as unknown as Record<string, unknown>).fontStyle = isKalamPreset ? 'handwritten' : 'standard';
        compiledDrawFn(
          targetCtx,
          drawDiagW,
          wsH,
          snapshot.activeStepIdx,
          snapshot.stepProgress,
          snapshot.currentTime
        );
      } catch {
        // ignore runtime error in user script
      }
      targetCtx.restore();
    };

    if (themePalette.isLight && typeof document !== 'undefined') {
      if (!sharedWbDiagCanvas) sharedWbDiagCanvas = document.createElement('canvas');
      if (sharedWbDiagCanvas.width !== outWidth || sharedWbDiagCanvas.height !== outHeight) {
        sharedWbDiagCanvas.width = outWidth;
        sharedWbDiagCanvas.height = outHeight;
      }
      const dCtx = sharedWbDiagCanvas.getContext('2d');
      if (dCtx) {
        dCtx.save();
        dCtx.setTransform(1, 0, 0, 1, 0, 0);
        dCtx.clearRect(0, 0, outWidth, outHeight);
        dCtx.setTransform(scale, 0, 0, scale, 0, 0);
        invokeScript(dCtx);
        dCtx.restore();

        ctx.save();
        ctx.filter = 'invert(1) hue-rotate(180deg) contrast(1.08)';
        ctx.drawImage(sharedWbDiagCanvas, 0, 0, wsW, wsH);
        ctx.restore();
      } else {
        invokeScript(ctx);
      }
    } else {
      invokeScript(ctx);
    }
  }

  // Subtle Schola Lojes Watermark
  if (logoImage && logoImage.complete && logoImage.naturalWidth > 0) {
    const logoH = 44;
    const logoW = (logoImage.naturalWidth / logoImage.naturalHeight) * logoH;
    ctx.save();
    ctx.globalAlpha = 0.68;
    if (themePalette.isLight) {
      ctx.filter = 'invert(1) hue-rotate(180deg)';
      ctx.globalCompositeOperation = 'multiply';
    } else {
      ctx.globalCompositeOperation = 'screen';
    }
    ctx.drawImage(logoImage, wsW - logoW - 18, wsH - logoH - 12, logoW, logoH);
    ctx.restore();
  }

  // Synced Optics Layer (Zero editing handles, zero snap dots, zero editor cursor dot)
  const dx = (nx: number) => nx * wsW;
  const dy = (ny: number) => ny * wsH;
  const minDim = Math.min(wsW, wsH);
  const safeCompositeTool =
    snapshot.activeTool === 'magnifier' ? 'none' : snapshot.activeTool;

  renderOpticsLayer({
    ctx,
    width: wsW,
    height: wsH,
    now,
    diagramCanvas: null,
    diagramOffsetX: diagX,
    diagramOffsetY: 0,
    skipClear: true,
    activeStepIdx: snapshot.activeStepIdx,
    activeTool: safeCompositeTool,
    isLocked: true,
    laserColor: snapshot.laserColor,
    laserStyle: snapshot.laserStyle,
    showLaserDot: false,
    fireContinuousRays: snapshot.fireContinuousRays,
    mousePos: { x: dx(snapshot.mousePosNorm.x), y: dy(snapshot.mousePosNorm.y) },
    spotlightRadius: snapshot.spotlightRadiusRatio * minDim,
    shapeConfig: snapshot.shapeConfig,
    placedShapes: snapshot.placedShapes.map(s => ({ ...s, x: dx(s.x), y: dy(s.y) })),
    placedPoints: snapshot.placedPoints.map(p => ({ ...p, x: dx(p.x), y: dy(p.y) })),
    laserRays: snapshot.laserRays.map(g => ({
      ...g,
      origin: { x: dx(g.origin.x), y: dy(g.origin.y) },
      points: g.points.map(pt => ({ x: dx(pt.x), y: dy(pt.y) }))
    })),
    activeChainOrigin: snapshot.activeChainOrigin
      ? { x: dx(snapshot.activeChainOrigin.x), y: dy(snapshot.activeChainOrigin.y) }
      : null,
    activeChainPoints: snapshot.activeChainPoints.map(pt => ({ x: dx(pt.x), y: dy(pt.y) })),
    arrows: snapshot.arrows.map(a => ({ ...a, x1: dx(a.x1), y1: dy(a.y1), x2: dx(a.x2), y2: dy(a.y2) })),
    draftArrow: snapshot.draftArrow
      ? {
          ...snapshot.draftArrow,
          x1: dx(snapshot.draftArrow.x1),
          y1: dy(snapshot.draftArrow.y1),
          x2: dx(snapshot.draftArrow.x2),
          y2: dy(snapshot.draftArrow.y2)
        }
      : null,
    rulers: snapshot.rulers.map(r => ({ ...r, x1: dx(r.x1), y1: dy(r.y1), x2: dx(r.x2), y2: dy(r.y2) })),
    draftRuler: snapshot.draftRuler
      ? {
          ...snapshot.draftRuler,
          x1: dx(snapshot.draftRuler.x1),
          y1: dy(snapshot.draftRuler.y1),
          x2: dx(snapshot.draftRuler.x2),
          y2: dy(snapshot.draftRuler.y2)
        }
      : null,
    sonarPings: snapshot.sonarPings.map(sp => ({ ...sp, x: dx(sp.x), y: dy(sp.y) })),
    disappearingStrokes: snapshot.disappearingStrokes.map(st => ({
      ...st,
      points: st.points.map(pt => ({ ...pt, x: dx(pt.x), y: dy(pt.y) }))
    })),
    permanentStrokes: snapshot.permanentStrokes.map(st => ({
      ...st,
      points: st.points.map(pt => ({ ...pt, x: dx(pt.x), y: dy(pt.y) }))
    })),
    activeStroke: snapshot.activeStroke
      ? {
          ...snapshot.activeStroke,
          points: snapshot.activeStroke.points.map(pt => ({ ...pt, x: dx(pt.x), y: dy(pt.y) }))
        }
      : null
  });

  // Floating Ephemeral Callout Box (overlays adjacent column beside previous step; zero borders)
  if (flowLayout.activeCalloutIndices.length > 0 && flowLayout.calloutAnchor) {
    const anchor = flowLayout.calloutAnchor;
    const maxCalloutW = Math.min(Math.round(540 * textScale), Math.max(260, Math.round(wsW * 0.42)));
    const hasCol2Active =
      col2W > 16 && flowLayout.assignments.some(a => a === 'col2');
    let baseX =
      anchor.col === 'col3'
        ? Math.max(16, wsW - maxCalloutW - 24)
        : anchor.col === 'col2' || hasCol2Active
          ? col1W + (col1W > 0 ? 6 : 0) + col2W + 16
          : col1W > 16
            ? col1W + 16
            : Math.max(16, wsW - maxCalloutW - 24);
    baseX = Math.max(12, Math.min(wsW - Math.min(maxCalloutW, 240) - 14, baseX));
    const baseY = Math.max(12, Math.min(wsH - 210, anchor.topY));
    const leftPx = Math.max(8, Math.min(wsW - 140, baseX + (snapshot.calloutPosRatio?.x || 0) * wsW));
    const topPx = Math.max(8, Math.min(wsH - 100, baseY + (snapshot.calloutPosRatio?.y || 0) * wsH));
    const calloutFontPx = Math.round(
      (snapshot.stepFontSize ?? 14) * textScale * (isKalamPreset ? 1.12 : 1.04)
    );
    const stepNumPx = Math.round(11 * textScale);
    const timerPx = Math.round(10 * textScale);
    const cPadX = Math.round(16 * textScale);
    const cPadY = Math.round(11 * textScale);
    const cRowGap = Math.round(6 * textScale);
    const maxInnerW = Math.max(120, maxCalloutW - cPadX * 2);

    interface PreparedCalloutLine {
      idx: number;
      isCur: boolean;
      holdSecs: number;
      fontPx: number;
      rows: WrappedRow[];
      naturalW: number;
      lineH: number;
      numW: number;
      timerW: number;
      prefixW: number;
      highlightColor?: string;
    }

    const cLines: PreparedCalloutLine[] = [];
    let naturalInnerW = 0;
    let totalBodyH = 0;

    for (let ci = 0; ci < flowLayout.activeCalloutIndices.length; ci++) {
      const cIdx = flowLayout.activeCalloutIndices[ci];
      const cStep = snapshot.steps[cIdx];
      if (!cStep) continue;

      const lineFontPx =
        typeof cStep.customFontSize === 'number' &&
        Number.isFinite(cStep.customFontSize) &&
        cStep.customFontSize >= 10
          ? Math.round(Math.min(48, Math.max(10, cStep.customFontSize)) * textScale)
          : calloutFontPx;

      let numW = 0;
      if (showStepNumbers) {
        ctx.font = `700 ${stepNumPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        numW = Math.max(stepNumPx * 1.6, ctx.measureText(`${cIdx + 1}.`).width + 6);
      }
      let timerW = 0;
      if (snapshot.showMarginTimers) {
        ctx.font = `600 ${timerPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        timerW = ctx.measureText(`+${cStep.holdSecs}s`).width + 12;
      }
      const prefixW = numW + timerW + (numW > 0 ? 6 : 0) + (timerW > 0 ? 8 : 0);
      const availRowW = Math.max(80, maxInnerW - prefixW);
      const tokens = tokenizeMathLine(ctx, cStep.text, lineFontPx, fontFam);
      const rows = wrapMathTokens(tokens, availRowW, lineFontPx);
      const rowWidths = rows.map(r => r.tokens.reduce((s, t) => s + t.width, 0) + prefixW);
      const lineNaturalW = Math.max(...rowWidths, prefixW + 60);
      const lineH = Math.max(
        lineFontPx * 1.4,
        rows.reduce((sum, r, rIdx) => sum + r.height + (rIdx > 0 ? 4 : 0), 0)
      );

      naturalInnerW = Math.max(naturalInnerW, lineNaturalW);
      totalBodyH += lineH + (ci > 0 ? cRowGap : 0);
      cLines.push({
        idx: cIdx,
        isCur: cIdx === snapshot.activeStepIdx,
        holdSecs: cStep.holdSecs,
        fontPx: lineFontPx,
        rows,
        naturalW: lineNaturalW,
        lineH,
        numW,
        timerW,
        prefixW,
        highlightColor: cStep.highlightColor
      });
    }

    if (cLines.length > 0) {
      const boxW = Math.min(maxCalloutW, Math.max(Math.round(160 * textScale), naturalInnerW + cPadX * 2));
      const boxH = totalBodyH + cPadY * 2;
      const cScale = snapshot.calloutScale ?? 1;
      const floatVis = resolveFloatBoxVisuals(themePalette, snapshot.boardAppearance);

      ctx.save();
      ctx.translate(leftPx, topPx);
      ctx.scale(cScale, cScale);

      drawRoundedRectPath(ctx, 0, 0, boxW, boxH, 12);
      if (floatVis.backgroundColor !== 'transparent') {
        ctx.shadowColor = floatVis.shadowColor;
        ctx.shadowBlur = floatVis.shadowBlur;
        ctx.shadowOffsetY = floatVis.shadowOffsetY;
        ctx.fillStyle = floatVis.backgroundColor;
        ctx.fill();
      }

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      if (floatVis.hasBorder) {
        ctx.strokeStyle = floatVis.borderColor;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      let curLineY = cPadY;
      for (const cl of cLines) {
        ctx.save();
        ctx.globalAlpha = cl.isCur ? 1 : 0.82;
        const firstCenterY = curLineY + (cl.rows[0]?.height || cl.fontPx * 1.4) / 2;

        if (showStepNumbers && cl.numW > 0) {
          ctx.font = `700 ${stepNumPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.fillStyle = themePalette.stepNumColor;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${cl.idx + 1}.`, cPadX, firstCenterY);
        }

        if (snapshot.showMarginTimers && cl.timerW > 0) {
          const bx = cPadX + (cl.numW > 0 ? cl.numW + 4 : 0);
          const bh = timerPx * 1.5;
          drawRoundedRectPath(ctx, bx, firstCenterY - bh / 2, cl.timerW, bh, 4);
          ctx.fillStyle = themePalette.timerBg;
          ctx.fill();
          ctx.strokeStyle = themePalette.timerBorder;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.font = `600 ${timerPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.fillStyle = themePalette.timerText;
          ctx.textAlign = 'center';
          ctx.fillText(`+${cl.holdSecs}s`, bx + cl.timerW / 2, firstCenterY);
          ctx.textAlign = 'left';
        }

        drawWrappedMathRows(
          ctx,
          cl.rows,
          cPadX + cl.prefixW,
          curLineY,
          cl.fontPx,
          fontFam,
          cl.isCur ? themePalette.textPrimary : themePalette.textSecondary,
          cl.highlightColor,
          cancelColors
        );
        ctx.restore();
        curLineY += cl.lineH + cRowGap;
      }

      ctx.restore();
    }
  }

  // Synced Draggable Text Labels
  snapshot.textLabels.forEach(lbl => {
    const lx = lbl.x * wsW;
    const ly = lbl.y * wsH;
    const lblFont = Math.round(18 * textScale);
    ctx.save();
    ctx.font = `700 ${lblFont}px ${fontFam}`;
    const lw = ctx.measureText(lbl.text).width + 20;
    const lh = lblFont * 1.45;
    drawRoundedRectPath(ctx, lx - lw / 2, ly - lh / 2, lw, lh, 6);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = lbl.color || '#fde047';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl.text, lx, ly);
    ctx.restore();
  });

  ctx.restore();
  ctx.restore();
}
