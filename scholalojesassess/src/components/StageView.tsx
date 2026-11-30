/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Maximize, Minimize, Radio } from 'lucide-react';
import { StageSyncSnapshot } from '../types';
import { FormattedMathText, resolveStepNeonBox } from '../utils/mathRenderer';
import { renderOpticsLayer } from '../utils/opticsRenderer';
import { compileLessonDrawFn } from '../utils/drawScriptUtils';
import {
  computeEffectiveShowQuestionBox,
  computeStepColumnAssignments,
  getBoardThemePalette,
  resolveFloatBoxVisuals,
  resolveStepBoxVisuals
} from '../utils/stepFlowLayout';
import { SCHOLA_LOJES_LOGO_DATA_URI } from '../assets/logoBase64';

const SYNC_CHANNEL_NAME = 'schola-lojes-studio-sync';
const SYNC_STORAGE_KEY = 'schola-lojes-studio-snapshot';

export const StageView: React.FC = () => {
  const [snapshot, setSnapshot] = useState<StageSyncSnapshot | null>(() => {
    try {
      const raw = localStorage.getItem(SYNC_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as StageSyncSnapshot) : null;
    } catch {
      return null;
    }
  });
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [wsSize, setWsSize] = useState<{ w: number; h: number }>({ w: 1280, h: 720 });

  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const diagramCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const annCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStepRef = useRef<HTMLDivElement | null>(null);

  // Set unmistakable tab title for Chrome Tab capture & subscribe to BroadcastChannel + postMessage + Storage updates
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'CLEAN STAGE (Record This Tab) — Schola Lojes';

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = ev => {
        const data = ev.data;
        if (data && data.type === 'STATE_SYNC') {
          setSnapshot(data as StageSyncSnapshot);
          setIsConnected(true);
        }
      };
      channel.postMessage({ type: 'REQUEST_SYNC' });
    }

    // Direct postMessage via window.opener (bypasses Chrome Storage Partitioning when opened from AI Studio iframe)
    const safeTargetOrigin =
      window.location.origin && window.location.origin !== 'null' ? window.location.origin : '*';
    const requestFromOpener = () => {
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage({ type: 'REQUEST_SYNC' }, safeTargetOrigin);
        }
      } catch {
        // ignore cross-origin access errors if opened externally
      }
    };
    requestFromOpener();

    const onWindowMessage = (ev: MessageEvent) => {
      if (
        window.location.origin &&
        window.location.origin !== 'null' &&
        ev.origin !== window.location.origin
      ) {
        return;
      }
      const data = ev.data;
      if (data && data.type === 'STATE_SYNC') {
        setSnapshot(data as StageSyncSnapshot);
        setIsConnected(true);
      }
    };
    window.addEventListener('message', onWindowMessage);

    // Retry handshake briefly until connected
    const retryTimer = window.setInterval(() => {
      channel?.postMessage({ type: 'REQUEST_SYNC' });
      requestFromOpener();
    }, 1200);

    const onStorage = (e: StorageEvent) => {
      if (e.key === SYNC_STORAGE_KEY && e.newValue) {
        try {
          setSnapshot(JSON.parse(e.newValue) as StageSyncSnapshot);
          setIsConnected(true);
        } catch {
          // ignore malformed payload
        }
      }
    };
    window.addEventListener('storage', onStorage);

    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);

    return () => {
      document.title = prevTitle;
      window.clearInterval(retryTimer);
      channel?.close();
      window.removeEventListener('message', onWindowMessage);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  // Track stage workspace size so normalized coordinates scale accurately to Monitor 2
  useEffect(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const update = () => {
      setWsSize({ w: ws.clientWidth, h: ws.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(ws);
    return () => ro.disconnect();
  }, []);

  // Keyboard 'F' shortcut for Stage Fullscreen toggle
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Scroll active step into view cleanly
  useEffect(() => {
    activeStepRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [snapshot?.activeStepIdx]);

  const compiledDrawFn = useMemo(
    () => (snapshot ? compileLessonDrawFn(snapshot.steps || [], snapshot.drawScript || '') : null),
    [snapshot?.steps, snapshot?.drawScript]
  );

  // Coordinate grid overlay
  useEffect(() => {
    const gridCanvas = gridCanvasRef.current;
    const ws = workspaceRef.current;
    if (!gridCanvas || !ws) return;
    const dpr = window.devicePixelRatio || 1;
    const w = ws.clientWidth;
    const h = ws.clientHeight;
    gridCanvas.width = Math.max(1, Math.floor(w * dpr));
    gridCanvas.height = Math.max(1, Math.floor(h * dpr));
    const ctx = gridCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!snapshot?.showGrid) return;

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }, [snapshot?.showGrid, wsSize]);

  // Render live diagram & denormalized optics layer at 60fps
  const latestRef = useRef({ snapshot, compiledDrawFn });
  latestRef.current = { snapshot, compiledDrawFn };

  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const { snapshot: snap, compiledDrawFn: fn } = latestRef.current;
      const now = performance.now();

      const dCanvas = diagramCanvasRef.current;
      const cBox = canvasBoxRef.current;
      const ws = workspaceRef.current;
      if (dCanvas && ws && snap) {
        const dpr = window.devicePixelRatio || 1;
        const wsW = ws.clientWidth;
        const wsH = ws.clientHeight;
        const tw = Math.max(1, Math.floor(wsW * dpr));
        const th = Math.max(1, Math.floor(wsH * dpr));
        if (dCanvas.width !== tw || dCanvas.height !== th) {
          dCanvas.width = tw;
          dCanvas.height = th;
        }
        const ctx = dCanvas.getContext('2d');
        if (ctx && wsW > 0 && wsH > 0) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, wsW, wsH);
          if (fn) {
            const wsRect = ws.getBoundingClientRect();
            const cRect = cBox ? cBox.getBoundingClientRect() : wsRect;
            const cW = cBox ? cBox.clientWidth : wsW;
            const cH = cBox ? cBox.clientHeight : wsH;
            const baseCenterX = (cRect.left - wsRect.left) + cW / 2;
            const baseCenterY = (cRect.top - wsRect.top) + cH / 2;
            const drawW = cW < wsW * 0.18 ? Math.round(wsW * 0.2) : cW;

            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, wsW, wsH);
            ctx.clip();
            ctx.translate(baseCenterX + snap.figPanRatio.x * wsW, baseCenterY + snap.figPanRatio.y * wsH);
            ctx.scale(snap.figZoom, snap.figZoom);
            try {
              (window as unknown as Record<string, unknown>).fontStyle =
                snap.presetFontStyle !== 'sans' ? 'handwritten' : 'standard';
              const effectiveProgress =
                !snap.isPlaying && snap.stepProgress === 0 ? 1 : snap.stepProgress;
              fn(ctx, drawW, cH, snap.activeStepIdx, effectiveProgress, snap.currentTime);
            } catch {
              // ignore runtime draw errors
            }
            ctx.restore();
          }
        }
      }

      const aCanvas = annCanvasRef.current;
      if (aCanvas && ws && snap) {
        const dpr = window.devicePixelRatio || 1;
        const w = ws.clientWidth;
        const h = ws.clientHeight;
        const tw = Math.max(1, Math.floor(w * dpr));
        const th = Math.max(1, Math.floor(h * dpr));
        if (aCanvas.width !== tw || aCanvas.height !== th) {
          aCanvas.width = tw;
          aCanvas.height = th;
        }
        const actx = aCanvas.getContext('2d');
        if (actx && w > 0 && h > 0) {
          actx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const dx = (nx: number) => nx * w;
          const dy = (ny: number) => ny * h;
          const minDim = Math.min(w, h);

          renderOpticsLayer({
            ctx: actx,
            width: w,
            height: h,
            now,
            diagramCanvas: dCanvas,
            diagramOffsetX: 0,
            diagramOffsetY: 0,
            activeStepIdx: snap.activeStepIdx,
            activeTool: snap.activeTool,
            isLocked: true, // Stage never shows editing handles or pointer artifacts unless active
            laserColor: snap.laserColor,
            laserStyle: snap.laserStyle,
            showLaserDot: snap.showLaserDot,
            fireContinuousRays: snap.fireContinuousRays,
            mousePos: { x: dx(snap.mousePosNorm.x), y: dy(snap.mousePosNorm.y) },
            spotlightRadius: snap.spotlightRadiusRatio * minDim,
            shapeConfig: snap.shapeConfig,
            placedShapes: snap.placedShapes.map(s => ({ ...s, x: dx(s.x), y: dy(s.y) })),
            placedPoints: snap.placedPoints.map(p => ({ ...p, x: dx(p.x), y: dy(p.y) })),
            laserRays: snap.laserRays.map(g => ({
              ...g,
              origin: { x: dx(g.origin.x), y: dy(g.origin.y) },
              points: g.points.map(pt => ({ x: dx(pt.x), y: dy(pt.y) }))
            })),
            activeChainOrigin: snap.activeChainOrigin
              ? { x: dx(snap.activeChainOrigin.x), y: dy(snap.activeChainOrigin.y) }
              : null,
            activeChainPoints: snap.activeChainPoints.map(pt => ({ x: dx(pt.x), y: dy(pt.y) })),
            arrows: snap.arrows.map(a => ({ ...a, x1: dx(a.x1), y1: dy(a.y1), x2: dx(a.x2), y2: dy(a.y2) })),
            draftArrow: snap.draftArrow
              ? {
                  ...snap.draftArrow,
                  x1: dx(snap.draftArrow.x1),
                  y1: dy(snap.draftArrow.y1),
                  x2: dx(snap.draftArrow.x2),
                  y2: dy(snap.draftArrow.y2)
                }
              : null,
            rulers: snap.rulers.map(r => ({ ...r, x1: dx(r.x1), y1: dy(r.y1), x2: dx(r.x2), y2: dy(r.y2) })),
            draftRuler: snap.draftRuler
              ? {
                  ...snap.draftRuler,
                  x1: dx(snap.draftRuler.x1),
                  y1: dy(snap.draftRuler.y1),
                  x2: dx(snap.draftRuler.x2),
                  y2: dy(snap.draftRuler.y2)
                }
              : null,
            sonarPings: snap.sonarPings.map(p => ({ ...p, x: dx(p.x), y: dy(p.y) })),
            disappearingStrokes: snap.disappearingStrokes.map(s => ({
              ...s,
              points: s.points.map(pt => ({ ...pt, x: dx(pt.x), y: dy(pt.y) }))
            })),
            permanentStrokes: snap.permanentStrokes.map(s => ({
              ...s,
              points: s.points.map(pt => ({ ...pt, x: dx(pt.x), y: dy(pt.y) }))
            })),
            activeStroke: snap.activeStroke
              ? {
                  ...snap.activeStroke,
                  points: snap.activeStroke.points.map(pt => ({ ...pt, x: dx(pt.x), y: dy(pt.y) }))
                }
              : null
          });
        }
      }

      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  if (!snapshot) {
    return (
      <div className="h-screen w-screen bg-[#070a12] text-slate-200 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0d1321] border-2 border-[#1e293b] rounded-xl p-6 text-center space-y-3 shadow-2xl">
          <Radio className="w-8 h-8 text-sky-400 mx-auto animate-pulse" />
          <h1 className="text-lg font-bold text-slate-100">Waiting for Controller Studio</h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            Keep the main Math Visualizer Studio tab open on your primary screen. As soon as playback or drawing starts,
            this stage mirrors cleanly in real time.
          </p>
        </div>
      </div>
    );
  }

  const srcW = Math.max(1050, snapshot.srcWsWidth || 1200);
  const srcH = Math.max(580, snapshot.srcWsHeight || 680);
  const stageTextScale = Math.max(1, Math.min(1.75, Math.min(wsSize.w / srcW, wsSize.h / srcH)));

  const maxTextW = Math.max(0, wsSize.w - 28);
  const autoFlow = snapshot.autoFlowColumns ?? false;
  const overflowMode = snapshot.overflowMode ?? 'conveyor';
  const showStepNumbers = snapshot.showStepNumbers ?? false;
  const isKalamPreset = snapshot.presetFontStyle !== 'sans';
  const activeTextFontFamily = isKalamPreset
    ? "'Kalam', cursive"
    : "'Plus Jakarta Sans', system-ui, sans-serif";
  const themePalette = getBoardThemePalette(snapshot.boardTheme);
  const autoHideQuestion = snapshot.autoHideQuestion ?? false;
  const effectiveShowQuestionBox = computeEffectiveShowQuestionBox(
    snapshot.steps,
    snapshot.activeStepIdx,
    snapshot.showQuestionBox,
    autoHideQuestion
  );

  const col1W = Math.min(Math.round(snapshot.col1Ratio * wsSize.w), maxTextW);
  const col2W = Math.min(Math.round(snapshot.col2Ratio * wsSize.w), Math.max(0, maxTextW - col1W));

  const qr = snapshot.qCardRect || { x: 0.015, y: 0.015, w: 0.96, h: 0.085 };
  const rawCol3Candidate = Math.round((snapshot.col3Ratio || 0.17) * wsSize.w);
  const remAfter12 = Math.max(0, wsSize.w - col1W - col2W - 28);
  let flowLayout = computeStepColumnAssignments({
    steps: snapshot.steps,
    autoFlowColumns: autoFlow,
    overflowMode,
    activeStepIdx: snapshot.activeStepIdx,
    activeStepTextRevealed: snapshot.activeStepTextRevealed ?? true,
    wsWidth: wsSize.w,
    wsHeight: wsSize.h,
    col1Width: col1W,
    col2Width: col2W,
    col3CandidateWidth: Math.max(130, Math.min(rawCol3Candidate, remAfter12)),
    stepFontSize: snapshot.stepFontSize ?? 14,
    textFocusZoom: snapshot.textFocusZoom ?? 100,
    showMarginTimers: snapshot.showMarginTimers,
    showStepNumbers,
    fontFamily: activeTextFontFamily,
    showQuestionBox: effectiveShowQuestionBox,
    qCardRect: qr,
    headerOffsetPx: 0,
    textScale: stageTextScale
  });

  // Column 3 stays hidden unless Overflow Mode is '3rd Col', Col 1 & Col 2 are exhausted, AND playback reaches an overflow step
  const hasRevealedCol3Step = flowLayout.assignments.some(
    (col, idx) => col === 'col3' && idx <= snapshot.activeStepIdx
  );
  let col3W = 0;
  if (overflowMode === 'col3' && flowLayout.needsCol3 && hasRevealedCol3Step) {
    col3W = Math.min(Math.max(130, rawCol3Candidate), remAfter12);
    if (col3W < 90) {
      col3W = 0;
    } else {
      flowLayout = computeStepColumnAssignments({
        steps: snapshot.steps,
        autoFlowColumns: autoFlow,
        overflowMode,
        activeStepIdx: snapshot.activeStepIdx,
        activeStepTextRevealed: snapshot.activeStepTextRevealed ?? true,
        wsWidth: wsSize.w,
        wsHeight: wsSize.h,
        col1Width: col1W,
        col2Width: col2W,
        col3CandidateWidth: col3W,
        stepFontSize: snapshot.stepFontSize ?? 14,
        textFocusZoom: snapshot.textFocusZoom ?? 100,
        showMarginTimers: snapshot.showMarginTimers,
        showStepNumbers,
        fontFamily: activeTextFontFamily,
        showQuestionBox: effectiveShowQuestionBox,
        qCardRect: qr,
        headerOffsetPx: 0,
        textScale: stageTextScale
      });
      if (!flowLayout.needsCol3) {
        col3W = 0;
      }
    }
  }

  const resolvedCols = flowLayout.assignments;

  const stepsWithIdx = snapshot.steps.map((s, idx) => ({ ...s, globalIdx: idx }));
  const pinnedSteps = flowLayout.pinnedIndices.map(idx => stepsWithIdx[idx]).filter(Boolean);
  const col1Steps = stepsWithIdx.filter(s => resolvedCols[s.globalIdx] === 'col1');
  const col2Steps = stepsWithIdx.filter(s => resolvedCols[s.globalIdx] === 'col2');
  const col3Steps = stepsWithIdx.filter(s => resolvedCols[s.globalIdx] === 'col3');

  const focusScale = snapshot.textFocusZoom / 100;
  const isFocusMode = snapshot.textFocusZoom > 102;

  const renderStageStep = (s: typeof stepsWithIdx[number]) => {
    const idx = s.globalIdx;
    if (idx > snapshot.activeStepIdx) return null;
    const isCurrent = idx === snapshot.activeStepIdx;
    if (isCurrent && snapshot.activeStepTextRevealed === false) return null;
    const boxKind = resolveStepNeonBox(s.text, s.boxStyle, snapshot.showNeonBoxes);
    const isLight = themePalette.isLight;
    const stepBoxVis = resolveStepBoxVisuals(boxKind, isCurrent, isLight, snapshot.boardAppearance);

    const stepFontRaw =
      typeof s.customFontSize === 'number' && Number.isFinite(s.customFontSize) && s.customFontSize >= 10
        ? Math.min(48, Math.max(10, s.customFontSize))
        : snapshot.stepFontSize ?? 14;
    const baseFontPx = stepFontRaw * stageTextScale;
    const cappedCurrentPx = flowLayout.maxFocusFontByStep[idx] ?? baseFontPx * focusScale;
    const activeFontPx = isCurrent ? cappedCurrentPx : baseFontPx;
    const stepNumPx = Math.round(11 * stageTextScale);
    const timerPx = Math.round(10 * stageTextScale);

    return (
      <div
        key={`${s.id}-${idx}`}
        ref={isCurrent ? activeStepRef : undefined}
        style={{
          opacity: isCurrent ? 1 : isFocusMode ? Math.max(0.38, 1 - (focusScale - 1) * 0.72) : 0.94,
          transformOrigin: 'top left',
          backgroundColor: stepBoxVis.fillCol,
          borderColor: stepBoxVis.strokeCol,
          boxShadow: stepBoxVis.boxShadow
        }}
        className={`flex items-start gap-2 rounded-lg px-2.5 py-2 border transition-[opacity,background-color,border-color,box-shadow] duration-300 ease-out origin-top-left ${
          isCurrent ? 'animate-step-emerge' : ''
        } ${isLight ? 'text-slate-900' : ''}`}
      >
        {showStepNumbers && (
          <span
            style={{ fontSize: `${stepNumPx}px` }}
            className={`font-mono tabular-nums font-bold mt-1 shrink-0 min-w-[1.6em] ${
              isLight ? 'text-sky-700' : 'text-cyan-400'
            }`}
          >
            {idx + 1}.
          </span>
        )}
        {snapshot.showMarginTimers && (
          <span
            style={{ fontSize: `${timerPx}px` }}
            className={`font-mono tabular-nums border px-1.5 py-0.5 rounded shrink-0 mt-1 ${
              isLight
                ? 'text-emerald-800 bg-emerald-100 border-emerald-400'
                : 'text-emerald-300 bg-emerald-950/80 border-emerald-700/70'
            }`}
          >
            +{s.holdSecs}s
          </span>
        )}
        <div
          className="flex-1 min-w-0 leading-relaxed transition-[font-size] duration-300 ease-out"
          style={{ fontSize: `${activeFontPx}px` }}
        >
          <FormattedMathText
            text={s.text}
            highlightColor={s.highlightColor}
            className={
              isLight
                ? isCurrent
                  ? 'text-slate-950 font-medium'
                  : 'text-slate-800'
                : isCurrent
                  ? 'text-white font-medium'
                  : 'text-slate-100'
            }
          />
        </div>
      </div>
    );
  };

  const renderStageStepGroups = (colSteps: typeof stepsWithIdx) => {
    const nodes: React.ReactNode[] = [];
    let i = 0;
    const headerFontPx = Math.max(9, Math.round(10 * stageTextScale));
    const subFontPx = Math.max(8, Math.round(9 * stageTextScale));
    while (i < colSteps.length) {
      const st = colSteps[i];
      if (flowLayout.openSimplificationStepSet.has(st.globalIdx)) {
        const group: typeof stepsWithIdx = [];
        while (i < colSteps.length && flowLayout.openSimplificationStepSet.has(colSteps[i].globalIdx)) {
          group.push(colSteps[i]);
          i++;
        }
        nodes.push(
          <div
            key={`stage-curtain-${group[0].globalIdx}`}
            className={`rounded-lg border overflow-hidden flex flex-col gap-1 p-1.5 animate-step-emerge origin-top-left ${
              themePalette.isLight
                ? 'border-violet-400/60 bg-violet-100/70 shadow-[0_2px_10px_rgba(124,58,237,0.12)]'
                : 'border-violet-400/55 bg-violet-950/25 shadow-[0_0_14px_rgba(167,139,250,0.16)]'
            }`}
          >
            <div
              className={`flex items-center justify-between px-1.5 py-0.5 font-bold tracking-wider uppercase border-b ${
                themePalette.isLight
                  ? 'text-violet-800 border-violet-300/80'
                  : 'text-violet-300 border-violet-400/30'
              }`}
            >
              <span style={{ fontSize: `${headerFontPx}px` }} className="flex items-center gap-1">
                <ChevronDown
                  className={`w-3 h-3 shrink-0 ${themePalette.isLight ? 'text-violet-700' : 'text-violet-300'}`}
                />
                <span>Simplification</span>
              </span>
              <span
                style={{ fontSize: `${subFontPx}px` }}
                className={`font-mono ${themePalette.isLight ? 'text-violet-700/80' : 'text-violet-300/75'}`}
              >
                curtain lifts after result
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              {group.map(renderStageStep)}
            </div>
          </div>
        );
      } else {
        nodes.push(renderStageStep(st));
        i++;
      }
    }
    return nodes;
  };

  return (
    <div
      style={{
        backgroundColor: themePalette.frameBg,
        backgroundImage: themePalette.frameGradient,
        borderColor: themePalette.frameDark,
        boxShadow: `inset 0 1px 0 ${themePalette.frameLight}, inset 0 -2px 5px ${themePalette.frameDark}`
      }}
      className="h-screen w-screen p-[10px] overflow-hidden select-none flex flex-col border-[3px] transition-colors duration-300"
    >
      {/* Continuous Classroom Board Frame Surrounding All Columns */}
      <div
        style={{
          backgroundColor: themePalette.wsBg,
          backgroundImage: themePalette.wsRadial,
          borderColor: themePalette.frameInnerLip,
          boxShadow: 'inset 0 2px 12px rgba(0, 0, 0, 0.45)'
        }}
        className={`relative flex-1 w-full h-full flex flex-col overflow-hidden border-2 rounded-[3px] transition-colors duration-300 ${
          themePalette.isLight ? 'board-light' : ''
        }`}
      >
        <div
          ref={workspaceRef}
          style={{ fontFamily: activeTextFontFamily }}
          className="relative flex-1 flex w-full min-w-0 overflow-hidden"
        >
          <canvas
            ref={gridCanvasRef}
            className="absolute inset-0 pointer-events-none z-10 w-full h-full"
          />

          {/* Floating Neon Question Card (Synced position, size, auto-hide & phrase highlight) */}
          {effectiveShowQuestionBox && (() => {
            const qr = snapshot.qCardRect || { x: 0.015, y: 0.015, w: 0.96, h: 0.085 };
            const qFont = Math.round((snapshot.qCardFontSize || 14) * stageTextScale);
            const hlPhrase = (snapshot.steps[snapshot.activeStepIdx]?.questionHighlight || '').trim();
            let qNodes: React.ReactNode = snapshot.title;
            if (hlPhrase) {
              const escaped = hlPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              const parts = snapshot.title.split(new RegExp(`(${escaped})`, 'gi'));
              qNodes = parts.map((pt, pIdx) =>
                pt.toLowerCase() === hlPhrase.toLowerCase() ? (
                  <span
                    key={pIdx}
                    className={`px-1.5 py-0.5 rounded ring-1 ${
                      themePalette.isLight
                        ? 'bg-rose-200/80 text-rose-900 ring-rose-500/70 shadow-sm'
                        : 'bg-rose-500/25 text-rose-200 ring-rose-400/65 shadow-[0_0_12px_rgba(244,63,94,0.38)]'
                    }`}
                  >
                    {pt}
                  </span>
                ) : (
                  <React.Fragment key={pIdx}>{pt}</React.Fragment>
                )
              );
            }
            return (
              <div
                style={{
                  left: `${qr.x * 100}%`,
                  top: `${qr.y * 100}%`,
                  width: `${qr.w * 100}%`,
                  height: `${qr.h * 100}%`,
                  backgroundColor: themePalette.qCardBg,
                  borderColor: themePalette.qCardBorder
                }}
                className="pointer-events-none absolute z-[25] rounded-lg border backdrop-blur-sm px-3.5 py-2 shadow-[0_0_18px_rgba(34,211,238,0.18)] flex items-start overflow-hidden"
              >
                <span
                  style={{ fontSize: `${qFont}px` }}
                  className={`flex-1 min-w-0 font-semibold leading-snug whitespace-normal break-words overflow-hidden ${
                    themePalette.isLight ? 'text-slate-900' : 'text-slate-50'
                  }`}
                >
                  {qNodes}
                </span>
              </div>
            );
          })()}

          {/* Boundary-Guarded Cascading Steps (Conveyor Shift 2->1 / Auto-Scroll / Col 3) */}
          <div className="flex h-full min-w-0 shrink-0 relative z-20">
            {col1W > 0 && (
              <section
                style={{ width: col1W, backgroundColor: themePalette.colBg }}
                className="flex flex-col h-full min-w-0 shrink-0 overflow-hidden"
              >
                <div
                  style={{ paddingTop: flowLayout.colTopPads.col1, paddingBottom: Math.round(14 * stageTextScale) }}
                  className="flex-1 overflow-y-auto px-3 flex flex-col gap-2"
                >
                  {pinnedSteps.length > 0 && (() => {
                    const pinnedBoxVis = resolveStepBoxVisuals('amber', false, themePalette.isLight, snapshot.boardAppearance);
                    return (
                      <div
                        style={{
                          backgroundColor: pinnedBoxVis.fillCol,
                          borderColor: pinnedBoxVis.strokeCol,
                          boxShadow: pinnedBoxVis.boxShadow
                        }}
                        className="rounded-lg border px-2.5 py-1.5 flex flex-col gap-1 shrink-0"
                      >
                        {pinnedSteps.map(ps => (
                          <div
                            key={`stage-pin-${ps.id}-${ps.globalIdx}`}
                            className={`flex items-start gap-1.5 leading-snug ${
                              themePalette.isLight ? 'text-amber-950 font-medium' : 'text-amber-50'
                            }`}
                            style={{
                              fontSize: `${
                                typeof ps.customFontSize === 'number' &&
                                Number.isFinite(ps.customFontSize) &&
                                ps.customFontSize >= 10
                                  ? Math.round(Math.min(48, Math.max(10, ps.customFontSize)) * stageTextScale)
                                  : Math.max(
                                      11 * stageTextScale,
                                      Math.round((snapshot.stepFontSize ?? 14) * stageTextScale * 0.92)
                                    )
                              }px`
                            }}
                          >
                            {showStepNumbers && (
                              <span
                                style={{ fontSize: `${Math.max(9, Math.round(10 * stageTextScale))}px` }}
                                className={`font-mono font-bold mt-0.5 shrink-0 ${
                                  themePalette.isLight ? 'text-amber-700' : 'text-amber-300'
                                }`}
                              >
                                {ps.globalIdx + 1}.
                              </span>
                            )}
                            <div className="flex-1 min-w-0">
                              <FormattedMathText text={ps.text} highlightColor={ps.highlightColor} />
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                  {renderStageStepGroups(col1Steps)}
                </div>
              </section>
            )}
            {col1W > 0 && col2W > 0 && (
              <div
                style={{ backgroundColor: themePalette.dividerBg, borderColor: themePalette.dividerBorder }}
                className="w-[6px] h-full border-x shrink-0"
              />
            )}
            {col2W > 0 && (
              <section
                style={{ width: col2W, backgroundColor: themePalette.colBg }}
                className="flex flex-col h-full min-w-0 shrink-0 overflow-hidden"
              >
                <div
                  style={{ paddingTop: flowLayout.colTopPads.col2, paddingBottom: Math.round(14 * stageTextScale) }}
                  className="flex-1 overflow-y-auto px-3 flex flex-col gap-2"
                >
                  {renderStageStepGroups(col2Steps)}
                </div>
              </section>
            )}
            {(col1W > 0 || col2W > 0) && col3W > 0 && (
              <div
                style={{ backgroundColor: themePalette.dividerBg, borderColor: themePalette.dividerBorder }}
                className="w-[6px] h-full border-x shrink-0"
              />
            )}
            {col3W > 0 && (
              <section
                style={{ width: col3W, backgroundColor: themePalette.colBg }}
                className="flex flex-col h-full min-w-0 shrink-0 overflow-hidden"
              >
                <div
                  style={{ paddingTop: flowLayout.colTopPads.col3, paddingBottom: Math.round(14 * stageTextScale) }}
                  className="flex-1 overflow-y-auto px-3 flex flex-col gap-2"
                >
                  {renderStageStepGroups(col3Steps)}
                </div>
              </section>
            )}
            {(col1W > 0 || col2W > 0 || col3W > 0) && (
              <div
                style={{ backgroundColor: themePalette.dividerBg, borderColor: themePalette.dividerBorder }}
                className="w-[8px] h-full border-x flex items-center justify-center shrink-0"
              >
                <div className="w-[3px] h-14 rounded-full bg-slate-500/80" />
              </div>
            )}
          </div>

          {/* RHS Animation / Diagram Column Slot (Framed by Left Divider & Terminal Right Divider) */}
          <div ref={canvasBoxRef} className="flex-1 min-w-0 h-full relative">
            {snapshot.showFigHud && !snapshot.isRecording && (
              <div
                style={{
                  top:
                    effectiveShowQuestionBox && (snapshot.qCardRect?.y ?? 0.015) < 0.14
                      ? Math.max(
                          12,
                          Math.round(
                            ((snapshot.qCardRect?.y ?? 0.015) + (snapshot.qCardRect?.h ?? 0.085) + 0.015) * wsSize.h
                          )
                        )
                      : 12,
                  fontSize: `${Math.round(12 * Math.min(stageTextScale, 1.8))}px`
                }}
                className="absolute right-3 z-20 bg-slate-900/90 border border-sky-500/50 rounded-md px-2.5 py-1 font-mono tabular-nums text-slate-200 flex items-center gap-2"
              >
                <span className="text-sky-300 font-bold">
                  Step {snapshot.activeStepIdx + 1}/{snapshot.steps.length}
                </span>
                {snapshot.figZoom !== 1 && (
                  <>
                    <span className="text-slate-600">/</span>
                    <span className="text-amber-300">{Math.round(snapshot.figZoom * 100)}%</span>
                  </>
                )}
              </div>
            )}
            <img
              src={SCHOLA_LOJES_LOGO_DATA_URI}
              alt="Schola Lojes"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute bottom-3 right-3 h-11 w-auto opacity-70 animate-neon-breathing select-none"
              style={
                themePalette.isLight
                  ? { mixBlendMode: 'multiply', filter: 'invert(1) hue-rotate(180deg)' }
                  : { mixBlendMode: 'screen' }
              }
            />
          </div>

          {/* Matching Terminal Side Divider on Right Edge of Animation Column */}
          <div
            style={{ backgroundColor: themePalette.dividerBg, borderColor: themePalette.dividerBorder }}
            className="w-[8px] h-full border-x flex items-center justify-center shrink-0 z-20"
          >
            <div className="w-[3px] h-14 rounded-full bg-slate-600/90" />
          </div>

          {/* Floating Ephemeral Callout Box (Synced position, zoom scale & group stacking) */}
          {flowLayout.activeCalloutIndices.length > 0 &&
            flowLayout.calloutAnchor &&
            (() => {
              const wsW = wsSize.w || 1280;
              const wsH = wsSize.h || 720;
              const anchor = flowLayout.calloutAnchor;
              const maxCalloutW = Math.min(Math.round(520 * stageTextScale), Math.max(240, Math.round(wsW * 0.42)));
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
              const offX = (snapshot.calloutPosRatio?.x || 0) * wsW;
              const offY = (snapshot.calloutPosRatio?.y || 0) * wsH;
              const leftPx = Math.max(8, Math.min(wsW - 140, baseX + offX));
              const topPx = Math.max(8, Math.min(wsH - 100, baseY + offY));
              const calloutFontPx = Math.round((snapshot.stepFontSize ?? 14) * stageTextScale * (isKalamPreset ? 1.12 : 1.04));
              const floatVis = resolveFloatBoxVisuals(themePalette, snapshot.boardAppearance);

              return (
                <div
                  key={`stage-callout-grp-${flowLayout.activeCalloutIndices[0]}`}
                  style={{
                    left: leftPx,
                    top: topPx,
                    maxWidth: maxCalloutW,
                    transform: `scale(${snapshot.calloutScale ?? 1})`,
                    transformOrigin: 'top left',
                    fontFamily: activeTextFontFamily,
                    backgroundColor: floatVis.backgroundColor,
                    borderColor: floatVis.borderColor,
                    boxShadow: floatVis.boxShadow
                  }}
                  className={`pointer-events-none absolute z-[32] rounded-xl ${
                    floatVis.backdropBlur ? 'backdrop-blur-md' : ''
                  } ${
                    floatVis.hasBorder ? 'border' : ''
                  } px-4 py-2.5 flex flex-col gap-1.5 animate-step-emerge origin-top-left`}
                >
                  {flowLayout.activeCalloutIndices.map(cIdx => {
                    const cStep = snapshot.steps[cIdx];
                    if (!cStep) return null;
                    const isCur = cIdx === snapshot.activeStepIdx;
                    const lineFontPx =
                      typeof cStep.customFontSize === 'number' &&
                      Number.isFinite(cStep.customFontSize) &&
                      cStep.customFontSize >= 10
                        ? Math.round(Math.min(48, Math.max(10, cStep.customFontSize)) * stageTextScale)
                        : calloutFontPx;
                    return (
                      <div
                        key={`stage-callout-step-${cStep.id}-${cIdx}`}
                        style={{
                          fontSize: `${lineFontPx}px`,
                          opacity: isCur ? 1 : 0.82
                        }}
                        className={`flex items-start gap-2 leading-relaxed transition-opacity duration-300 ${
                          themePalette.isLight
                            ? isCur
                              ? 'text-slate-950 font-semibold animate-step-emerge'
                              : 'text-slate-700'
                            : isCur
                              ? 'text-white font-semibold animate-step-emerge'
                              : 'text-slate-200'
                        }`}
                      >
                        {showStepNumbers && (
                          <span
                            style={{ fontSize: `${Math.round(11 * stageTextScale)}px` }}
                            className={`font-mono font-bold mt-1 shrink-0 ${
                              themePalette.isLight ? 'text-sky-700' : 'text-cyan-400'
                            }`}
                          >
                            {cIdx + 1}.
                          </span>
                        )}
                        {snapshot.showMarginTimers && (
                          <span
                            style={{ fontSize: `${Math.round(10 * stageTextScale)}px` }}
                            className={`font-mono tabular-nums border px-1 py-0.5 rounded shrink-0 mt-1 ${
                              themePalette.isLight
                                ? 'text-emerald-800 bg-emerald-100 border-emerald-400'
                                : 'text-emerald-300 bg-emerald-950/80 border-emerald-700/70'
                            }`}
                          >
                            +{cStep.holdSecs}s
                          </span>
                        )}
                        <div className="flex-1 min-w-0">
                          <FormattedMathText
                            text={cStep.text}
                            highlightColor={cStep.highlightColor}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}

          {/* Top-Layer Workspace-Wide Animation Canvas (glides freely over Col 1, Col 2 & Col 3 without clipping) */}
          <canvas
            ref={diagramCanvasRef}
            style={
              themePalette.isLight
                ? { filter: 'invert(1) hue-rotate(180deg) contrast(1.08)' }
                : undefined
            }
            className="absolute inset-0 pointer-events-none z-[28] w-full h-full"
          />

          {/* Synced Normalized Optics Layer */}
          <canvas
            ref={annCanvasRef}
            className="absolute inset-0 pointer-events-none z-30 w-full h-full"
          />

          {/* Synced Draggable Text Labels */}
          {snapshot.textLabels.map(lbl => (
            <div
              key={lbl.id}
              style={{
                left: lbl.x * wsSize.w,
                top: lbl.y * wsSize.h,
                color: lbl.color || '#fde047',
                fontSize: `${Math.round(18 * stageTextScale)}px`,
                transform: 'translate(-50%, -50%)',
                textShadow: '0 0 6px #000'
              }}
              className="absolute z-40 font-bold px-2.5 py-0.5 rounded border border-slate-500/45 bg-slate-950/75 shadow-md pointer-events-none"
            >
              {lbl.text}
            </div>
          ))}
        </div>

        {/* Auto-fading Corner Fullscreen Trigger (Zero-chrome when mouse is idle) */}
        <button
          onClick={toggleFullscreen}
          className="absolute top-2.5 right-2.5 z-50 px-2.5 py-1.5 rounded-md bg-slate-900/80 hover:bg-sky-600 border border-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1.5 opacity-0 hover:opacity-100 focus:opacity-100 transition-opacity"
          title="Toggle Fullscreen (F)"
        >
          {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
          <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen (F)'}</span>
          {!isConnected && <span className="text-amber-300">· Synced</span>}
        </button>
      </div>
    </div>
  );
};
