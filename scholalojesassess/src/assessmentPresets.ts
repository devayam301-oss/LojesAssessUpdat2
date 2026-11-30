/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AssessmentDeck } from './types';

export interface AnimationTemplateItem {
  id: string;
  label: string;
  script: string;
}

export const ASSESSMENT_ANIMATION_TEMPLATES: AnimationTemplateItem[] = [
  {
    id: 'convex-converge',
    label: 'Convex Lens (Converging Rays)',
    script: `function draw(ctx, w, h, stepIdx, progress, elapsed) {
  const s = Math.min(w, h) / 260;
  ctx.save();
  ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(148,163,184,0.45)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(-120, 0); ctx.lineTo(120, 0); ctx.stroke();
  ctx.setLineDash([]);
  // Convex lens
  ctx.strokeStyle = '#38bdf8';
  ctx.fillStyle = 'rgba(56,189,248,0.16)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -56);
  ctx.quadraticCurveTo(22, 0, 0, 56);
  ctx.quadraticCurveTo(-22, 0, 0, -56);
  ctx.fill(); ctx.stroke();
  // Focus F
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.arc(62, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('F', 58, 18);
  // Rays + animated pulse
  const pulse = (elapsed * 0.65) % 1;
  [-36, -18, 18, 36].forEach(ry => {
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-110, ry); ctx.lineTo(0, ry); ctx.lineTo(98, (ry * (62 - 98)) / 62);
    ctx.stroke();
    const px = pulse < 0.5 ? -110 + pulse * 2 * 110 : (pulse - 0.5) * 2 * 62;
    const py = pulse < 0.5 ? ry : ry * (1 - (pulse - 0.5) * 2);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}`
  },
  {
    id: 'concave-diverge',
    label: 'Concave Lens (Diverging Rays)',
    script: `function draw(ctx, w, h, stepIdx, progress, elapsed) {
  const s = Math.min(w, h) / 260;
  ctx.save();
  ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(148,163,184,0.45)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(-120, 0); ctx.lineTo(120, 0); ctx.stroke();
  ctx.setLineDash([]);
  // Concave lens
  ctx.strokeStyle = '#38bdf8';
  ctx.fillStyle = 'rgba(56,189,248,0.16)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-14, -56);
  ctx.quadraticCurveTo(4, 0, -14, 56);
  ctx.lineTo(14, 56);
  ctx.quadraticCurveTo(-4, 0, 14, -56);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Virtual F
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.arc(-58, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('F', -62, 18);
  const pulse = (elapsed * 0.65) % 1;
  [-32, -16, 16, 32].forEach(ry => {
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-110, ry); ctx.lineTo(0, ry);
    ctx.lineTo(95, ry + (ry / 58) * 95);
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(250,204,21,0.55)';
    ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(-58, 0); ctx.stroke();
    ctx.restore();
    const px = pulse < 0.5 ? -110 + pulse * 2 * 110 : (pulse - 0.5) * 2 * 90;
    const py = pulse < 0.5 ? ry : ry + (ry / 58) * px;
    ctx.fillStyle = '#a7f3d0';
    ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}`
  },
  {
    id: 'parallel-beam',
    label: 'Glass Slab (Unbent / Parallel Shift)',
    script: `function draw(ctx, w, h, stepIdx, progress, elapsed) {
  const s = Math.min(w, h) / 260;
  ctx.save();
  ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(148,163,184,0.45)';
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(-120, 0); ctx.lineTo(120, 0); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#a78bfa';
  ctx.fillStyle = 'rgba(167,139,250,0.16)';
  ctx.lineWidth = 2.5;
  ctx.fillRect(-14, -54, 28, 108);
  ctx.strokeRect(-14, -54, 28, 108);
  const pulse = (elapsed * 0.65) % 1;
  [-34, -17, 17, 34].forEach(ry => {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-110, ry); ctx.lineTo(110, ry); ctx.stroke();
    const px = -110 + pulse * 220;
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath(); ctx.arc(px, ry, 3.2, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}`
  },
  {
    id: 'plane-mirror-reflect',
    label: 'Mirror Reflection (Bounce Back)',
    script: `function draw(ctx, w, h, stepIdx, progress, elapsed) {
  const s = Math.min(w, h) / 260;
  ctx.save();
  ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(148,163,184,0.45)';
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(-120, 0); ctx.lineTo(120, 0); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(0, 56); ctx.stroke();
  const pulse = (elapsed * 0.7) % 1;
  [-32, -16, 16, 32].forEach(ry => {
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-105, ry); ctx.lineTo(0, ry); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(-95, ry * 0.55); ctx.stroke();
    const px = pulse < 0.5 ? -105 + pulse * 2 * 105 : -(pulse - 0.5) * 2 * 95;
    const py = pulse < 0.5 ? ry : ry * (1 - 0.45 * (pulse - 0.5) * 2);
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}`
  },
  {
    id: 'circle-sector-sweep',
    label: 'Circle Sector Angle Sweep',
    script: `function draw(ctx, w, h, stepIdx, progress, elapsed) {
  const s = Math.min(w, h) / 240;
  ctx.save();
  ctx.scale(s, s);
  const r = 74;
  const maxTheta = Math.PI / 2;
  const theta = maxTheta * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(elapsed * 1.4)));
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, r, -theta, 0);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('θ = 90°', 14, -14);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('r', 36, 16);
  ctx.restore();
}`
  },
  {
    id: 'chord-right-angle',
    label: 'Circle Chord 90° Triangle',
    script: `function draw(ctx, w, h, stepIdx, progress, elapsed) {
  const s = Math.min(w, h) / 240;
  ctx.save();
  ctx.scale(s, s);
  const r = 74;
  const rot = Math.sin(elapsed * 0.9) * 0.28;
  ctx.rotate(rot);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  const ax = r * Math.cos(-Math.PI * 0.75);
  const ay = r * Math.sin(-Math.PI * 0.75);
  const bx = r * Math.cos(-Math.PI * 0.25);
  const by = r * Math.sin(-Math.PI * 0.25);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ax, ay); ctx.lineTo(bx, by); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('O', -12, 16);
  ctx.fillText('A', ax - 14, ay - 6);
  ctx.fillText('B', bx + 5, by - 6);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('90°', -10, -20);
  ctx.restore();
}`
  }
];

const SAMPLE_TRIANGLE_SVG_DATA_URI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 200">
  <rect width="360" height="200" rx="14" fill="#0f172a"/>
  <polygon points="80,155 280,155 80,45" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" stroke-width="3.5" stroke-linejoin="round"/>
  <polyline points="80,135 100,135 100,155" fill="none" stroke="#facc15" stroke-width="2.5"/>
  <text x="175" y="176" fill="#e2e8f0" font-family="sans-serif" font-size="16" font-weight="bold">Base = 8 cm</text>
  <text x="18" y="106" fill="#e2e8f0" font-family="sans-serif" font-size="16" font-weight="bold">6 cm</text>
  <text x="195" y="92" fill="#facc15" font-family="sans-serif" font-size="17" font-weight="bold">Hypotenuse = ?</text>
</svg>`);

const SECTOR_RADII_ARC_SCRIPT = `function draw(ctx, w, h, stepIdx, progress, elapsed) {
  const s = Math.min(w, h) / 240;
  ctx.save();
  ctx.scale(s, s);
  const r = 74;
  const a1 = -Math.PI / 3;
  const a2 = 0;
  ctx.strokeStyle = 'rgba(148,163,184,0.45)';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  const fillPulse = 0.22 + 0.1 * Math.sin(elapsed * 2);
  ctx.fillStyle = \`rgba(250,204,21,\${fillPulse})\`;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, a1, a2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * Math.cos(a1), r * Math.sin(a1)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * Math.cos(a2), r * Math.sin(a2)); ctx.stroke();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(0, 0, r, a1, a2); ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('O', -14, 12);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('r', 26, -24);
  ctx.fillText('r', 36, 15);
  ctx.fillStyle = '#facc15';
  ctx.fillText('Arc', 66, -28);
  ctx.restore();
}`;

const TWO_SECTORS_DRAW_SCRIPT = `function draw(ctx, w, h, stepIdx, progress, elapsed) {
  const s = Math.min(w, h) / 240;
  ctx.save();
  ctx.scale(s, s);
  const r = 74;
  const a1 = -Math.PI / 3;
  const a2 = 0;
  ctx.fillStyle = 'rgba(16,185,129,0.2)';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, a2, a1 + Math.PI * 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(250,204,21,0.32)';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, a1, a2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(r * Math.cos(a1), r * Math.sin(a1));
  ctx.moveTo(0, 0); ctx.lineTo(r * Math.cos(a2), r * Math.sin(a2));
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.arc(0, 0, 3.8, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('O', -13, 12);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('A', r * Math.cos(a1) + 4, r * Math.sin(a1) - 4);
  ctx.fillText('B', r + 5, 4);
  ctx.restore();
}`;

const MAJOR_SECTOR_SHADED_SCRIPT = `function draw(ctx, w, h, stepIdx, progress, elapsed) {
  const s = Math.min(w, h) / 240;
  ctx.save();
  ctx.scale(s, s);
  const r = 74;
  const a1 = -Math.PI / 3;
  const a2 = 0;
  const glow = 0.24 + 0.1 * Math.sin(elapsed * 2);
  ctx.fillStyle = \`rgba(250,204,21,\${glow})\`;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, a2, a1 + Math.PI * 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(r * Math.cos(a1), r * Math.sin(a1));
  ctx.moveTo(0, 0); ctx.lineTo(r * Math.cos(a2), r * Math.sin(a2));
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.arc(0, 0, 3.8, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('O', -12, 13);
  ctx.fillText('A', r * Math.cos(a1) + 4, r * Math.sin(a1) - 4);
  ctx.fillText('B', r + 5, 5);
  ctx.restore();
}`;

const MAJOR_ANGLE_270_SCRIPT = `function draw(ctx, w, h, stepIdx, progress, elapsed) {
  const s = Math.min(w, h) / 240;
  ctx.save();
  ctx.scale(s, s);
  const r = 74;
  ctx.fillStyle = 'rgba(250,204,21,0.24)';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, 0, Math.PI * 1.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(r, 0);
  ctx.moveTo(0, 0); ctx.lineTo(0, -r);
  ctx.stroke();
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, -14, 14, 14);
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('90°', 18, -18);
  ctx.fillStyle = '#facc15';
  ctx.fillText('θ = ?', -44, 34);
  ctx.restore();
}`;

export const DEFAULT_ASSESSMENT_DECKS: AssessmentDeck[] = [
  {
    id: '11-1-1-a-sector-concept',
    title: '11.1.1.A — Area of a Sector (Concept Check)',
    boardTheme: 'green',
    fontStyle: 'kalam',
    updatedAtMs: Date.now(),
    questions: [
      {
        id: '11-1-1-a-q1',
        questionNumber: '11.1.1.A-1',
        questionMode: 'text',
        questionText: 'Find the area of a sector of a circle with radius 6 cm if angle of the sector is 60°. In this question, 6 cm and 60° are:',
        options: [
          { id: 'A', mode: 'text', text: 'Radius of circle and angle of circle' },
          { id: 'B', mode: 'text', text: 'Radius of sector and angle of segment' },
          { id: 'C', mode: 'text', text: 'Radius of circle and angle of sector' },
          { id: 'D', mode: 'text', text: "I don't know" }
        ],
        correctOption: 'C',
        explanation: '6 cm is the radius (r) of the circle and 60° is the central angle (θ) of the sector.',
        narration: 'Find the area of a sector of a circle with radius 6 centimetres if angle of the sector is 60 degrees. In this question, what do 6 centimetres and 60 degrees represent?',
        thinkSecs: 15,
        displayInstructions: 'stagger 0.4s'
      },
      {
        id: '11-1-1-a-q2',
        questionNumber: '11.1.1.A-2',
        questionMode: 'animation',
        questionText: 'This is a sector, because of:',
        questionDrawScript: SECTOR_RADII_ARC_SCRIPT,
        options: [
          { id: 'A', mode: 'text', text: 'No angle given' },
          { id: 'B', mode: 'text', text: 'The presence of arc and chord' },
          { id: 'C', mode: 'text', text: 'The presence of arc and radii' },
          { id: 'D', mode: 'text', text: "I don't know" }
        ],
        correctOption: 'C',
        explanation: 'A sector is enclosed by two radii from the centre O to the circumference and the corresponding arc.',
        narration: 'Observe the shaded region drawn from the centre to the circle boundary. Why is this called a sector?',
        thinkSecs: 15,
        visualDirections: 'Draw a sector as a part of a circle and shade it; show two radii from the centre O to the ends of the arc.'
      },
      {
        id: '11-1-1-a-q3',
        questionNumber: '11.1.1.A-3',
        questionMode: 'text',
        questionText: 'A sector is a region bounded by two radii and the arc between them. Is this statement right?',
        options: [
          { id: 'A', mode: 'text', text: 'Yes' },
          { id: 'B', mode: 'text', text: 'No' },
          { id: 'C', mode: 'text', text: 'Partially right' },
          { id: 'D', mode: 'text', text: "I don't know" }
        ],
        correctOption: 'A',
        explanation: 'Yes — by definition, a circular sector is the region bounded by two radii and their intercepted arc.',
        narration: 'A sector is a region bounded by two radii and the arc between them. Is this statement right?',
        thinkSecs: 12
      },
      {
        id: '11-1-1-a-q4',
        questionNumber: '11.1.1.A-4',
        questionMode: 'animation',
        questionText: 'In this diagram, there are two sectors; how are they called?',
        questionDrawScript: TWO_SECTORS_DRAW_SCRIPT,
        options: [
          { id: 'A', mode: 'text', text: 'Small sector and big sector' },
          { id: 'B', mode: 'text', text: 'Minor sector and Major sector' },
          { id: 'C', mode: 'text', text: 'Sector and segment' },
          { id: 'D', mode: 'text', text: "I don't know" }
        ],
        correctOption: 'B',
        explanation: 'The smaller region (angle < 180°) is the Minor sector and the larger region (angle > 180°) is the Major sector.',
        narration: 'Look at the circle divided into two sectors by radii OA and OB. How are these two sectors called?',
        thinkSecs: 15,
        visualDirections: 'Draw a circle divided into two unequal sectors (minor sector and major sector).'
      },
      {
        id: '11-1-1-a-q5',
        questionNumber: '11.1.1.A-5',
        questionMode: 'animation',
        questionText: 'Sector OAB (the shaded one) is a major sector, because:',
        questionDrawScript: MAJOR_SECTOR_SHADED_SCRIPT,
        options: [
          { id: 'A', mode: 'text', text: 'It is bigger in size' },
          { id: 'B', mode: 'text', text: 'Radius is bigger' },
          { id: 'C', mode: 'text', text: 'It contains the diameter' },
          { id: 'D', mode: 'text', text: "I don't know" }
        ],
        correctOption: 'A',
        explanation: 'Both sectors share the same radius, so the major sector is the larger sector (central angle greater than 180°).',
        narration: 'Sector O A B, the shaded region, is called a major sector. Why?',
        thinkSecs: 15,
        visualDirections: 'Draw circle with shaded major sector OAB and unshaded minor sector.'
      },
      {
        id: '11-1-1-a-q6',
        questionNumber: '11.1.1.A-6',
        questionMode: 'animation',
        questionText: 'What is the angle of the major sector in this diagram?',
        questionDrawScript: MAJOR_ANGLE_270_SCRIPT,
        options: [
          { id: 'A', mode: 'text', text: '60°' },
          { id: 'B', mode: 'text', text: '360°' },
          { id: 'C', mode: 'text', text: '270°' },
          { id: 'D', mode: 'text', text: "I don't know" }
        ],
        correctOption: 'C',
        explanation: 'Angle of major sector = 360° − 90° = 270°.',
        narration: 'Look at the two sectors in the circle where the minor angle is 90 degrees. What is the angle of the major sector?',
        thinkSecs: 15,
        visualDirections: 'Draw a diagram of a circle within which 2 sectors are shown: minor sector 90° and shaded major sector marked θ = ?.'
      },
      {
        id: '11-1-1-a-q7',
        questionNumber: '11.1.1.A-7',
        questionMode: 'text',
        questionText: 'What is the formula for finding the area of a sector?',
        options: [
          { id: 'A', mode: 'text', text: 'Area = [θ / 360°] × πr²' },
          { id: 'B', mode: 'text', text: 'Area = [θ / 360°] × 2πr' },
          { id: 'C', mode: 'text', text: 'Area = [θ / 180°] × πr²' },
          { id: 'D', mode: 'text', text: "I don't know" }
        ],
        correctOption: 'A',
        explanation: 'Area of a sector with central angle θ and radius r is [θ / 360°] × πr².',
        narration: 'What is the formula for finding the area of a sector?',
        thinkSecs: 15
      },
      {
        id: '11-1-1-a-q8',
        questionNumber: '11.1.1.A-8',
        questionMode: 'text',
        questionText: 'What is the simplest fraction of [60 / 360]?',
        options: [
          { id: 'A', mode: 'text', text: '[6 / 36]' },
          { id: 'B', mode: 'text', text: '[1 / 6]' },
          { id: 'C', mode: 'text', text: '0.167' },
          { id: 'D', mode: 'text', text: "I don't know" }
        ],
        correctOption: 'B',
        explanation: '[\\cancel[1]{6}\\cancel{0} / \\cancelb[6]{36}\\cancel{0}] = [1 / 6].',
        narration: 'What is the simplest fraction form of 60 divided by 360?',
        thinkSecs: 12
      },
      {
        id: '11-1-1-a-q9',
        questionNumber: '11.1.1.A-9',
        questionMode: 'text',
        questionText: 'The simplest fraction of [1 / 6] × [22 / 7] × 6 cm × 6 cm is:',
        options: [
          { id: 'A', mode: 'text', text: '[154 / 6] cm²' },
          { id: 'B', mode: 'text', text: '[132 / 7] cm²' },
          { id: 'C', mode: 'text', text: '[132 / 6] cm²' },
          { id: 'D', mode: 'text', text: "I don't know" }
        ],
        correctOption: 'B',
        explanation: '[1 / \\cancel{6}] × [22 / 7] × \\cancel{6} cm × 6 cm = [22 × 6 / 7] cm² = [132 / 7] cm².',
        narration: 'Find the simplified fraction value of 1 over 6 times 22 over 7 times 6 centimetres times 6 centimetres.',
        thinkSecs: 18
      },
      {
        id: '11-1-1-a-q10',
        questionNumber: '11.1.1.A-10',
        questionMode: 'text',
        questionText: 'If r = 6 cm, what is the value of r²?',
        options: [
          { id: 'A', mode: 'text', text: '6²' },
          { id: 'B', mode: 'text', text: '36' },
          { id: 'C', mode: 'text', text: '36 cm²' },
          { id: 'D', mode: 'text', text: "I don't know" }
        ],
        correctOption: 'C',
        explanation: 'r² = (6 cm)² = 36 cm².',
        narration: 'If the radius r is 6 centimetres, what is the value of r squared?',
        thinkSecs: 12
      },
      {
        id: '11-1-1-a-q11',
        questionNumber: '11.1.1.A-11',
        questionMode: 'text',
        questionText: 'If possible, find the area of the major sector mentally and choose the right answer:',
        options: [
          { id: 'A', mode: 'text', text: '660 cm²' },
          { id: 'B', mode: 'text', text: '66.28 cm²' },
          { id: 'C', mode: 'text', text: '94.28 cm²' },
          { id: 'D', mode: 'text', text: "I don't know" }
        ],
        correctOption: 'C',
        explanation: 'Major sector angle = 360° − 60° = 300°. Area = [300° / 360°] × [22 / 7] × 36 = [5 / 6] × [792 / 7] = [660 / 7] ≈ 94.28 cm².',
        narration: 'If possible, find the area of the major sector mentally for radius 6 centimetres and minor angle 60 degrees, and choose the right answer.',
        thinkSecs: 20
      }
    ]
  },
  {
    id: 'multimodal-showcase-1',
    title: 'Optics & Geometry — Multimodal Assessment',
    boardTheme: 'slate',
    fontStyle: 'kalam',
    updatedAtMs: Date.now(),
    questions: [
      {
        id: 'aq-1',
        questionMode: 'text',
        questionText:
          'Which live ray-diagram animation accurately shows a convex lens converging parallel light rays to the focal point F?',
        options: [
          {
            id: 'A',
            mode: 'animation',
            text: 'Diagram A',
            drawScript: ASSESSMENT_ANIMATION_TEMPLATES[1].script
          },
          {
            id: 'B',
            mode: 'animation',
            text: 'Diagram B',
            drawScript: ASSESSMENT_ANIMATION_TEMPLATES[0].script
          },
          {
            id: 'C',
            mode: 'animation',
            text: 'Diagram C',
            drawScript: ASSESSMENT_ANIMATION_TEMPLATES[2].script
          },
          {
            id: 'D',
            mode: 'animation',
            text: 'Diagram D',
            drawScript: ASSESSMENT_ANIMATION_TEMPLATES[3].script
          }
        ],
        correctOption: 'B',
        explanation:
          'A converging (convex) lens bends parallel incident rays inward so they meet at the principal focus F on the opposite side.',
        narration:
          'Observe the four live ray diagrams carefully. Which animation shows a convex lens converging parallel rays to the focus F?',
        thinkSecs: 15
      },
      {
        id: 'aq-2',
        questionMode: 'animation',
        questionText:
          'Observe the animated sector sweep in a circle of radius r = 7 cm. What is the area of the shaded minor sector when θ = 90°?',
        questionDrawScript: ASSESSMENT_ANIMATION_TEMPLATES[4].script,
        options: [
          { id: 'A', mode: 'text', text: '[77 / 2] cm² (38.5 cm²)' },
          { id: 'B', mode: 'text', text: '77 cm²' },
          { id: 'C', mode: 'text', text: '154 cm²' },
          { id: 'D', mode: 'text', text: '[49 / 2] cm² (24.5 cm²)' }
        ],
        correctOption: 'A',
        explanation:
          'Area of sector = [θ / 360°] × πr² = [90° / 360°] × [22 / 7] × 7 × 7 = [1 / 4] × 154 = 38.5 cm².',
        narration:
          'Watch the animated sector of radius 7 centimeters sweeping 90 degrees. Calculate the area of the shaded sector.',
        thinkSecs: 20
      },
      {
        id: 'aq-3',
        questionMode: 'image',
        questionText:
          'Using the right-angled triangle image shown above, find the length of the hypotenuse.',
        questionImageUrl: SAMPLE_TRIANGLE_SVG_DATA_URI,
        options: [
          { id: 'A', mode: 'text', text: '12 cm' },
          { id: 'B', mode: 'text', text: '14 cm' },
          { id: 'C', mode: 'text', text: '10 cm' },
          { id: 'D', mode: 'text', text: '√28 cm' }
        ],
        correctOption: 'C',
        explanation:
          'By Pythagoras theorem, Hypotenuse = √(6² + 8²) = √(36 + 64) = √100 = 10 cm.',
        narration:
          'Look at the right triangle image with sides 6 centimeters and 8 centimeters. What is the length of the hypotenuse?',
        thinkSecs: 15
      }
    ]
  }
];
