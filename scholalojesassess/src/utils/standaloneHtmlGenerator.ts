/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { StepItem } from '../types';
import { SCHOLA_LOJES_LOGO_DATA_URI } from '../assets/logoBase64';

export interface StandaloneBrandConfig {
  brandName?: string;
  brandTagline?: string;
  brandStyle?: 'neon-3d' | 'classical' | 'modern' | 'watermark' | 'monogram';
  brandPosition?: 'canvas-br' | 'canvas-bl' | 'canvas-tr' | 'canvas-tl' | 'header' | 'both';
  brandAnimation?: 'breathing' | 'pulse' | 'static';
  brandIcon?: string;
  brandOpacity?: number;
  customLogoUrl?: string | null;
  boardTheme?: 'green' | 'navy' | 'slate' | 'white';
  fontStyle?: 'handwritten' | 'standard';
  baseFontSize?: number;
  laserColor?: string;
  allPresets?: Array<{ id: string; title: string; steps: StepItem[]; drawScript: string }>;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateStandaloneHtml(
  title: string,
  steps: StepItem[],
  drawScript: string,
  brandConfig?: StandaloneBrandConfig
): string {
  const stepsJson = JSON.stringify(steps);
  const brandName = brandConfig?.brandName ?? '';
  const brandTagline = brandConfig?.brandTagline ?? '';
  const brandStyle = brandConfig?.brandStyle || 'neon-3d';
  const brandPosition = brandConfig?.brandPosition || 'canvas-bl';
  const brandAnimation = brandConfig?.brandAnimation || 'breathing';
  const brandOpacity = brandConfig?.brandOpacity ?? 0.85;
  const logoDataUri = brandConfig?.customLogoUrl || SCHOLA_LOJES_LOGO_DATA_URI;
  const initialBoardTheme = brandConfig?.boardTheme || 'green';
  const initialFontStyle = brandConfig?.fontStyle || 'handwritten';
  const initialBaseFontSize = brandConfig?.baseFontSize || 16;
  const initialLaserColor = brandConfig?.laserColor || '#ef4444';
  const allPresetsJson = JSON.stringify(brandConfig?.allPresets || []);

  const animClass =
    brandAnimation === 'breathing'
      ? 'animate-neon-breathing'
      : brandAnimation === 'pulse'
      ? 'animate-neon-pulse'
      : '';

  const posClass =
    brandPosition === 'canvas-br'
      ? 'pos-br'
      : brandPosition === 'canvas-tl'
      ? 'pos-tl'
      : brandPosition === 'canvas-tr'
      ? 'pos-tr'
      : 'pos-bl'; // default to bottom-left!

  const showWatermarkOnCanvas = brandPosition !== 'header';
  const showBadgeInTopBar = brandPosition === 'header' || brandPosition === 'both';

  let canvasWatermarkInner = '';
  if (brandStyle === 'neon-3d') {
    canvasWatermarkInner = `<img src="${logoDataUri}" alt="${escapeHtml(brandName)}" class="brand-watermark-img ${animClass}" style="mix-blend-mode: screen;" />`;
  } else if (brandStyle === 'classical') {
    canvasWatermarkInner = `
      <div class="brand-badge-classical">
        <div class="brand-badge-icon amber">🏛️</div>
        <div class="brand-badge-text">
          <span class="brand-name-classical">${escapeHtml(brandName)}</span>
          ${brandTagline ? `<span class="brand-tagline-classical">${escapeHtml(brandTagline)}</span>` : ''}
        </div>
      </div>
    `;
  } else if (brandStyle === 'modern') {
    canvasWatermarkInner = `
      <div class="brand-badge-modern">
        <div class="brand-badge-icon cyan">📐</div>
        <div class="brand-badge-text">
          <span class="brand-name-modern">${escapeHtml(brandName)}</span>
          ${brandTagline ? `<span class="brand-tagline-modern">${escapeHtml(brandTagline)}</span>` : ''}
        </div>
      </div>
    `;
  } else if (brandStyle === 'monogram') {
    canvasWatermarkInner = `
      <div class="brand-monogram-seal">SL</div>
    `;
  } else {
    canvasWatermarkInner = `
      <div class="brand-watermark-text">${escapeHtml(brandName)}</div>
    `;
  }

  const canvasWatermarkHtml = showWatermarkOnCanvas
    ? `<div class="brand-watermark ${posClass}" id="canvasWatermark" style="opacity: ${brandOpacity};">${canvasWatermarkInner}</div>`
    : '';

  const topBrandHtml = showBadgeInTopBar
    ? `<div class="brand-top-badge" title="${escapeHtml(brandName)}">
        <img src="${logoDataUri}" alt="${escapeHtml(brandName)}" class="brand-top-img ${animClass}" style="mix-blend-mode: screen;" />
      </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)} - Standalone Visualizer</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Kalam:wght@400;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: #052416;
      color: #e2e8f0;
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      width: 100vw;
      height: 100vh;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      user-select: none;
    }
    body.font-handwritten {
      font-family: 'Kalam', 'Caveat', cursive, sans-serif !important;
    }
    body.font-standard {
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important;
    }

    /* Blackboard Theme Styling */
    body.theme-green,
    body.theme-green .workspace,
    body.theme-green .col-card,
    body.theme-green .text-region,
    body.theme-green .canvas-box,
    body.theme-green .window-frame {
      background-color: #052416 !important;
    }
    body.theme-green .workspace {
      border: 10px solid #7d4c22 !important;
      box-shadow: inset 0 0 0 2px #40240b, inset 0 4px 16px rgba(0, 0, 0, 0.55) !important;
    }
    body.theme-green .col-resizer,
    body.theme-green .corner-drag-handle {
      background-color: rgba(52, 211, 153, 0.25) !important;
    }

    body.theme-navy,
    body.theme-navy .workspace,
    body.theme-navy .col-card,
    body.theme-navy .text-region,
    body.theme-navy .canvas-box,
    body.theme-navy .window-frame {
      background-color: #06152d !important;
    }
    body.theme-navy .workspace {
      border: 10px solid #593b27 !important;
      box-shadow: inset 0 0 0 2px #26180f, inset 0 4px 16px rgba(0, 0, 0, 0.55) !important;
    }
    body.theme-navy .col-resizer,
    body.theme-navy .corner-drag-handle {
      background-color: rgba(56, 189, 248, 0.25) !important;
    }

    body.theme-slate,
    body.theme-slate .workspace,
    body.theme-slate .col-card,
    body.theme-slate .text-region,
    body.theme-slate .canvas-box,
    body.theme-slate .window-frame {
      background-color: #070a12 !important;
    }
    body.theme-slate .workspace {
      border: 10px solid #754924 !important;
      box-shadow: inset 0 0 0 2px #361e09, inset 0 4px 16px rgba(0, 0, 0, 0.55) !important;
    }
    body.theme-slate .col-resizer,
    body.theme-slate .corner-drag-handle {
      background-color: rgba(148, 163, 184, 0.25) !important;
    }

    body.theme-white,
    body.theme-white .workspace,
    body.theme-white .col-card,
    body.theme-white .text-region,
    body.theme-white .canvas-box,
    body.theme-white .window-frame {
      background-color: #ffffff !important;
      color: #0f172a !important;
    }
    body.theme-white .workspace {
      border: 10px solid #cbd5e1 !important;
      box-shadow: inset 0 0 0 2px #475569, inset 0 3px 10px rgba(15, 23, 42, 0.16) !important;
    }
    body.theme-white .col-resizer,
    body.theme-white .corner-drag-handle {
      background-color: rgba(100, 116, 139, 0.35) !important;
    }
    body.theme-white .step-item {
      color: #1e293b !important;
    }
    body.theme-white .step-item.active {
      color: #0f172a !important;
      background: rgba(2, 132, 199, 0.12) !important;
      text-shadow: none !important;
    }
    body.theme-white .step-item.active .step-num,
    body.theme-white .step-num {
      color: #0369a1 !important;
    }
    body.theme-white .step-timer-tag {
      color: #065f46 !important;
      background: #d1fae5 !important;
      border-color: #34d399 !important;
    }
    body.theme-white #diagramCanvas {
      filter: invert(1) hue-rotate(180deg) contrast(1.08);
    }
    body.theme-white .brand-watermark-img {
      filter: invert(1) hue-rotate(180deg) !important;
      mix-blend-mode: multiply !important;
    }

    .window-frame {
      width: 100vw;
      height: 100vh;
      display: grid;
      grid-template-rows: 46px 1fr 40px;
      grid-template-columns: 52px 1fr;
      background-color: #052416;
      position: relative;
    }
    .bar-top {
      grid-column: 1 / -1;
      grid-row: 1;
      background-color: #111827;
      border-bottom: 1px solid #1e293b;
      padding: 0 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      z-index: 100;
    }
    .problem-box {
      display: flex;
      align-items: center;
      gap: 10px;
      flex: 1;
      margin-right: 14px;
      overflow: hidden;
    }
    .problem-badge {
      font-size: 10px;
      font-weight: 700;
      color: #38bdf8;
      background: rgba(14, 165, 233, 0.15);
      border: 1px solid rgba(14, 165, 233, 0.4);
      padding: 2px 7px;
      border-radius: 4px;
      white-space: nowrap;
    }
    .problem-title {
      font-size: 13px;
      font-weight: 600;
      color: #f1f5f9;
      outline: none;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      user-select: text;
    }
    .top-btns {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .btn {
      background: #1e293b;
      border: 1px solid #334155;
      color: #e2e8f0;
      padding: 4px 10px;
      border-radius: 5px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 4px;
      transition: all 0.15s ease;
      white-space: nowrap;
    }
    .btn:hover, .btn.active {
      background: #0284c7;
      border-color: #38bdf8;
      color: #fff;
    }
    .bar-left {
      grid-column: 1;
      grid-row: 2;
      background-color: #0f172a;
      border-right: 1px solid #1e293b;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 6px 0;
      gap: 5px;
      z-index: 100;
      overflow-y: auto;
    }
    .tool-btn {
      width: 36px;
      height: 36px;
      background-color: #1e293b;
      border: 1px solid #334155;
      border-radius: 6px;
      color: #cbd5e1;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      font-size: 14px;
      transition: all 0.15s;
    }
    .tool-btn:hover, .tool-btn.active {
      background-color: #0284c7;
      border-color: #38bdf8;
      color: #fff;
      transform: scale(1.05);
    }
    .tool-sep {
      width: 24px;
      height: 1px;
      background: #334155;
      margin: 3px 0;
    }
    .workspace {
      grid-column: 2;
      grid-row: 2;
      position: relative;
      display: flex;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background-color: #070a12;
    }
    .text-region {
      display: flex;
      height: 100%;
      flex-shrink: 0;
      position: relative;
      z-index: 20;
    }
    .col-card {
      display: flex;
      flex-direction: column;
      height: 100%;
      border: none !important;
      background: transparent !important;
      flex-shrink: 0;
    }
    .col-header {
      display: none !important;
    }
    .col-body {
      flex: 1;
      padding: 10px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .step-item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: 16px;
      line-height: 1.6;
      color: #e2e8f0;
      transition: all 0.2s ease;
      opacity: 0.95;
      user-select: text;
      padding: 3px 6px;
      background: transparent;
      border: none;
    }
    .step-item.active {
      color: #fde047;
      opacity: 1;
      font-weight: 600;
      background: rgba(251, 191, 36, 0.12);
      border-radius: 4px;
      text-shadow: 0 0 10px rgba(251, 191, 36, 0.4);
    }
    .step-item.active .step-num {
      color: #fde047;
    }
    .step-num {
      color: #38bdf8;
      font-weight: 700;
      font-size: 14px;
      min-width: 22px;
      margin-top: 2px;
    }
    .step-timer-tag {
      font-family: monospace;
      font-size: 10px;
      color: #34d399;
      background: #064e3b;
      border: 1px solid #059669;
      padding: 1px 4px;
      border-radius: 3px;
      margin-right: 4px;
      user-select: none;
    }
    .col-resizer {
      width: 1px !important;
      cursor: col-resize;
      background: rgba(52, 211, 153, 0.25);
      z-index: 40;
      flex-shrink: 0;
      position: relative;
    }
    .col-resizer::after {
      content: '';
      position: absolute;
      top: 0;
      bottom: 0;
      left: -8px;
      right: -8px;
      cursor: col-resize;
    }
    .corner-drag-handle {
      width: 1px !important;
      cursor: ew-resize;
      background: rgba(52, 211, 153, 0.25);
      z-index: 40;
      flex-shrink: 0;
      position: relative;
    }
    .corner-drag-handle::after {
      content: '';
      position: absolute;
      top: 0;
      bottom: 0;
      left: -8px;
      right: -8px;
      cursor: ew-resize;
    }
    .corner-bar { display: none; }
    .laser-dot {
      width: 15px;
      height: 15px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.3);
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .laser-dot:hover, .laser-dot.active {
      transform: scale(1.25);
      border-color: #fff;
      box-shadow: 0 0 8px rgba(255, 255, 255, 0.9);
    }
    .canvas-box {
      flex: 1;
      height: 100%;
      position: relative;
      overflow: hidden;
      cursor: crosshair;
    }
    canvas {
      width: 100%;
      height: 100%;
      display: block;
    }
    .annotation-canvas {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 30;
    }
    .rhs-hud {
      position: absolute;
      top: 10px;
      right: 10px;
      background: rgba(15, 23, 42, 0.9);
      border: 1px solid #0284c7;
      border-radius: 6px;
      padding: 4px 8px;
      font-size: 11px;
      color: #e2e8f0;
      display: flex;
      align-items: center;
      gap: 6px;
      z-index: 40;
    }
    .bar-bottom {
      grid-column: 1 / -1;
      grid-row: 3;
      background: #111827;
      border-top: 1px solid #1e293b;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 14px;
      z-index: 100;
      font-size: 11px;
      color: #94a3b8;
    }
    .time-ctrls {
      display: flex;
      align-items: center;
      gap: 4px;
      background: #0f172a;
      border: 1px solid #1e293b;
      padding: 2px 6px;
      border-radius: 5px;
    }
    .btn-step {
      background: #1e293b;
      border: 1px solid #334155;
      color: #f1f5f9;
      padding: 2px 7px;
      border-radius: 3px;
      cursor: pointer;
      font-size: 11px;
    }
    .btn-step:hover { background: #0284c7; }
    .timer-readout {
      font-family: monospace;
      font-weight: 700;
      color: #34d399;
      min-width: 50px;
      text-align: center;
    }
    .frac-stack {
      display: inline-flex;
      flex-direction: column;
      text-align: center;
      vertical-align: -0.45em;
      margin: 0 2px;
      font-size: 0.88em;
      line-height: 1.1;
    }
    .frac-num {
      border-bottom: 1px solid currentColor;
      padding: 0 2px 1px 2px;
      font-weight: 600;
    }
    .frac-den {
      padding: 1px 2px 0 2px;
      font-weight: 600;
    }
    @keyframes neon-breathing {
      0%, 100% {
        filter: drop-shadow(0 0 3px rgba(56, 189, 248, 0.4)) drop-shadow(0 0 8px rgba(168, 85, 247, 0.25)) brightness(0.85);
        opacity: 0.82;
      }
      50% {
        filter: drop-shadow(0 0 8px rgba(56, 189, 248, 0.8)) drop-shadow(0 0 18px rgba(168, 85, 247, 0.6)) brightness(1.15);
        opacity: 1.0;
      }
    }
    @keyframes neon-pulse-soft {
      0%, 100% {
        transform: scale(1);
        filter: brightness(0.9);
      }
      50% {
        transform: scale(1.02);
        filter: brightness(1.12) drop-shadow(0 0 12px rgba(56, 189, 248, 0.6));
      }
    }
    .animate-neon-breathing {
      animation: neon-breathing 6.5s ease-in-out infinite;
    }
    .animate-neon-pulse {
      animation: neon-pulse-soft 5s ease-in-out infinite;
    }
    .brand-top-badge {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 2px 7px;
      border-radius: 5px;
      background: rgba(2, 6, 23, 0.85);
      border: 1px solid rgba(14, 165, 233, 0.35);
      margin-right: 10px;
      flex-shrink: 0;
    }
    .brand-top-img {
      height: 22px;
      width: auto;
      max-width: 140px;
      object-fit: contain;
      display: block;
    }
    .brand-watermark {
      position: absolute;
      z-index: 35;
      pointer-events: none;
      user-select: none;
      transition: all 0.3s ease;
      display: flex;
      align-items: center;
    }
    .brand-watermark.pos-br { bottom: 16px; right: 16px; }
    .brand-watermark.pos-bl { bottom: 16px; left: 16px; }
    .brand-watermark.pos-tr { top: 16px; right: 16px; }
    .brand-watermark.pos-tl { top: 16px; left: 16px; }
    .brand-watermark-img {
      height: 38px;
      width: auto;
      max-width: 250px;
      object-fit: contain;
      display: block;
    }
    .brand-badge-classical {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 12px;
      border-radius: 8px;
      border: 1px solid rgba(245, 158, 11, 0.45);
      background: rgba(2, 6, 23, 0.85);
      backdrop-filter: blur(8px);
      box-shadow: 0 4px 14px rgba(69, 26, 3, 0.35);
    }
    .brand-badge-modern {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 12px;
      border-radius: 8px;
      border: 1px solid rgba(6, 182, 212, 0.45);
      background: rgba(2, 6, 23, 0.9);
      backdrop-filter: blur(8px);
      box-shadow: 0 4px 14px rgba(8, 51, 68, 0.45);
    }
    .brand-badge-icon {
      width: 26px;
      height: 26px;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
    }
    .brand-badge-icon.amber {
      background: #451a03;
      border: 1px solid #d97706;
    }
    .brand-badge-icon.cyan {
      background: #083344;
      border: 1px solid #06b6d4;
    }
    .brand-name-classical {
      font-family: Georgia, serif;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #fde68a;
      line-height: 1.1;
    }
    .brand-tagline-classical {
      font-size: 8px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #fbbf24;
      font-weight: 600;
      line-height: 1.1;
    }
    .brand-name-modern {
      font-size: 12.5px;
      font-weight: 800;
      letter-spacing: 0.05em;
      color: #67e8f9;
      line-height: 1.1;
    }
    .brand-tagline-modern {
      font-size: 8px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #22d3ee;
      font-weight: 600;
      line-height: 1.1;
    }
    .brand-monogram-seal {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: 2px solid #d97706;
      background: radial-gradient(circle, #78350f, #1e1b4b);
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: Georgia, serif;
      font-weight: 900;
      color: #fef08a;
      font-size: 15px;
      box-shadow: 0 0 15px rgba(217, 119, 6, 0.4);
    }
    .brand-watermark-text {
      font-weight: 800;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      font-size: 14px;
      color: rgba(148, 163, 184, 0.65);
      text-shadow: 0 0 10px rgba(0, 0, 0, 0.8);
    }
    body.is-presenting .bar-top,
    body.is-presenting .bar-left,
    body.is-presenting .col-header,
    body.is-presenting .col-resizer,
    body.is-presenting .corner-drag-handle,
    body.is-presenting .rhs-hud {
      display: none !important;
    }
    body.is-presenting .window-frame {
      grid-template-rows: 1fr;
      grid-template-columns: 1fr;
    }
    body.is-presenting .workspace {
      grid-column: 1;
      grid-row: 1;
    }
  </style>
</head>
<body>
  <div class="window-frame" id="windowFrame">
    <!-- Top Bar -->
    <div class="bar-top">
      ${topBrandHtml}
      <div class="problem-box">
        <span class="problem-badge">PROBLEM</span>
        <select id="presetSelect" class="btn" style="background:#082f49; border-color:#0284c7; color:#38bdf8; font-weight:bold; max-width:140px; display:none;"></select>
        <div class="problem-title" id="problemTitle" contenteditable="true">${title}</div>
      </div>
      <!-- Math Symbols Strip (Border-docked) -->
      <div style="display:flex; align-items:center; gap:4px; margin-right:8px;">
        <span style="font-size:10px; color:#94a3b8; font-weight:bold;">MATH:</span>
        <button class="btn" onclick="insertSymbol('θ')" style="padding:2px 6px; font-family:monospace; font-size:11px;" title="Insert θ">θ</button>
        <button class="btn" onclick="insertSymbol('π')" style="padding:2px 6px; font-family:monospace; font-size:11px;" title="Insert π">π</button>
        <button class="btn" onclick="insertSymbol('r²')" style="padding:2px 6px; font-family:monospace; font-size:11px;" title="Insert r²">r²</button>
        <button class="btn" onclick="insertSymbol('cm²')" style="padding:2px 6px; font-family:monospace; font-size:11px;" title="Insert cm²">cm²</button>
        <button class="btn" onclick="insertSymbol('°')" style="padding:2px 6px; font-family:monospace; font-size:11px;" title="Insert °">°</button>
        <button class="btn" onclick="insertSymbol('√')" style="padding:2px 6px; font-family:monospace; font-size:11px;" title="Insert √">√</button>
        <button class="btn" onclick="insertSymbol('[1/2]')" style="padding:2px 6px; font-family:monospace; font-size:11px;" title="Insert Stacked Fraction [1/2]">½</button>
      </div>
      <div class="top-btns">
        <!-- Board Theme Switcher (Blackboard Green/Navy/Slate & Whiteboard) -->
        <button class="btn" id="btnThemeToggle" title="Board Theme: Click to cycle Blackboard (Green / Navy / Slate) or Whiteboard">${initialBoardTheme === 'green' ? '🟢 Green' : initialBoardTheme === 'navy' ? '🔵 Navy' : initialBoardTheme === 'slate' ? '⚫ Slate' : '⬜ White'}</button>
        <!-- Font Style Switcher -->
        <button class="btn" id="btnFontToggle" title="Font Style: Click to toggle Handwritten / Standard">✍️ Font</button>
        <!-- Font Size Controls -->
        <div style="display:flex; align-items:center; gap:2px; background:#0f172a; border:1px solid #334155; border-radius:5px; padding:1px 4px;">
          <button class="btn" id="btnFontDec" style="padding:1px 5px; border:none; background:transparent;" title="Decrease font size">A-</button>
          <span id="lblFontSize" style="font-family:monospace; font-size:11px; color:#38bdf8; font-weight:bold; min-width:24px; text-align:center;">16px</span>
          <button class="btn" id="btnFontInc" style="padding:1px 5px; border:none; background:transparent;" title="Increase font size">A+</button>
        </div>
        <button class="btn" id="btnLock" title="Lock UI (L)">🔓 Unlocked</button>
        <button class="btn" id="btnProjector" title="Full Screen Projector (Smartboards & Projectors)" style="background:#4f46e5; color:#fff; border-color:#6366f1;">📺 Projector</button>
        <button class="btn" id="btnPresent" title="Present Clean (P)">👁️ Present Clean</button>
      </div>
    </div>

    <!-- Left Toolbar -->
    <div class="bar-left">
      <button class="tool-btn active" id="toolPointer" title="Laser Pointer (📍)">📍</button>
      <button class="tool-btn" id="toolLaserGun" title="Laser Gun: Arm & shoot high-energy laser ray (🔫)">🔫</button>
      <button class="tool-btn" id="toolPoint" title="Point Marker (Mark O center or A,B,C vertices)">🎯</button>
      <button class="tool-btn" id="toolArrowSingle" title="Single Laser Arrow (➔ Click to toggle Short/Long)">➔</button>
      <button class="tool-btn" id="toolArrowDouble" title="Double-Ended Arrow (⟷)">⟷</button>
      <button class="tool-btn" id="toolMagnifier" title="Magnifying Loupe (🔍 2.5x Zoom)">🔍</button>
      <button class="tool-btn" id="toolRuler" title="Ruler: Click and drag to measure distance (📏)">📏</button>
      <button class="tool-btn" id="toolConverge" title="Converging Laser Rays (🎯)">🎯</button>
      <button class="tool-btn" id="toolDiverge" title="Diverging Laser Rays (🔀)">🔀</button>
      <button class="tool-btn" id="toolSonar" title="Sonar Ripple Ping (📡)">📡</button>
      <button class="tool-btn" id="toolSpotlight" title="Spotlight Focus (🔦)">🔦</button>
      <button class="tool-btn" id="toolDisappearing" title="Disappearing Laser Ink (✏️)">✏️</button>
      <div class="tool-sep"></div>
      <!-- Laser Beam Colors -->
      <div style="display:flex; flex-direction:column; gap:4px; margin:2px 0;" title="Laser Beam Color">
        <div class="laser-dot active" data-color="#ef4444" style="background:#ef4444;" title="Ruby Red"></div>
        <div class="laser-dot" data-color="#10b981" style="background:#10b981;" title="Emerald Green"></div>
        <div class="laser-dot" data-color="#06b6d4" style="background:#06b6d4;" title="Electric Cyan"></div>
        <div class="laser-dot" data-color="#f59e0b" style="background:#f59e0b;" title="Gold Yellow"></div>
        <div class="laser-dot" data-color="#a855f7" style="background:#a855f7;" title="Violet"></div>
      </div>
      <div class="tool-sep"></div>
      <button class="tool-btn" id="toolShapeCircle" title="Circle Shape (◯)">◯</button>
      <button class="tool-btn" id="toolShapeSector" title="Sector Shape (🍕)">🍕</button>
      <button class="tool-btn" id="toolShapeRect" title="Rectangle Shape (▭)">▭</button>
      <button class="tool-btn" id="toolShapeTri" title="Triangle Shape (🔺)">🔺</button>
      <div class="tool-sep"></div>
      <button class="tool-btn" id="btnToggleHollowSolid" title="Toggle Hollow/Solid Shape (◐)">◐</button>
      <button class="tool-btn" id="btnToggleDot" title="Toggle Blinking Laser Dot ON/OFF (🔴)">🔴</button>
      <button class="tool-btn" id="btnUndo" title="Undo Last Mark (⟲)">⟲</button>
      <button class="tool-btn" id="btnClearCanvas" title="Clear Annotations (🧹)">🧹</button>
    </div>

    <!-- Workspace -->
    <div class="workspace" id="workspace">
      <!-- Text Region (Plain Board: No cards, No headers) -->
      <div class="text-region" id="textRegion">
        <!-- Col 1 -->
        <div class="col-card" id="col1Wrap" style="width: 360px;">
          <div class="col-body" id="col1Body"></div>
        </div>
        <!-- 1px Hairline Divider (Double-click to reset) -->
        <div class="col-resizer" id="colResizer" title="Column Divider: Drag to adjust widths • Double-click to reset (32%)"></div>
        <!-- Col 2 -->
        <div class="col-card" id="col2Wrap" style="width: 360px;">
          <div class="col-body" id="col2Body"></div>
        </div>
        <!-- 1px Shutter Divider (Double-click to reset) -->
        <div class="corner-drag-handle" id="cornerDrag" title="Canvas Shutter Divider: Drag to adjust • Double-click to reset (36% canvas)"></div>
      </div>

      <!-- Diagram Canvas (100% Clean Canvas - Zero buttons on canvas) -->
      <div class="canvas-box" id="canvasBox">
        <canvas id="diagramCanvas"></canvas>
        <canvas class="annotation-canvas" id="annCanvas"></canvas>
        ${canvasWatermarkHtml}
      </div>
    </div>

    <!-- Bottom Bar (Strictly Border-Docked Controls) -->
    <div class="bar-bottom">
      <div style="display:flex; align-items:center; gap:8px;">
        <div class="time-ctrls">
          <button class="btn-step" id="btnPrev">⏮️</button>
          <button class="btn-step" id="btnPlayPause">⏸️</button>
          <button class="btn-step" id="btnNext">⏭️</button>
          <button class="btn-step" id="btnReset">↺</button>
          <button class="btn-step" id="btnBottomUndo" title="Undo (⟲)">⟲ Undo</button>
          <!-- Border-Docked HUD -->
          <div style="display:flex; align-items:center; gap:6px; background:#020617; border:1px solid #1e293b; padding:2px 8px; border-radius:4px; font-size:11px;">
            <span id="hudStep" style="color:#38bdf8; font-weight:bold;">Step 1/1</span>
            <span style="color:#475569;">|</span>
            <span style="color:#94a3b8;">Hold:</span>
            <span id="hudHold" style="color:#10b981; font-weight:bold; font-family:monospace; cursor:pointer;" title="Click to adjust duration">2s</span>
          </div>
          <button class="btn-step active" id="btnToggleMargins">⏱️ Margins</button>
          <button class="btn-step active" id="btnToggleVoiceover">🔊 Voiceover</button>
          <button class="btn-step" id="btnAutoplayLoop" title="Autoplay Loop: Rewinds & Continuously Replays">🔁 Autoplay</button>
          <span class="timer-readout" id="timerReadout">00:00s</span>
        </div>
        <span style="font-size:10px; color:#64748b;">[Space] Play/Pause | [P] Present Clean | [L] Lock | [Ctrl+Z] Undo</span>
      </div>
      <span id="activeToolName" style="color:#38bdf8; font-weight:600;">Tool: Laser Pointer (📍)</span>
    </div>
  </div>

  <script>
    // Embedded App State & Engine
    const rawSteps = ${stepsJson};
    let steps = rawSteps.map(s => ({ ...s }));
    const allPresets = ${allPresetsJson};
    let boardTheme = '${initialBoardTheme}';
    let fontStyle = '${initialFontStyle}';
    let baseFontSize = ${initialBaseFontSize};
    let laserColor = '${initialLaserColor}';
    let isPlaying = false;
    let isInitialResting = true;
    let initialRestCountdown = 30;
    let elapsedTime = 0;
    let activeStepIdx = 0;
    let showMargins = true;
    let showHud = false;
    let isLocked = false;
    let activeTool = 'pointer';
    let isSolidShape = false;
    let mousePos = { x: 300, y: 200 };

    // Apply initial theme & font style classes
    document.body.classList.add('theme-' + boardTheme);
    document.body.classList.add('font-' + fontStyle);

    // Layout Compartment Dimensions & Shutter State
    let col1Width = 360;
    let col2Width = 360;
    let isDraggingCorner = false;
    let isDraggingColResizer = false;
    let dragStartX = 0;
    let initCol1W = 360;
    let initCol2W = 360;

    // Voiceover State & Speech Synthesis Engine
    let isVoiceover = true;
    let isLooping = false;
    let lastSpokenIdx = -1;

    const BS = String.fromCharCode(92);

    function cleanSpeechText(txt) {
      if (!txt) return '';
      let s = txt;
      let safety = 0;
      while (s.indexOf('[') !== -1 && safety++ < 30) {
        const oIdx = s.indexOf('[');
        const cIdx = s.indexOf(']', oIdx);
        if (cIdx === -1) break;
        const inner = s.substring(oIdx + 1, cIdx);
        const sIdx = inner.indexOf('/');
        if (sIdx !== -1) {
          const num = inner.substring(0, sIdx);
          const den = inner.substring(sIdx + 1);
          s = s.substring(0, oIdx) + ' ' + num + ' over ' + den + ' ' + s.substring(cIdx + 1);
        } else {
          s = s.substring(0, oIdx) + ' ' + inner + ' ' + s.substring(cIdx + 1);
        }
      }
      return s
        .split(BS).join(' ')
        .split('{').join(' ')
        .split('}').join(' ')
        .split('_').join(' ');
    }

    function speakCurrentStep(idx) {
      if (!isVoiceover || typeof window === 'undefined' || !window.speechSynthesis) return;
      if (idx === lastSpokenIdx) return;
      lastSpokenIdx = idx;

      const st = steps[idx];
      if (!st) return;

      const speech = st.narration || cleanSpeechText(st.text);
      if (!speech || !speech.trim()) return;

      window.speechSynthesis.cancel();
      setTimeout(function() {
        if (!isVoiceover || !isPlaying) return;
        const u = new SpeechSynthesisUtterance(speech);
        u.rate = 1.0;
        window.speechSynthesis.speak(u);
      }, 30);
    }

    // Laser & Optics storage
    let laserRays = [];
    let placedShapes = [];
    let disappearingStrokes = [];
    let sonarPings = [];
    let rulerMeasurements = [];
    let currentRuler = null;
    let currentStroke = null;
    let convergeTarget = null;
    let divergeSource = null;

    // Formatting Math Fractions & Indian-Style Cancellation Strikes
    function formatMath(text) {
      if (!text) return '';
      function formatInner(str) {
        if (!str) return '';
        let s = str;
        const slashBg = 'background-image:linear-gradient(to top right,transparent calc(50% - 1.3px),#ef4444 calc(50% - 0.6px),#ef4444 calc(50% + 0.6px),transparent calc(50% + 1.3px));background-repeat:no-repeat;background-size:100% 88%;background-position:center;';
        // 1. Simple inner strike first: cancel{orig}
        let safety2 = 0;
        while (s.indexOf('cancel{') !== -1 && safety2++ < 25) {
          const cIdx = s.indexOf('cancel{');
          const tokenStart = cIdx > 0 && s[cIdx - 1] === BS ? cIdx - 1 : cIdx;
          const endBrace = s.indexOf('}', cIdx);
          if (endBrace !== -1) {
            const orig = s.substring(cIdx + 7, endBrace);
            const simpleHtml = '<span style="display:inline-block;padding:0 2px;color:#f87171;font-weight:bold;font-family:monospace;' + slashBg + '">' + orig + '</span>';
            s = s.substring(0, tokenStart) + simpleHtml + s.substring(endBrace + 1);
          } else {
            break;
          }
        }
        // 2. Replacement below: cancelb[repl]{orig}
        let safetyB = 0;
        while (s.indexOf('cancelb[') !== -1 && safetyB++ < 25) {
          const cIdx = s.indexOf('cancelb[');
          const tokenStart = cIdx > 0 && s[cIdx - 1] === BS ? cIdx - 1 : cIdx;
          const endBracket = s.indexOf(']', cIdx);
          const startBrace = s.indexOf('{', endBracket);
          const endBrace = s.indexOf('}', startBrace);
          if (endBracket !== -1 && startBrace === endBracket + 1 && endBrace !== -1) {
            const repl = s.substring(cIdx + 8, endBracket);
            const orig = s.substring(startBrace + 1, endBrace);
            const strikeHtml = '<span style="display:inline-flex;flex-direction:column;align-items:center;margin:0 2px;vertical-align:-0.18em;line-height:1;"><span style="display:inline-block;padding:0 2px;color:#94a3b8;font-family:monospace;' + slashBg + '">' + orig + '</span><span style="font-size:10px;font-weight:bold;color:#34d399;font-family:monospace;margin-top:2px;">' + repl + '</span></span>';
            s = s.substring(0, tokenStart) + strikeHtml + s.substring(endBrace + 1);
          } else {
            break;
          }
        }
        // 3. Replacement above: cancel[repl]{orig}
        let safety1 = 0;
        while (s.indexOf('cancel[') !== -1 && safety1++ < 25) {
          const cIdx = s.indexOf('cancel[');
          const tokenStart = cIdx > 0 && s[cIdx - 1] === BS ? cIdx - 1 : cIdx;
          const endBracket = s.indexOf(']', cIdx);
          const startBrace = s.indexOf('{', endBracket);
          const endBrace = s.indexOf('}', startBrace);
          if (endBracket !== -1 && startBrace === endBracket + 1 && endBrace !== -1) {
            const repl = s.substring(cIdx + 7, endBracket);
            const orig = s.substring(startBrace + 1, endBrace);
            const strikeHtml = '<span style="display:inline-flex;flex-direction:column;align-items:center;margin:0 2px;vertical-align:0.1em;line-height:1;"><span style="font-size:10px;font-weight:bold;color:#34d399;font-family:monospace;">' + repl + '</span><span style="display:inline-block;padding:0 2px;color:#94a3b8;font-family:monospace;' + slashBg + '">' + orig + '</span></span>';
            s = s.substring(0, tokenStart) + strikeHtml + s.substring(endBrace + 1);
          } else {
            break;
          }
        }

        return s
          .split('^2').join('²')
          .split('^3').join('³')
          .split('^' + BS + 'circ').join('°')
          .split('^circ').join('°')
          .split(BS + 'circ').join('°')
          .split(BS + 'pi').join('π')
          .split(BS + 'theta').join('θ')
          .split(BS + 'times').join('×')
          .split(BS + 'div').join('÷')
          .split(BS + 'approx').join('≈')
          .split(BS + 'Delta').join('△')
          .split(BS + 'angle').join('∠')
          .split(BS + 'le').join('≤')
          .split(BS + 'ge').join('≥')
          .split('\n').join('<br>');
      }

      let res = text;

      // 3. Stacked fractions: frac{num}{den}
      let safetyFrac = 0;
      while (res.indexOf('frac{') !== -1 && safetyFrac++ < 25) {
        const fracIdx = res.indexOf('frac{');
        let tokenStart = fracIdx;
        while (tokenStart > 0 && res[tokenStart - 1] === BS) {
          tokenStart--;
        }
        const startNum = fracIdx + 5;
        const endNum = res.indexOf('}', startNum);
        if (endNum !== -1 && res[endNum + 1] === '{') {
          const startDen = endNum + 2;
          const endDen = res.indexOf('}', startDen);
          if (endDen !== -1) {
            const num = res.substring(startNum, endNum);
            const den = res.substring(startDen, endDen);
            const fracHtml = '<span class="frac-stack"><span class="frac-num">' + formatInner(num) + '</span><span class="frac-den">' + formatInner(den) + '</span></span>';
            res = res.substring(0, tokenStart) + fracHtml + res.substring(endDen + 1);
            continue;
          }
        }
        break;
      }

      // 4. Bracket fractions: [num/den]
      let safetyB = 0;
      while (res.indexOf('[') !== -1 && safetyB++ < 25) {
        const oIdx = res.indexOf('[');
        const cIdx = res.indexOf(']', oIdx);
        if (cIdx === -1) break;
        const inner = res.substring(oIdx + 1, cIdx);
        const slashIdx = inner.indexOf('/');
        if (slashIdx !== -1) {
          const num = inner.substring(0, slashIdx);
          const den = inner.substring(slashIdx + 1);
          const bFracHtml = '<span class="frac-stack"><span class="frac-num">' + formatInner(num) + '</span><span class="frac-den">' + formatInner(den) + '</span></span>';
          res = res.substring(0, oIdx) + bFracHtml + res.substring(cIdx + 1);
        } else {
          break;
        }
      }

      return formatInner(res);
    }

    // Render Steps in Columns
    function renderStepColumns() {
      const col1 = document.getElementById('col1Body');
      const col2 = document.getElementById('col2Body');
      col1.innerHTML = '';
      col2.innerHTML = '';

      let accumTime = 0;
      steps.forEach((st, idx) => {
        const start = accumTime;
        const end = accumTime + st.holdSecs;
        accumTime = end;
        st.startTime = start;
        st.endTime = end;

        if (!(st.text || '').trim()) return;

        const row = document.createElement('div');
        row.className = 'step-item ' + (idx <= activeStepIdx ? 'active' : '');
        row.id = 'stepRow-' + idx;
        row.setAttribute('contenteditable', isLocked ? 'false' : 'true');

        const num = (window.showStepNumbers ?? false) ? ('<span class="step-num">' + (st.id === '0' ? 'Q.' : (idx + 1) + '.') + '</span>') : '';
        const tag = (window.showMarginTimers ?? false) ? ('<span class="step-timer-tag">' + st.holdSecs + 's</span>') : '';
        let extraStyle = '';
        if (st.customColor) extraStyle += 'color:' + st.customColor + ';';
        const fSize = st.customFontSize || baseFontSize;
        extraStyle += 'font-size:' + fSize + 'px;';
        row.innerHTML = num + tag + '<span style="' + extraStyle + '">' + formatMath(st.text) + '</span>';

        if (st.col === 'col2' || st.col === 'col3') {
          col2.appendChild(row);
        } else {
          col1.appendChild(row);
        }
      });
    }

    // Canvas references
    const diagCanvas = document.getElementById('diagramCanvas');
    const annCanvas = document.getElementById('annCanvas');
    const diagCtx = diagCanvas.getContext('2d');
    const annCtx = annCanvas.getContext('2d');

    function resizeCanvases() {
      const box = document.getElementById('canvasBox');
      if (!box || !diagCanvas || !annCanvas) return;
      const rect = box.getBoundingClientRect();
      const w = Math.round(rect.width) || box.clientWidth || Math.max(300, window.innerWidth - (col1Width + col2Width + 80));
      const h = Math.round(rect.height) || box.clientHeight || Math.max(200, window.innerHeight - 90);
      if (w > 0 && h > 0) {
        diagCanvas.width = w;
        diagCanvas.height = h;
        annCanvas.width = w;
        annCanvas.height = h;
      }
    }
    window.addEventListener('resize', resizeCanvases);

    // Initial immediate render
    try {
      renderStepColumns();
      resizeCanvases();
    } catch (initErr) {
      console.warn('Initial render caught:', initErr);
    }

    // AI Draw Script Compiler
    let compiledDraw = null;
    try {
      const drawCode = ${JSON.stringify(drawScript)};
      compiledDraw = new Function('ctx', 'w', 'h', 'stepIndex', 'stepProgress', 'elapsedTime', drawCode);
    } catch (e) {
      console.error('Draw script compile error:', e);
    }

    // Animation Loop
    let lastTime = null;
    function loop(now) {
      if (lastTime === null) {
        lastTime = now;
      }
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(0, rawDt), 0.1); // Prevent startup jumps or background tab throttling skipping the lesson

      const totalDuration = steps.reduce((acc, s) => acc + (Number(s.holdSecs) || 5), 0);

      if (isInitialResting) {
        initialRestCountdown -= dt;
        const b = document.getElementById('btnPlayPause');
        if (b) b.innerText = '⏳' + Math.ceil(Math.max(0, initialRestCountdown)) + 's';
        if (initialRestCountdown <= 0) {
          isInitialResting = false;
          isPlaying = true;
          if (b) b.innerText = '⏸️';
          speakCurrentStep(0);
        }
      }

      if (isPlaying && totalDuration > 0) {
        elapsedTime += dt;
        if (elapsedTime >= totalDuration) {
          if (isLooping) {
            elapsedTime = 0;
            activeStepIdx = 0;
            lastSpokenIdx = -1;
            speakCurrentStep(0);
          } else {
            elapsedTime = totalDuration;
            isPlaying = false;
            document.getElementById('btnPlayPause').innerText = '▶';
          }
        }

        // Compute active step
        let acc = 0;
        let foundIdx = steps.length - 1;
        for (let i = 0; i < steps.length; i++) {
          if (elapsedTime >= acc && elapsedTime < acc + steps[i].holdSecs) {
            foundIdx = i;
            break;
          }
          acc += steps[i].holdSecs;
        }
        if (foundIdx !== activeStepIdx) {
          activeStepIdx = foundIdx;
          speakCurrentStep(activeStepIdx);
        } else {
          activeStepIdx = foundIdx;
        }

        // Update step UI highlight & progressive reveal (future steps completely hidden)
        steps.forEach((_, i) => {
          const el = document.getElementById('stepRow-' + i);
          if (el) {
            if (i <= activeStepIdx) {
              el.classList.add('active');
              el.style.display = 'flex';
            } else {
              el.classList.remove('active');
              el.style.display = 'none'; // Future steps hidden until their turn arrives
            }
          }
        });

        // Update readouts
        document.getElementById('timerReadout').innerText = elapsedTime.toFixed(1) + 's';
        document.getElementById('hudStep').innerText = 'Step ' + (activeStepIdx + 1) + '/' + steps.length;
        document.getElementById('hudHold').innerText = (steps[activeStepIdx]?.holdSecs || 2) + 's';
      }

      // Render Diagram Canvas
      const w = diagCanvas.width;
      const h = diagCanvas.height;
      if (w > 0 && h > 0) {
        diagCtx.clearRect(0, 0, w, h);
        diagCtx.save();
        diagCtx.translate(w / 2, h / 2);

        const curStep = steps[activeStepIdx];
        const stepProgress = curStep ? Math.min(1, Math.max(0, (elapsedTime - (curStep.startTime || 0)) / curStep.holdSecs)) : 1;

        if (compiledDraw) {
          try {
            const drawStepIdx = (curStep && typeof curStep.animStepIndex === 'number') ? curStep.animStepIndex : activeStepIdx;
            compiledDraw(diagCtx, w, h, drawStepIdx, stepProgress, elapsedTime);
          } catch (err) {}
        }
        diagCtx.restore();
      }

      // Render Optics & Annotations Canvas
      renderOptics(now);

      requestAnimationFrame(loop);
    }

    // Render Laser & Optics
    function renderOptics(now) {
      const w = annCanvas.width;
      const h = annCanvas.height;
      if (w === 0 || h === 0) return;
      annCtx.clearRect(0, 0, w, h);

      // 1. Render Placed Shapes (Movable & Resizable, Hollow vs Solid)
      placedShapes.forEach(shape => {
        annCtx.save();
        annCtx.translate(shape.x, shape.y);
        if (shape.rotation) annCtx.rotate((shape.rotation * Math.PI) / 180);

        annCtx.strokeStyle = shape.color || '#38bdf8';
        annCtx.lineWidth = 2.5;
        annCtx.fillStyle = shape.isSolid ? (shape.color + '33') : 'transparent';

        if (shape.type === 'circle') {
          annCtx.beginPath();
          annCtx.arc(0, 0, shape.radius, 0, Math.PI * 2);
          if (shape.isSolid) annCtx.fill();
          annCtx.stroke();
        } else if (shape.type === 'sector') {
          const rad = (shape.angle * Math.PI) / 180;
          annCtx.beginPath();
          annCtx.moveTo(0, 0);
          annCtx.arc(0, 0, shape.radius, -rad / 2, rad / 2);
          annCtx.closePath();
          if (shape.isSolid) annCtx.fill();
          annCtx.stroke();
        } else if (shape.type === 'rectangle') {
          annCtx.beginPath();
          annCtx.rect(-shape.width / 2, -shape.height / 2, shape.width, shape.height);
          if (shape.isSolid) annCtx.fill();
          annCtx.stroke();
        } else if (shape.type === 'triangle') {
          annCtx.beginPath();
          annCtx.moveTo(0, -shape.radius);
          annCtx.lineTo(shape.radius * 0.866, shape.radius * 0.5);
          annCtx.lineTo(-shape.radius * 0.866, shape.radius * 0.5);
          annCtx.closePath();
          if (shape.isSolid) annCtx.fill();
          annCtx.stroke();
        }
        annCtx.restore();
      });

      // 2. Converging & Diverging Laser Rays with Animated Photons
      const pulsePhase = (now / 400) % 1;
      laserRays.forEach(rg => {
        annCtx.save();
        rg.points.forEach(pt => {
          annCtx.beginPath();
          annCtx.moveTo(rg.origin.x, rg.origin.y);
          annCtx.lineTo(pt.x, pt.y);
          annCtx.strokeStyle = rg.color;
          annCtx.lineWidth = 3;
          annCtx.shadowColor = rg.color;
          annCtx.shadowBlur = 10;
          annCtx.stroke();

          // Flowing photon dot
          const px = rg.mode === 'converge'
            ? pt.x + (rg.origin.x - pt.x) * pulsePhase
            : rg.origin.x + (pt.x - rg.origin.x) * pulsePhase;
          const py = rg.mode === 'converge'
            ? pt.y + (rg.origin.y - pt.y) * pulsePhase
            : rg.origin.y + (pt.y - rg.origin.y) * pulsePhase;

          annCtx.beginPath();
          annCtx.arc(px, py, 4.5, 0, Math.PI * 2);
          annCtx.fillStyle = '#ffffff';
          annCtx.fill();
        });
        annCtx.restore();
      });

      // 3. Sonar / Radar Expanding Rings
      sonarPings = sonarPings.filter(p => now - p.startTime < 2000);
      sonarPings.forEach(p => {
        const age = (now - p.startTime) / 2000;
        const radius = age * 140;
        const alpha = 1 - age;
        annCtx.save();
        annCtx.beginPath();
        annCtx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        annCtx.strokeStyle = 'rgba(56, 189, 248, ' + alpha + ')';
        annCtx.lineWidth = 3;
        annCtx.stroke();
        annCtx.restore();
      });

      // 4. Disappearing Laser Ink
      disappearingStrokes = disappearingStrokes.filter(s => {
        const first = s.points[0]?.time || 0;
        return now - first < 2500;
      });
      disappearingStrokes.forEach(s => {
        if (s.points.length < 2) return;
        const age = (now - s.points[0].time) / 2500;
        const alpha = Math.max(0, 1 - age);
        annCtx.save();
        annCtx.beginPath();
        annCtx.moveTo(s.points[0].x, s.points[0].y);
        for (let i = 1; i < s.points.length; i++) {
          annCtx.lineTo(s.points[i].x, s.points[i].y);
        }
        annCtx.strokeStyle = 'rgba(239, 68, 68, ' + alpha + ')';
        annCtx.lineWidth = 4;
        annCtx.lineCap = 'round';
        annCtx.shadowColor = '#ef4444';
        annCtx.shadowBlur = 12;
        annCtx.stroke();
        annCtx.restore();
      });

      // 5. Render Ruler Measurements
      function drawRulerItem(x1, y1, x2, y2, color, isDraft) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const distPx = Math.hypot(dx, dy);
        if (distPx < 3) return;

        const distCm = (distPx / 30).toFixed(1);
        const angle = Math.atan2(dy, dx);
        const perp = angle + Math.PI / 2;

        annCtx.save();
        annCtx.beginPath();
        annCtx.moveTo(x1, y1);
        annCtx.lineTo(x2, y2);
        annCtx.strokeStyle = color;
        annCtx.lineWidth = 2.5;
        annCtx.shadowColor = color;
        annCtx.shadowBlur = isDraft ? 12 : 8;
        annCtx.stroke();

        const capLen = 9;
        [{ x: x1, y: y1 }, { x: x2, y: y2 }].forEach(pt => {
          annCtx.beginPath();
          annCtx.moveTo(pt.x + Math.cos(perp) * capLen, pt.y + Math.sin(perp) * capLen);
          annCtx.lineTo(pt.x - Math.cos(perp) * capLen, pt.y - Math.sin(perp) * capLen);
          annCtx.strokeStyle = '#ffffff';
          annCtx.lineWidth = 2.5;
          annCtx.stroke();

          annCtx.beginPath();
          annCtx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
          annCtx.fillStyle = color;
          annCtx.fill();
        });

        const numSteps = Math.floor(distPx / 10);
        for (let i = 1; i <= numSteps; i++) {
          const stepDist = i * 10;
          if (stepDist >= distPx - 4) break;
          const isMajor = i % 3 === 0;
          const tLen = isMajor ? 6 : 3.5;
          const px = x1 + Math.cos(angle) * stepDist;
          const py = y1 + Math.sin(angle) * stepDist;

          annCtx.beginPath();
          annCtx.moveTo(px, py);
          annCtx.lineTo(px + Math.cos(perp) * tLen, py + Math.sin(perp) * tLen);
          annCtx.strokeStyle = isMajor ? '#ffffff' : color;
          annCtx.lineWidth = isMajor ? 1.5 : 1;
          annCtx.stroke();
        }

        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        const label = 'd = ' + distCm + ' cm (' + Math.round(distPx) + 'px)';

        annCtx.font = 'bold 11px monospace';
        const textWidth = annCtx.measureText(label).width;
        const padX = 8;
        const boxW = textWidth + padX * 2;
        const boxH = 22;

        const offsetDist = 20;
        const bx = mx + Math.cos(perp) * offsetDist;
        const by = my + Math.sin(perp) * offsetDist;

        annCtx.save();
        annCtx.translate(bx, by);
        annCtx.fillStyle = '#0f172a';
        annCtx.strokeStyle = color;
        annCtx.lineWidth = 1.5;
        annCtx.beginPath();
        if (annCtx.roundRect) annCtx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 4);
        else annCtx.rect(-boxW / 2, -boxH / 2, boxW, boxH);
        annCtx.fill();
        annCtx.stroke();

        annCtx.fillStyle = '#38bdf8';
        annCtx.textAlign = 'center';
        annCtx.textBaseline = 'middle';
        annCtx.fillText(label, 0, 1);
        annCtx.restore();

        annCtx.restore();
      }

      rulerMeasurements.forEach(rm => drawRulerItem(rm.x1, rm.y1, rm.x2, rm.y2, '#38bdf8', false));
      if (currentRuler) drawRulerItem(currentRuler.x1, currentRuler.y1, currentRuler.x2, currentRuler.y2, '#38bdf8', true);

      // 6. Active Tool Overlays (Magnifier Loupe, Spotlight, Pointer)
      if (activeTool === 'magnifier') {
        renderMagnifierLoupe();
      } else if (activeTool === 'spotlight') {
        renderSpotlight();
      } else if (activeTool === 'pointer') {
        renderLaserDot();
      }
    }

    // Interactive Magnifier Loupe (2.5x Zoom)
    function renderMagnifierLoupe() {
      const r = 85;
      const zoom = 2.5;
      const { x, y } = mousePos;

      annCtx.save();
      annCtx.beginPath();
      annCtx.arc(x, y, r, 0, Math.PI * 2);
      annCtx.clip();

      // Clear clipped area and draw magnified diagram canvas
      annCtx.fillStyle = '#070a12';
      annCtx.fill();
      annCtx.drawImage(
        diagCanvas,
        x - r / zoom, y - r / zoom, (2 * r) / zoom, (2 * r) / zoom,
        x - r, y - r, 2 * r, 2 * r
      );
      annCtx.restore();

      // Loupe glass border & crosshair
      annCtx.save();
      annCtx.beginPath();
      annCtx.arc(x, y, r, 0, Math.PI * 2);
      annCtx.strokeStyle = '#38bdf8';
      annCtx.lineWidth = 3.5;
      annCtx.shadowColor = '#0284c7';
      annCtx.shadowBlur = 15;
      annCtx.stroke();

      // Center crosshair
      annCtx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
      annCtx.lineWidth = 1;
      annCtx.beginPath();
      annCtx.moveTo(x - 12, y); annCtx.lineTo(x + 12, y);
      annCtx.moveTo(x, y - 12); annCtx.lineTo(x, y + 12);
      annCtx.stroke();

      // Tag
      annCtx.fillStyle = '#0f172a';
      annCtx.fillRect(x - 28, y + r + 4, 56, 18);
      annCtx.fillStyle = '#38bdf8';
      annCtx.font = 'bold 10px monospace';
      annCtx.textAlign = 'center';
      annCtx.fillText('2.5x ZOOM', x, y + r + 17);
      annCtx.restore();
    }

    // Spotlight Focus
    function renderSpotlight() {
      const { x, y } = mousePos;
      const r = 130;
      annCtx.save();
      annCtx.fillStyle = 'rgba(7, 10, 18, 0.78)';
      annCtx.fillRect(0, 0, annCanvas.width, annCanvas.height);

      annCtx.globalCompositeOperation = 'destination-out';
      annCtx.beginPath();
      annCtx.arc(x, y, r, 0, Math.PI * 2);
      annCtx.fill();

      annCtx.globalCompositeOperation = 'source-over';
      annCtx.beginPath();
      annCtx.arc(x, y, r, 0, Math.PI * 2);
      annCtx.strokeStyle = '#facc15';
      annCtx.lineWidth = 2.5;
      annCtx.setLineDash([6, 4]);
      annCtx.stroke();
      annCtx.restore();
    }

    // Laser Dot with Pulsing Ring
    function renderLaserDot() {
      const { x, y } = mousePos;
      annCtx.save();
      annCtx.beginPath();
      annCtx.arc(x, y, 5, 0, Math.PI * 2);
      annCtx.fillStyle = laserColor;
      annCtx.shadowColor = laserColor;
      annCtx.shadowBlur = 15;
      annCtx.fill();

      const pulse = (performance.now() % 1000) / 1000;
      annCtx.beginPath();
      annCtx.arc(x, y, 8 + pulse * 14, 0, Math.PI * 2);
      annCtx.strokeStyle = 'rgba(239, 68, 68, ' + (1 - pulse) + ')';
      annCtx.lineWidth = 2;
      annCtx.stroke();
      annCtx.restore();
    }

    // Mouse Tracking on Canvas
    annCanvas.parentElement.addEventListener('mousemove', e => {
      const rect = annCanvas.getBoundingClientRect();
      mousePos.x = e.clientX - rect.left;
      mousePos.y = e.clientY - rect.top;

      if (activeTool === 'disappearing' && currentStroke) {
        currentStroke.points.push({ x: mousePos.x, y: mousePos.y, time: performance.now() });
      } else if (activeTool === 'ruler' && currentRuler) {
        currentRuler.x2 = mousePos.x;
        currentRuler.y2 = mousePos.y;
      }
    });

    annCanvas.parentElement.addEventListener('mousedown', e => {
      const rect = annCanvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (activeTool === 'laser_gun') {
        let grp = laserRays.find(r => r.mode === 'laser_gun');
        if (!grp) {
          grp = { id: String(Date.now()), mode: 'laser_gun', origin: { x: 20, y: annCanvas.height / 2 }, points: [], color: laserColor };
          laserRays.push(grp);
        }
        grp.points.push({ x, y });
        grp.color = laserColor;
      } else if (activeTool === 'ruler') {
        currentRuler = { x1: x, y1: y, x2: x, y2: y };
      } else if (activeTool === 'sonar') {
        sonarPings.push({ id: String(Date.now()), x, y, startTime: performance.now(), color: '#38bdf8' });
      } else if (activeTool === 'converge') {
        if (!convergeTarget) {
          convergeTarget = { x, y };
        } else {
          let grp = laserRays.find(r => r.mode === 'converge');
          if (!grp) {
            grp = { id: String(Date.now()), mode: 'converge', origin: convergeTarget, points: [], color: '#38bdf8' };
            laserRays.push(grp);
          }
          grp.points.push({ x, y });
        }
      } else if (activeTool === 'diverge') {
        if (!divergeSource) {
          divergeSource = { x, y };
        } else {
          let grp = laserRays.find(r => r.mode === 'diverge');
          if (!grp) {
            grp = { id: String(Date.now()), mode: 'diverge', origin: divergeSource, points: [], color: '#f59e0b' };
            laserRays.push(grp);
          }
          grp.points.push({ x, y });
        }
      } else if (activeTool === 'disappearing') {
        currentStroke = { points: [{ x, y, time: performance.now() }], color: laserColor };
        disappearingStrokes.push(currentStroke);
      } else if (activeTool.startsWith('shape_')) {
        const type = activeTool.replace('shape_', '');
        placedShapes.push({
          id: String(Date.now()),
          type: type,
          x, y,
          radius: 80,
          width: 140,
          height: 90,
          angle: 60,
          rotation: 0,
          isSolid: isSolidShape,
          color: '#38bdf8',
          fillOpacity: 0.3
        });
      }
    });

    window.addEventListener('mouseup', () => {
      if (activeTool === 'ruler' && currentRuler) {
        if (Math.hypot(currentRuler.x2 - currentRuler.x1, currentRuler.y2 - currentRuler.y1) > 5) {
          rulerMeasurements.push(currentRuler);
        }
        currentRuler = null;
      }
      currentStroke = null;
    });

    // Safe event listener helper
    function safeAddClick(id, handler) {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', handler);
    }

    // Tool Button Handlers
    const tools = [
      { id: 'toolPointer', name: 'pointer', label: 'Laser Pointer (📍)' },
      { id: 'toolLaserGun', name: 'laser_gun', label: 'Laser Gun (🔫)' },
      { id: 'toolPoint', name: 'point', label: 'Point Marker (🎯)' },
      { id: 'toolArrowSingle', name: 'arrow_single', label: 'Single Arrow (➔)' },
      { id: 'toolArrowDouble', name: 'arrow_double', label: 'Double Arrow (⟷)' },
      { id: 'toolMagnifier', name: 'magnifier', label: 'Magnifying Loupe (🔍 2.5x Zoom)' },
      { id: 'toolRuler', name: 'ruler', label: 'Ruler Measure (📏)' },
      { id: 'toolConverge', name: 'converge', label: 'Converging Rays (🎯)' },
      { id: 'toolDiverge', name: 'diverge', label: 'Diverging Rays (🔀)' },
      { id: 'toolSonar', name: 'sonar', label: 'Sonar Ripple Ping (📡)' },
      { id: 'toolSpotlight', name: 'spotlight', label: 'Spotlight Focus (🔦)' },
      { id: 'toolDisappearing', name: 'disappearing', label: 'Disappearing Laser Ink (✏️)' },
      { id: 'toolShapeCircle', name: 'shape_circle', label: 'Circle Shape (◯)' },
      { id: 'toolShapeSector', name: 'shape_sector', label: 'Sector Shape (🍕)' },
      { id: 'toolShapeRect', name: 'shape_rectangle', label: 'Rectangle Shape (▭)' },
      { id: 'toolShapeTri', name: 'shape_triangle', label: 'Triangle Shape (🔺)' }
    ];

    tools.forEach(t => {
      const btn = document.getElementById(t.id);
      if (btn) {
        btn.addEventListener('click', () => {
          tools.forEach(other => document.getElementById(other.id)?.classList.remove('active'));
          btn.classList.add('active');
          activeTool = t.name;
          const lbl = document.getElementById('activeToolName');
          if (lbl) lbl.innerText = 'Tool: ' + t.label;
          if (t.name === 'converge') convergeTarget = null;
          if (t.name === 'diverge') divergeSource = null;
        });
      }
    });

    // Laser Color dot selectors
    document.querySelectorAll('.laser-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        document.querySelectorAll('.laser-dot').forEach(d => d.classList.remove('active'));
        dot.classList.add('active');
        laserColor = dot.getAttribute('data-color') || '#ef4444';
      });
    });

    // Theme Switcher Toggle (Green -> Navy -> Slate -> Whiteboard)
    safeAddClick('btnThemeToggle', () => {
      document.body.classList.remove('theme-' + boardTheme);
      if (boardTheme === 'green') boardTheme = 'navy';
      else if (boardTheme === 'navy') boardTheme = 'slate';
      else if (boardTheme === 'slate') boardTheme = 'white';
      else boardTheme = 'green';
      document.body.classList.add('theme-' + boardTheme);
      const b = document.getElementById('btnThemeToggle');
      if (b) {
        b.innerText = boardTheme === 'green' ? '🟢 Green' : boardTheme === 'navy' ? '🔵 Navy' : boardTheme === 'slate' ? '⚫ Slate' : '⬜ White';
      }
    });

    // Font Style Switcher (Handwritten Kalam vs Standard)
    safeAddClick('btnFontToggle', () => {
      document.body.classList.remove('font-' + fontStyle);
      fontStyle = fontStyle === 'standard' ? 'handwritten' : 'standard';
      document.body.classList.add('font-' + fontStyle);
      const b = document.getElementById('btnFontToggle');
      if (b) {
        b.innerText = fontStyle === 'handwritten' ? '✍️ Kalam' : '✍️ Standard';
      }
    });

    // Font Size Controls (A- / A+)
    safeAddClick('btnFontDec', () => {
      baseFontSize = Math.max(12, baseFontSize - 1);
      const lbl = document.getElementById('lblFontSize');
      if (lbl) lbl.innerText = baseFontSize + 'px';
      renderStepColumns();
    });
    safeAddClick('btnFontInc', () => {
      baseFontSize = Math.min(36, baseFontSize + 1);
      const lbl = document.getElementById('lblFontSize');
      if (lbl) lbl.innerText = baseFontSize + 'px';
      renderStepColumns();
    });

    // Question Selector Dropdown (Loads any question in offline HTML)
    if (allPresets && allPresets.length > 0) {
      const pSel = document.getElementById('presetSelect');
      if (pSel) {
        pSel.style.display = 'inline-block';
        pSel.innerHTML = allPresets.map(function(p, i) {
          return '<option value="' + i + '">Q' + (i + 1) + ': ' + p.id + '</option>';
        }).join('');
        pSel.addEventListener('change', (e) => {
          const idx = parseInt(e.target.value, 10);
          const chosen = allPresets[idx];
          if (chosen) {
            steps = chosen.steps.map(s => ({ ...s }));
            const pt = document.getElementById('problemTitle');
            if (pt) pt.innerText = chosen.title;
            try {
              compiledDraw = new Function('ctx', 'w', 'h', 'stepIndex', 'stepProgress', 'elapsedTime', chosen.drawScript);
            } catch (err) {
              console.error(err);
            }
            activeStepIdx = 0;
            elapsedTime = 0;
            renderStepColumns();
            resizeCanvases();
          }
        });
      }
    }

    // Reset dividers to default 32% / 32% on double-click
    function handleResetDividers() {
      const wsW = document.getElementById('workspace')?.clientWidth || window.innerWidth;
      col1Width = Math.floor(wsW * 0.32);
      col2Width = Math.floor(wsW * 0.32);
      if (col1Wrap) col1Wrap.style.width = col1Width + 'px';
      if (col2Wrap) col2Wrap.style.width = col2Width + 'px';
      resizeCanvases();
    }
    const cResizer = document.getElementById('colResizer');
    const cDrag = document.getElementById('cornerDrag');
    if (cResizer) cResizer.addEventListener('dblclick', handleResetDividers);
    if (cDrag) cDrag.addEventListener('dblclick', handleResetDividers);

    // Toggle Hollow vs Solid Shape
    safeAddClick('btnToggleHollowSolid', e => {
      isSolidShape = !isSolidShape;
      e.target.innerText = isSolidShape ? '● Solid' : '○ Hollow';
    });

    // Clear Canvas
    safeAddClick('btnClearCanvas', () => {
      laserRays = [];
      placedShapes = [];
      disappearingStrokes = [];
      sonarPings = [];
      rulerMeasurements = [];
      currentRuler = null;
      convergeTarget = null;
      divergeSource = null;
    });

    // Undo action
    function handleUndoAction() {
      if (sonarPings.length > 0) sonarPings.pop();
      else if (placedShapes.length > 0) placedShapes.pop();
      else if (laserRays.length > 0) laserRays.pop();
      else if (rulerMeasurements.length > 0) rulerMeasurements.pop();
      else if (disappearingStrokes.length > 0) disappearingStrokes.pop();
    }
    safeAddClick('btnUndo', handleUndoAction);
    safeAddClick('btnBottomUndo', handleUndoAction);

    // Playback Controls
    safeAddClick('btnPlayPause', () => {
      if (isInitialResting) {
        isInitialResting = false;
        isPlaying = true;
        const b = document.getElementById('btnPlayPause');
        if (b) b.innerText = '⏸️';
        speakCurrentStep(activeStepIdx);
        return;
      }
      isPlaying = !isPlaying;
      const b = document.getElementById('btnPlayPause');
      if (b) b.innerText = isPlaying ? '⏸️' : '▶';
    });

    safeAddClick('btnReset', () => {
      elapsedTime = 0;
      activeStepIdx = 0;
      isPlaying = true;
      const b = document.getElementById('btnPlayPause');
      if (b) b.innerText = '⏸️';
    });

    safeAddClick('btnNext', () => {
      if (activeStepIdx < steps.length - 1) {
        activeStepIdx++;
        elapsedTime = steps[activeStepIdx].startTime || 0;
      }
    });

    safeAddClick('btnPrev', () => {
      if (activeStepIdx > 0) {
        activeStepIdx--;
        elapsedTime = steps[activeStepIdx].startTime || 0;
      }
    });

    // Toggles
    safeAddClick('btnToggleMargins', e => {
      showMargins = !showMargins;
      e.target.classList.toggle('active', showMargins);
      renderStepColumns();
    });

    safeAddClick('btnToggleVoiceover', e => {
      isVoiceover = !isVoiceover;
      e.target.classList.toggle('active', isVoiceover);
      e.target.innerText = isVoiceover ? '🔊 Voiceover' : '🔇 Muted';
      if (!isVoiceover && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      } else if (isVoiceover && steps[activeStepIdx]) {
        lastSpokenIdx = -1;
        speakCurrentStep(activeStepIdx);
      }
    });

    safeAddClick('hudHold', () => {
      const cur = steps[activeStepIdx];
      if (cur) {
        const val = prompt('Edit Step Hold Time (seconds):', String(cur.holdSecs));
        if (val && !isNaN(parseFloat(val))) {
          cur.holdSecs = Math.max(1, parseFloat(val));
          renderStepColumns();
        }
      }
    });

    safeAddClick('btnPresent', () => {
      document.body.classList.toggle('is-presenting');
      resizeCanvases();
    });

    safeAddClick('btnProjector', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        if (document.exitFullscreen) document.exitFullscreen();
      }
    });

    safeAddClick('btnAutoplayLoop', e => {
      isLooping = !isLooping;
      e.target.style.background = isLooping ? '#4f46e5' : '#1e293b';
      e.target.style.color = isLooping ? '#ffffff' : '#f1f5f9';
      e.target.innerText = isLooping ? '🔁 Loop ON' : '🔁 Autoplay';
    });

    document.addEventListener('fullscreenchange', () => {
      const isFs = !!document.fullscreenElement;
      const b = document.getElementById('btnProjector');
      if (b) {
        b.innerText = isFs ? 'Exit Projector' : '📺 Projector';
        b.style.background = isFs ? '#e11d48' : '#4f46e5';
      }
      resizeCanvases();
    });

    safeAddClick('btnLock', e => {
      isLocked = !isLocked;
      e.target.innerText = isLocked ? '🔒 Locked' : '🔓 Unlocked';
      const pt = document.getElementById('problemTitle');
      if (pt) pt.setAttribute('contenteditable', isLocked ? 'false' : 'true');
      renderStepColumns();
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.getAttribute('contenteditable') === 'true') return;
      if (e.code === 'Space') {
        e.preventDefault();
        document.getElementById('btnPlayPause')?.click();
      } else if (e.key === 'p' || e.key === 'P') {
        document.getElementById('btnPresent')?.click();
      } else if (e.key === 'l' || e.key === 'L') {
        document.getElementById('btnLock')?.click();
      } else if (e.key === 'ArrowRight') {
        document.getElementById('btnNext')?.click();
      } else if (e.key === 'ArrowLeft') {
        document.getElementById('btnPrev')?.click();
      }
    });

    // Auto-Balance Steps 50/50
    safeAddClick('btnAutoBalance', () => {
      const half = Math.ceil(steps.length / 2);
      steps.forEach((s, idx) => {
        s.col = idx < half ? 'col1' : 'col2';
      });
      renderStepColumns();
    });

    // Two-Stage Resizing Logic
    const cornerDrag = document.getElementById('cornerDrag');
    const colResizer = document.getElementById('colResizer');
    const col1Wrap = document.getElementById('col1Wrap');
    const col2Wrap = document.getElementById('col2Wrap');

    if (cornerDrag) {
      cornerDrag.addEventListener('mousedown', e => {
        isDraggingCorner = true;
        dragStartX = e.clientX;
        initCol1W = col1Width;
        initCol2W = col2Width;
        e.preventDefault();
      });
    }

    if (colResizer) {
      colResizer.addEventListener('mousedown', e => {
        isDraggingColResizer = true;
        dragStartX = e.clientX;
        initCol1W = col1Width;
        e.preventDefault();
      });
    }

    window.addEventListener('mousemove', e => {
      if (isDraggingCorner) {
        const delta = e.clientX - dragStartX;
        const wsW = document.getElementById('workspace')?.clientWidth || window.innerWidth;
        if (delta < 0) {
          // Shrink Col 2 first
          const newCol2 = Math.max(0, initCol2W + delta);
          col2Width = newCol2;
          col2Wrap.style.width = newCol2 + 'px';
          if (newCol2 === 0) {
            const extra = Math.abs(delta) - initCol2W;
            const newCol1 = Math.max(0, initCol1W - extra);
            col1Width = newCol1;
            col1Wrap.style.width = newCol1 + 'px';
          }
        } else {
          // Expand Col 2 & allow the diagram canvas (the last compartment) to shrink down to 80px
          const minCanvasW = 80;
          const maxCol2 = Math.max(100, wsW - col1Width - minCanvasW);
          col2Width = Math.min(maxCol2, initCol2W + delta);
          col2Wrap.style.width = col2Width + 'px';
        }
        resizeCanvases();
      } else if (isDraggingColResizer) {
        const delta = e.clientX - dragStartX;
        const wsW = document.getElementById('workspace')?.clientWidth || window.innerWidth;
        const maxCol1 = Math.max(160, wsW - 140);
        col1Width = Math.max(120, Math.min(maxCol1, initCol1W + delta));
        col1Wrap.style.width = col1Width + 'px';
        resizeCanvases();
      }
    });

    window.addEventListener('mouseup', () => {
      isDraggingCorner = false;
      isDraggingColResizer = false;
    });

    // Start App & Audio Unlock Gesture
    renderStepColumns();
    resizeCanvases();
    setTimeout(resizeCanvases, 100);
    setTimeout(resizeCanvases, 500);

    // Modern browsers require a user gesture to allow SpeechSynthesis/Audio
    window.addEventListener('click', function unlockAudio() {
      if (isVoiceover && steps[activeStepIdx] && lastSpokenIdx !== activeStepIdx) {
        speakCurrentStep(activeStepIdx);
      }
    }, { once: true });

    requestAnimationFrame(loop);
  </script>
</body>
</html>`;
}
