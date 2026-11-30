/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { compileDrawScript, diagnoseDrawScript } from '../utils/drawScriptUtils';
import { BoardTheme, PresetFontStyle } from '../types';

interface AssessmentMediaCanvasProps {
  drawScript: string;
  boardTheme?: BoardTheme;
  fontStyle?: PresetFontStyle;
  isPlaying?: boolean;
  className?: string;
}

export const AssessmentMediaCanvas: React.FC<AssessmentMediaCanvasProps> = ({
  drawScript,
  boardTheme = 'slate',
  fontStyle = 'kalam',
  isPlaying = true,
  className = ''
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const diag = useMemo(() => diagnoseDrawScript(drawScript || ''), [drawScript]);
  const compiledFn = useMemo(
    () => (diag.normalized && !diag.error ? compileDrawScript(diag.normalized) : null),
    [diag]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = 0;
    const startMs = performance.now();

    const drawFrame = (now: number) => {
      const rect = container.getBoundingClientRect();
      const cssW = Math.max(120, Math.round(rect.width));
      const cssH = Math.max(90, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
        canvas.width = cssW * dpr;
        canvas.height = cssH * dpr;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      if (compiledFn) {
        const elapsed = isPlaying ? (now - startMs) / 1000 : 1.5;
        const progress = (elapsed % 4) / 4;
        ctx.save();
        ctx.translate(cssW / 2, cssH / 2);
        try {
          const win = window as unknown as Record<string, unknown>;
          win.fontStyle = fontStyle === 'sans' ? 'standard' : 'handwritten';
          win.boardTheme = boardTheme;
          compiledFn(ctx, cssW, cssH, 0, progress, elapsed);
        } catch {
          // Runtime errors are surfaced safely by diagnostics
        }
        ctx.restore();
      }
      ctx.restore();

      if (isPlaying) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [compiledFn, boardTheme, fontStyle, isPlaying]);

  if (!drawScript.trim()) {
    return (
      <div
        className={`flex items-center justify-center text-xs opacity-60 border border-dashed border-slate-600 rounded-lg p-3 ${className}`}
      >
        No animation script yet
      </div>
    );
  }

  if (diag.error) {
    return (
      <div
        className={`flex items-center justify-center text-xs text-rose-300 bg-rose-950/50 border border-rose-500/50 rounded-lg p-3 text-center ${className}`}
      >
        Animation error: {diag.error}
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative w-full h-full min-h-[120px] overflow-hidden ${className}`}>
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};
