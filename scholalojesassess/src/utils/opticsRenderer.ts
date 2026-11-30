/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DisappearingStroke,
  LaserArrow,
  LaserRayGroup,
  LaserRenderStyle,
  PlacedPoint,
  PlacedShape,
  RulerMeasurement,
  SonarPing,
  StudioToolId
} from '../types';

export interface ShapeDraftConfig {
  radius: number;
  width: number;
  height: number;
  angle: number;
  rotation: number;
  flipH: boolean;
  isSolid: boolean;
}

export interface RayHandleHighlight {
  groupId: string;
  target: 'origin' | number;
}

export interface OpticsRenderParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  now: number;
  diagramCanvas: HTMLCanvasElement | null;
  diagramOffsetX: number; // canvasBox.left relative to workspace.left
  diagramOffsetY: number;
  skipClear?: boolean;
  activeStepIdx?: number;
  activeTool: StudioToolId;
  isLocked: boolean;
  laserColor: string;
  laserStyle: LaserRenderStyle;
  showLaserDot: boolean;
  fireContinuousRays: boolean;
  mousePos: { x: number; y: number };
  spotlightRadius: number;
  shapeConfig: ShapeDraftConfig;
  placedShapes: PlacedShape[];
  placedPoints: PlacedPoint[];
  laserRays: LaserRayGroup[];
  selectedRayGroupId?: string | null;
  hoveredRayHandle?: RayHandleHighlight | null;
  snapTarget?: { x: number; y: number } | null;
  activeChainOrigin: { x: number; y: number } | null;
  activeChainPoints: { x: number; y: number }[];
  arrows: LaserArrow[];
  draftArrow: LaserArrow | null;
  rulers: RulerMeasurement[];
  draftRuler: RulerMeasurement | null;
  sonarPings: SonarPing[];
  disappearingStrokes: DisappearingStroke[];
  permanentStrokes: DisappearingStroke[];
  activeStroke: DisappearingStroke | null;
}

function drawShapePath(
  ctx: CanvasRenderingContext2D,
  type: PlacedShape['type'],
  x: number,
  y: number,
  radius: number,
  w: number,
  h: number,
  angleDeg: number,
  rotationDeg: number,
  flipH: boolean,
  isSolid: boolean,
  color: string,
  isPreview: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  if (rotationDeg) ctx.rotate((rotationDeg * Math.PI) / 180);
  if (flipH) ctx.scale(-1, 1);

  ctx.strokeStyle = color || '#38bdf8';
  ctx.lineWidth = isPreview ? 2 : 2.5;
  ctx.fillStyle = isSolid ? `${color}38` : isPreview ? `${color}18` : 'transparent';
  if (isPreview) ctx.setLineDash([6, 4]);

  if (type === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    if (isSolid || isPreview) ctx.fill();
    ctx.stroke();
  } else if (type === 'rectangle') {
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2, w, h);
    if (isSolid || isPreview) ctx.fill();
    ctx.stroke();
  } else if (type === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    ctx.lineTo(radius * 0.866, radius * 0.5);
    ctx.lineTo(-radius * 0.866, radius * 0.5);
    ctx.closePath();
    if (isSolid || isPreview) ctx.fill();
    ctx.stroke();
  } else if (type === 'sector') {
    const rad = (angleDeg * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, -rad / 2, rad / 2);
    ctx.closePath();
    if (isSolid || isPreview) ctx.fill();
    ctx.stroke();
  } else if (type === 'arc') {
    const rad = (angleDeg * Math.PI) / 180;
    ctx.beginPath();
    ctx.arc(0, 0, radius, -rad / 2, rad / 2);
    if (isSolid) {
      ctx.fillStyle = `${color}22`;
      ctx.fill();
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.48);
  ctx.lineTo(-size * 0.72, 0);
  ctx.lineTo(-size, size * 0.48);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawStyledRaySegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  renderStyle: LaserRenderStyle,
  isDottedMode: boolean,
  pulsePhase: number,
  animatePhoton: boolean,
  reversePhoton: boolean
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const angle = Math.atan2(dy, dx);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = renderStyle === 'glow' ? 16 : 8;

  if (isDottedMode || renderStyle === 'dots') {
    ctx.setLineDash([5, 6]);
    ctx.lineDashOffset = -(pulsePhase * 22);
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (renderStyle === 'double') {
    const nx = -Math.sin(angle) * 2.5;
    const ny = Math.cos(angle) * 2.5;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x1 + nx, y1 + ny);
    ctx.lineTo(x2 + nx, y2 + ny);
    ctx.moveTo(x1 - nx, y1 - ny);
    ctx.lineTo(x2 - nx, y2 - ny);
    ctx.stroke();
  } else {
    ctx.lineWidth = renderStyle === 'glow' ? 3.5 : 2.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  if (renderStyle === 'arrow') {
    drawArrowHead(ctx, x2, y2, angle, 11, color);
  }

  if (animatePhoton) {
    const t = reversePhoton ? 1 - pulsePhase : pulsePhase;
    const px = x1 + dx * t;
    const py = y1 + dy * t;
    ctx.beginPath();
    ctx.arc(px, py, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 10;
    ctx.fill();
  }

  ctx.restore();
}

function drawRulerMeasurement(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  isDraft: boolean
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const distPx = Math.hypot(dx, dy);
  if (distPx < 4) return;

  const distCm = (distPx / 30).toFixed(1);
  const angle = Math.atan2(dy, dx);
  const perp = angle + Math.PI / 2;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = color;
  ctx.shadowBlur = isDraft ? 12 : 7;
  ctx.stroke();

  const capLen = 9;
  [{ x: x1, y: y1 }, { x: x2, y: y2 }].forEach(pt => {
    ctx.beginPath();
    ctx.moveTo(pt.x + Math.cos(perp) * capLen, pt.y + Math.sin(perp) * capLen);
    ctx.lineTo(pt.x - Math.cos(perp) * capLen, pt.y - Math.sin(perp) * capLen);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  });

  const numSteps = Math.floor(distPx / 10);
  for (let i = 1; i <= numSteps; i++) {
    const stepDist = i * 10;
    if (stepDist >= distPx - 4) break;
    const isMajor = i % 3 === 0;
    const tLen = isMajor ? 6.5 : 3.5;
    const px = x1 + Math.cos(angle) * stepDist;
    const py = y1 + Math.sin(angle) * stepDist;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(perp) * tLen, py + Math.sin(perp) * tLen);
    ctx.strokeStyle = isMajor ? '#ffffff' : color;
    ctx.lineWidth = isMajor ? 1.5 : 1;
    ctx.stroke();
  }

  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const label = `d = ${distCm} cm (${Math.round(distPx)}px)`;
  ctx.font = 'bold 11px monospace';
  const tw = ctx.measureText(label).width;
  const boxW = tw + 16;
  const boxH = 22;
  const bx = mx + Math.cos(perp) * 20;
  const by = my + Math.sin(perp) * 20;

  ctx.save();
  ctx.translate(bx, by);
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 4);
  else ctx.rect(-boxW / 2, -boxH / 2, boxW, boxH);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  ctx.restore();

  ctx.restore();
}

export function renderOpticsLayer(params: OpticsRenderParams): void {
  const {
    ctx,
    width,
    height,
    now,
    diagramCanvas,
    diagramOffsetX,
    diagramOffsetY,
    skipClear = false,
    activeStepIdx = 0,
    activeTool,
    isLocked,
    laserColor,
    laserStyle,
    showLaserDot,
    fireContinuousRays,
    mousePos,
    spotlightRadius,
    shapeConfig,
    placedShapes,
    placedPoints,
    laserRays,
    selectedRayGroupId,
    hoveredRayHandle,
    snapTarget,
    activeChainOrigin,
    activeChainPoints,
    arrows,
    draftArrow,
    rulers,
    draftRuler,
    sonarPings,
    disappearingStrokes,
    permanentStrokes,
    activeStroke
  } = params;

  if (width <= 0 || height <= 0) return;
  if (!skipClear) {
    ctx.clearRect(0, 0, width, height);
  }

  // Strict 4-Border Containment Clip: nothing ever escapes workspace borders
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();

  const pulseSpeed = fireContinuousRays ? 280 : 520;
  const pulsePhase = (now / pulseSpeed) % 1;

  // 1. Placed Shapes
  placedShapes.forEach(shape => {
    drawShapePath(
      ctx,
      shape.type,
      shape.x,
      shape.y,
      shape.radius,
      shape.width,
      shape.height,
      shape.angle,
      shape.rotation,
      Boolean(shape.flipH),
      shape.isSolid,
      shape.color || laserColor,
      false
    );
  });

  // Live Ghost Preview for Shape Tools
  if (!isLocked && activeTool.startsWith('shape_')) {
    const shapeType = activeTool.replace('shape_', '') as PlacedShape['type'];
    drawShapePath(
      ctx,
      shapeType,
      mousePos.x,
      mousePos.y,
      shapeConfig.radius,
      shapeConfig.width,
      shapeConfig.height,
      shapeConfig.angle,
      shapeConfig.rotation,
      shapeConfig.flipH,
      shapeConfig.isSolid,
      laserColor,
      true
    );
  }

  // 2. Smart Laser Ray Groups (session-isolated + step-linked filtering + draggable handles)
  const visibleRayGroups = laserRays.filter(
    g => g.linkedStepIdx === undefined || g.linkedStepIdx === null || g.linkedStepIdx === activeStepIdx
  );

  visibleRayGroups.forEach(group => {
    const style = group.renderStyle || laserStyle;
    const isDotted = group.mode === 'dotted';
    const isSelected = selectedRayGroupId === group.id;

    if (group.mode === 'chain') {
      const allPts = [group.origin, ...group.points];
      for (let i = 0; i < allPts.length - 1; i++) {
        drawStyledRaySegment(
          ctx,
          allPts[i].x,
          allPts[i].y,
          allPts[i + 1].x,
          allPts[i + 1].y,
          group.color,
          style,
          false,
          pulsePhase,
          true,
          false
        );
      }
      allPts.forEach((pt, idx) => {
        const isHandleHot =
          hoveredRayHandle?.groupId === group.id &&
          ((idx === 0 && hoveredRayHandle.target === 'origin') || hoveredRayHandle.target === idx - 1);
        ctx.save();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isHandleHot || isSelected ? 6.5 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = idx === 0 ? '#10b981' : group.color;
        ctx.fill();
        ctx.strokeStyle = isHandleHot ? '#fde047' : '#ffffff';
        ctx.lineWidth = isHandleHot ? 2.4 : 1.4;
        ctx.stroke();
        ctx.restore();
      });
    } else {
      // converge, diverge, beam, dotted
      const isOriginHot = hoveredRayHandle?.groupId === group.id && hoveredRayHandle.target === 'origin';
      ctx.save();
      if (isSelected || isOriginHot) {
        ctx.beginPath();
        ctx.arc(group.origin.x, group.origin.y, 10, 0, Math.PI * 2);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.beginPath();
      ctx.arc(group.origin.x, group.origin.y, isOriginHot ? 7 : 5.2, 0, Math.PI * 2);
      ctx.fillStyle = group.mode === 'converge' ? '#38bdf8' : '#10b981';
      ctx.fill();
      ctx.strokeStyle = isOriginHot ? '#fde047' : '#ffffff';
      ctx.lineWidth = isOriginHot ? 2.2 : 1.3;
      ctx.stroke();
      ctx.restore();

      group.points.forEach((pt, ptIdx) => {
        if (group.mode === 'converge') {
          drawStyledRaySegment(
            ctx,
            pt.x,
            pt.y,
            group.origin.x,
            group.origin.y,
            group.color,
            style,
            isDotted,
            pulsePhase,
            true,
            false
          );
        } else {
          drawStyledRaySegment(
            ctx,
            group.origin.x,
            group.origin.y,
            pt.x,
            pt.y,
            group.color,
            style,
            isDotted,
            pulsePhase,
            true,
            false
          );
        }

        // Draw subtle draggable endpoint handle when using Pointer tool or selected
        const isPtHot = hoveredRayHandle?.groupId === group.id && hoveredRayHandle.target === ptIdx;
        if (!isLocked && (activeTool === 'pointer' || isSelected || isPtHot)) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isPtHot ? 6.5 : 4.2, 0, Math.PI * 2);
          ctx.fillStyle = isPtHot ? '#fde047' : '#0f172a';
          ctx.fill();
          ctx.strokeStyle = isPtHot ? '#ffffff' : group.color;
          ctx.lineWidth = isPtHot ? 2 : 1.5;
          ctx.stroke();
          ctx.restore();
        }
      });
    }

    // Subtle step badge next to step-linked ray groups
    if (group.linkedStepIdx !== undefined && group.linkedStepIdx !== null && !isLocked && activeTool === 'pointer') {
      ctx.save();
      ctx.font = 'bold 9px monospace';
      const badge = `S${group.linkedStepIdx + 1}`;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(group.origin.x + 8, group.origin.y - 16, 22, 13, 3);
      else ctx.rect(group.origin.x + 8, group.origin.y - 16, 22, 13);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, group.origin.x + 19, group.origin.y - 9);
      ctx.restore();
    }
  });

  // Active in-progress Ray/Chain anchor feedback
  if (activeChainOrigin) {
    const chainPts = [activeChainOrigin, ...activeChainPoints];
    for (let i = 0; i < chainPts.length - 1; i++) {
      drawStyledRaySegment(
        ctx,
        chainPts[i].x,
        chainPts[i].y,
        chainPts[i + 1].x,
        chainPts[i + 1].y,
        laserColor,
        laserStyle,
        activeTool === 'laserDotted',
        pulsePhase,
        true,
        false
      );
    }
    const lastPt = chainPts[chainPts.length - 1];
    const previewTarget = snapTarget || mousePos;
    if (!isLocked && ['laserBeam', 'laserDotted', 'laserChain', 'converge', 'diverge'].includes(activeTool)) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = `${laserColor}99`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (activeTool === 'converge' || activeTool === 'diverge') {
        ctx.moveTo(activeChainOrigin.x, activeChainOrigin.y);
      } else {
        ctx.moveTo(lastPt.x, lastPt.y);
      }
      ctx.lineTo(previewTarget.x, previewTarget.y);
      ctx.stroke();
      ctx.restore();
    }
    chainPts.forEach((pt, idx) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = idx === 0 ? '#10b981' : laserColor;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    });
  }

  // Magnetic Vertex Snap Ring
  if (!isLocked && snapTarget) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(snapTarget.x, snapTarget.y, 11, 0, Math.PI * 2);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.restore();
  }

  // Continuous Fire Burst Effect when toggle is active
  if (fireContinuousRays) {
    const burstOrigins: { x: number; y: number }[] = [];
    if (visibleRayGroups.length > 0) {
      visibleRayGroups.forEach(r => burstOrigins.push(r.origin));
    } else if (diagramCanvas && diagramCanvas.width > 0) {
      burstOrigins.push({
        x: diagramOffsetX + diagramCanvas.clientWidth / 2,
        y: diagramOffsetY + diagramCanvas.clientHeight / 2
      });
    }
    burstOrigins.forEach(origin => {
      const rayCount = 8;
      const maxLen = 110;
      const p = (now / 420) % 1;
      for (let i = 0; i < rayCount; i++) {
        const ang = (i * Math.PI * 2) / rayCount + now * 0.0008;
        const rx = origin.x + Math.cos(ang) * maxLen * p;
        const ry = origin.y + Math.sin(ang) * maxLen * p;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(
          origin.x + Math.cos(ang) * maxLen * Math.max(0, p - 0.35),
          origin.y + Math.sin(ang) * maxLen * Math.max(0, p - 0.35)
        );
        ctx.lineTo(rx, ry);
        ctx.strokeStyle = laserColor;
        ctx.lineWidth = 2.2;
        ctx.shadowColor = laserColor;
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.restore();
      }
    });
  }

  // 3. Laser Arrows (Single Short/Long & Double-Ended)
  const drawArrowItem = (arr: LaserArrow) => {
    const c = arr.color || laserColor;
    const dx = arr.x2 - arr.x1;
    const dy = arr.y2 - arr.y1;
    const len = Math.hypot(dx, dy);
    if (len < 3) return;
    const ang = Math.atan2(dy, dx);

    ctx.save();
    ctx.strokeStyle = c;
    ctx.lineWidth = 2.8;
    ctx.shadowColor = c;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(arr.x1, arr.y1);
    ctx.lineTo(arr.x2, arr.y2);
    ctx.stroke();

    drawArrowHead(ctx, arr.x2, arr.y2, ang, 12, c);
    if (arr.type === 'double') {
      drawArrowHead(ctx, arr.x1, arr.y1, ang + Math.PI, 12, c);
    }
    ctx.restore();
  };

  arrows.forEach(drawArrowItem);
  if (draftArrow) drawArrowItem(draftArrow);

  // 4. Placed Point Markers (O, A, B, C...) with subtle label border
  placedPoints.forEach(pt => {
    const c = pt.color || '#38bdf8';
    ctx.save();
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.shadowColor = c;
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
    const tw = ctx.measureText(pt.label).width;
    const lx = pt.x + 9;
    const ly = pt.y - 20;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.82)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(lx - 4, ly, tw + 8, 18, 4);
    else ctx.rect(lx - 4, ly, tw + 8, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    ctx.textBaseline = 'middle';
    ctx.fillText(pt.label, lx, ly + 9.5);
    ctx.restore();
  });

  // 5. Sonar Pings
  sonarPings.forEach(p => {
    const age = (now - p.startTime) / 2000;
    if (age < 0 || age > 1) return;
    const radius = age * 145;
    const alpha = Math.max(0, 1 - age);
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
    ctx.lineWidth = 3;
    ctx.stroke();

    if (age > 0.2) {
      const age2 = (age - 0.2) / 0.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, age2 * 100, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - age2) * 0.7})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  });

  // 6. Permanent Pen Strokes (session-isolated)
  const drawStroke = (stroke: DisappearingStroke, alpha: number) => {
    if (stroke.points.length < 2) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    ctx.strokeStyle = stroke.color || laserColor;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = stroke.color || laserColor;
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.restore();
  };

  permanentStrokes.forEach(s => drawStroke(s, 1));

  // 7. Disappearing Laser Ink Strokes
  disappearingStrokes.forEach(s => {
    const t0 = s.points[0]?.time || 0;
    const age = (now - t0) / 2500;
    if (age >= 1) return;
    drawStroke(s, Math.max(0, 1 - age));
  });

  if (activeStroke) {
    drawStroke(activeStroke, 1);
  }

  // 8. Ruler Measurements
  rulers.forEach(r => drawRulerMeasurement(ctx, r.x1, r.y1, r.x2, r.y2, r.color || '#38bdf8', false));
  if (draftRuler) drawRulerMeasurement(ctx, draftRuler.x1, draftRuler.y1, draftRuler.x2, draftRuler.y2, '#38bdf8', true);

  // 9. Active Inspection / Focus Overlays (Magnifier, Spotlight, Laser Pointer Dot)
  if (activeTool === 'magnifier' && diagramCanvas) {
    const r = 85;
    const zoom = 2.5;
    const { x, y } = mousePos;
    const srcCenterX = x - diagramOffsetX;
    const srcCenterY = y - diagramOffsetY;

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#070a12';
    ctx.fill();

    if (diagramCanvas.width > 0 && diagramCanvas.height > 0) {
      const dprX = diagramCanvas.width / (diagramCanvas.clientWidth || diagramCanvas.width);
      const dprY = diagramCanvas.height / (diagramCanvas.clientHeight || diagramCanvas.height);
      const sx = (srcCenterX - r / zoom) * dprX;
      const sy = (srcCenterY - r / zoom) * dprY;
      const sw = ((2 * r) / zoom) * dprX;
      const sh = ((2 * r) / zoom) * dprY;
      ctx.drawImage(diagramCanvas, sx, sy, sw, sh, x - r, y - r, 2 * r, 2 * r);
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3.5;
    ctx.shadowColor = '#0284c7';
    ctx.shadowBlur = 15;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 12, y);
    ctx.lineTo(x + 12, y);
    ctx.moveTo(x, y - 12);
    ctx.lineTo(x, y + 12);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x - 32, y + r + 4, 64, 18);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('2.5x ZOOM', x, y + r + 16);
    ctx.restore();
  } else if (activeTool === 'spotlight') {
    const { x, y } = mousePos;
    const r = spotlightRadius;
    ctx.save();
    ctx.fillStyle = 'rgba(5, 8, 16, 0.8)';
    if (skipClear) {
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      ctx.arc(x, y, r, 0, Math.PI * 2, true);
      ctx.fill('evenodd');
    } else {
      ctx.fillRect(0, 0, width, height);

      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.restore();
  } else if ((activeTool === 'pointer' || showLaserDot) && !isLocked && mousePos.x >= 0 && mousePos.y >= 0) {
    const { x, y } = mousePos;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = laserColor;
    ctx.shadowColor = laserColor;
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    if (showLaserDot) {
      const pulse = (now % 1000) / 1000;
      ctx.beginPath();
      ctx.arc(x, y, 8 + pulse * 14, 0, Math.PI * 2);
      ctx.strokeStyle = laserColor;
      ctx.globalAlpha = Math.max(0, 1 - pulse);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}
