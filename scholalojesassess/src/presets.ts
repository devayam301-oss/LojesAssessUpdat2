import { ProblemPreset } from './types';

export const BUILT_IN_PRESETS: ProblemPreset[] = [
  // ==========================================
  // QUESTION 1: Sector of Circle (r = 6 cm, θ = 60°)
  // ==========================================
  {
    id: 'sector-circle',
    title: '11.1.1. Find the area of a sector of a circle with radius 6 cm if angle of the sector is 60°.',
    steps: [
      {
        id: '0',
        holdSecs: 8,
        text: "Given: Radius [r] = 6 cm, Central angle [θ] = 60°",
        narration: "Question: Find the area of a sector of a circle with radius six centimeters, if the angle of the sector is sixty degrees. Let us draw the circle with center O and radii OA and OB of length six centimeters forming an angle of sixty degrees.",
        col: 'col1',
        highlightColor: 'rgba(56, 189, 248, 0.25)'
      },
      {
        id: '1',
        holdSecs: 6,
        text: "Sector OAB is enclosed by radii OA, OB & arc AB",
        narration: "The two radii OA and OB and the circular arc AB enclose sector OAB, highlighted in green.",
        col: 'col1'
      },
      {
        id: '2',
        holdSecs: 5,
        text: "To Find: Area of Sector OAB = ?",
        narration: "We need to find the area of this sixty-degree sector OAB.",
        col: 'col1'
      },
      {
        id: '3',
        holdSecs: 6,
        text: "Formula: Area of Sector = [θ / 360°] × π × r²",
        narration: "We recall the formula for the area of a sector: theta divided by three hundred sixty degrees, multiplied by pi r squared.",
        col: 'col1'
      },
      {
        id: '4',
        holdSecs: 6,
        text: "Substitute: Area = [60 / 360] × [22 / 7] × 6 × 6",
        narration: "Substituting our given values and expanding six squared: sixty over three hundred sixty, times twenty-two over seven, times six centimeters multiplied by six centimeters.",
        col: 'col2'
      },
      {
        id: '5',
        holdSecs: 7,
        text: "Simplify: = [\\cancel[1]{6\\cancel{0}} / \\cancel[6]{36\\cancel{0}}] × [22 / 7] × \\cancel[1]{6} × 6",
        narration: "Cancel the zeroes, reduce six over thirty-six to one over six, and cancel the six in the denominator with one six in the numerator.",
        col: 'col2'
      },
      {
        id: '6',
        holdSecs: 5,
        text: "Multiply: = [22 × 6 / 7] = [132 / 7] cm²",
        narration: "Multiply twenty-two by six in the numerator: twenty-two times six is one hundred thirty-two square centimeters over seven.",
        col: 'col2'
      },
      {
        id: '7',
        holdSecs: 7,
        text: "∴ Area of Sector = 18.85 cm² (or 18 ⁶/₇ cm²)",
        narration: "Dividing one hundred thirty-two by seven gives eighteen point eight five square centimeters. So the area of the sector is eighteen point eight five square centimeters.",
        col: 'col2',
        highlightColor: 'rgba(16, 185, 129, 0.35)'
      }
    ],
    drawScript: `// Sector of Circle Animation (r = 6 cm, θ = 60°)
const fontFam = (typeof fontStyle !== 'undefined' && fontStyle === 'handwritten') ? "'Kalam', 'Caveat', cursive, sans-serif" : "Arial, sans-serif";
const radius = Math.min(w, h) * 0.32;
const angleA = -Math.PI / 3;
const angleB = 0;
const ptA = { x: radius * Math.cos(angleA), y: radius * Math.sin(angleA) };
const ptB = { x: radius * Math.cos(angleB), y: radius * Math.sin(angleB) };

ctx.save();

// 1. Full Circle Background and Boundary
ctx.beginPath();
ctx.arc(0, 0, radius, 0, Math.PI * 2);
ctx.fillStyle = '#090d16';
ctx.fill();
ctx.strokeStyle = '#334155';
ctx.lineWidth = 1.5;
ctx.stroke();

// Step 0+: Draw circle outline + Center O + Radii OA & OB
const outlineP = stepIndex === 0 ? Math.min(1, stepProgress * 1.4) : 1;
ctx.beginPath();
ctx.arc(0, 0, radius, 0, Math.PI * 2 * outlineP);
ctx.strokeStyle = '#475569';
ctx.lineWidth = 2;
ctx.stroke();

ctx.beginPath();
ctx.arc(0, 0, 5, 0, Math.PI * 2);
ctx.fillStyle = '#ec4899';
ctx.fill();
ctx.fillStyle = '#f8fafc';
ctx.font = 'bold 15px ' + fontFam;
ctx.textAlign = 'right';
ctx.fillText('O', -10, 6);

const radP = stepIndex === 0 ? Math.min(1, stepProgress * 1.2) : 1;
ctx.beginPath();
ctx.moveTo(0, 0);
ctx.lineTo(ptA.x * radP, ptA.y * radP);
ctx.moveTo(0, 0);
ctx.lineTo(ptB.x * radP, ptB.y * radP);
ctx.strokeStyle = '#38bdf8';
ctx.lineWidth = 2.5;
ctx.stroke();

if (radP > 0.5) {
  ctx.beginPath();
  ctx.arc(ptA.x, ptA.y, 4, 0, Math.PI * 2);
  ctx.arc(ptB.x, ptB.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('A', ptA.x + 8, ptA.y - 8);
  ctx.textAlign = 'left';
  ctx.fillText('B', ptB.x + 8, ptB.y + 4);

  ctx.beginPath();
  ctx.arc(0, 0, 36, angleA, angleB);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 13px ' + fontFam;
  ctx.textAlign = 'left';
  ctx.fillText('θ = 60°', 42, -14);

  ctx.save();
  ctx.translate(ptA.x * 0.5, ptA.y * 0.5);
  ctx.rotate(angleA);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 13px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('r = 6 cm', 0, -8);
  ctx.restore();

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 13px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('r = 6 cm', ptB.x * 0.5, 18);
}

// Step 1+: Sector Fill with breathing pulse
if (stepIndex >= 1) {
  const pulse = 0.22 + 0.06 * Math.sin(elapsedTime * 3);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, radius, angleA, angleB);
  ctx.closePath();
  ctx.fillStyle = 'rgba(16, 185, 129, ' + pulse + ')';
  ctx.fill();
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 14px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('Sector OAB', radius * 0.42, -radius * 0.18);
}

ctx.restore();`
  },

  // ==========================================
  // QUESTION 1-A: Sector of Circle (Kalam Chalk + Floating Callout Version)
  // ==========================================
  {
    id: 'sector-circle-callout',
    title: '11.1.1-A (Floating Callout) · Find the area of a sector of a circle with radius 6 cm if the angle of the sector is 60°.',
    fontStyle: 'kalam',
    boardTheme: 'green',
    autoHideQuestion: false,
    steps: [
      {
        id: 'c0',
        holdSecs: 6,
        text: 'Angle of the sector = 60°  or  θ = 60°',
        narration: 'From the question, notice the angle of the sector is sixty degrees, so theta equals sixty degrees.',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'given',
        questionHighlight: 'angle of the sector is 60°'
      },
      {
        id: 'c1',
        holdSecs: 6,
        text: 'Radius = 6 cm  or  r = 6 cm',
        narration: 'And the radius of the circle is six centimeters, so r equals six centimeters.',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'given',
        questionHighlight: 'radius 6 cm'
      },
      {
        id: 'c2',
        holdSecs: 5,
        text: 'Given: θ = 60° and r = 6 cm',
        narration: 'So we summarize our given values permanently: theta equals sixty degrees and radius r equals six centimeters.',
        col: 'col1',
        boxStyle: 'cyan'
      },
      {
        id: 'c3',
        holdSecs: 4,
        text: 'To Find: Area of sector = ?',
        narration: 'We need to find the area of this sixty-degree sector.',
        col: 'col1',
        questionHighlight: 'area of a sector'
      },
      {
        id: 'c4',
        holdSecs: 6,
        text: '[box]Area of sector = [θ / 360°] × π r²[/box]',
        narration: 'Write the formula: Area of sector equals theta over three hundred sixty degrees multiplied by pi r squared.',
        col: 'col1',
        boxStyle: 'cyan'
      },
      {
        id: 'c5',
        holdSecs: 6,
        text: 'Area of sector = [60° / 360°] × [22 / 7] × (6 cm)²',
        narration: 'Substitute theta equals sixty degrees, pi equals twenty-two over seven, and r equals six centimeters.',
        col: 'col1'
      },
      {
        id: 'c6',
        holdSecs: 5,
        text: '= [60 / 360] × [22 / 7] × 6 cm × 6 cm',
        narration: 'Open the floating simplification callout: expand six squared into six centimeters times six centimeters.',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'simplify'
      },
      {
        id: 'c7',
        holdSecs: 5,
        text: '= [6\\cancel{0} / 36\\cancel{0}] × [22 / 7] × 6 cm × 6 cm',
        narration: 'Cancel the zeroes in sixty over three hundred sixty to get six over thirty-six.',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'simplify'
      },
      {
        id: 'c8',
        holdSecs: 5,
        text: '= [\\cancel[1]{6} / \\cancel[6]{36}] × [22 / 7] × 6 cm × 6 cm',
        narration: 'Divide both numerator six and denominator thirty-six by six, leaving one over six.',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'simplify'
      },
      {
        id: 'c9',
        holdSecs: 5,
        text: '= [1 / \\cancel[1]{6}] × [22 / 7] × \\cancel[1]{6} cm × 6 cm',
        narration: 'Now cancel the denominator six with one numerator six centimeter.',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'simplify'
      },
      {
        id: 'c10',
        holdSecs: 5,
        text: '= [132 cm² / 7]',
        narration: 'Multiplying twenty-two by six gives one hundred thirty-two square centimeters over seven.',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'simplify'
      },
      {
        id: 'c11',
        holdSecs: 5,
        text: '= 18.86 cm²',
        narration: 'Dividing one hundred thirty-two by seven yields eighteen point eight six square centimeters.',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'simplify'
      },
      {
        id: 'c12',
        holdSecs: 7,
        text: '∴ Area of sector = 18.86 cm²',
        narration: 'The simplification callout clears away, leaving our clean final answer: Area of sector equals eighteen point eight six square centimeters.',
        col: 'col1',
        boxStyle: 'emerald',
        highlightColor: 'rgba(16, 185, 129, 0.35)',
        questionHighlight: 'area of a sector'
      }
    ],
    drawScript: `// Sector of Circle — Kalam Chalk Animation (r = 6 cm, θ = 60°)
const fontFam = (typeof fontStyle !== 'undefined' && fontStyle === 'handwritten') ? "'Kalam', 'Caveat', cursive, sans-serif" : "Arial, sans-serif";
const radius = Math.min(w, h) * 0.33;
const angleA = -Math.PI / 3;
const angleB = 0;
const ptA = { x: radius * Math.cos(angleA), y: radius * Math.sin(angleA) };
const ptB = { x: radius * Math.cos(angleB), y: radius * Math.sin(angleB) };

ctx.save();

// 1. Circle Outline
const outlineP = stepIndex === 0 ? Math.min(1, stepProgress * 1.4) : 1;
ctx.beginPath();
ctx.arc(0, 0, radius, 0, Math.PI * 2 * outlineP);
ctx.fillStyle = '#090d16';
ctx.fill();
ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
ctx.lineWidth = 2;
ctx.setLineDash([5, 4]);
ctx.stroke();
ctx.setLineDash([]);

// 2. Center O & Radii OA, OB
ctx.beginPath();
ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
ctx.fillStyle = '#fde047';
ctx.fill();
ctx.fillStyle = '#f8fafc';
ctx.font = '700 15px ' + fontFam;
ctx.textAlign = 'right';
ctx.textBaseline = 'middle';
ctx.fillText('O', -10, 4);

const radP = stepIndex <= 1 ? (stepIndex === 0 ? Math.min(1, stepProgress * 1.25) : 1) : 1;
ctx.beginPath();
ctx.moveTo(0, 0);
ctx.lineTo(ptA.x * radP, ptA.y * radP);
ctx.moveTo(0, 0);
ctx.lineTo(ptB.x * radP, ptB.y * radP);
ctx.strokeStyle = '#67e8f9';
ctx.lineWidth = 2.6;
ctx.lineCap = 'round';
ctx.stroke();

if (radP > 0.5) {
  ctx.beginPath();
  ctx.arc(ptA.x, ptA.y, 3.8, 0, Math.PI * 2);
  ctx.arc(ptB.x, ptB.y, 3.8, 0, Math.PI * 2);
  ctx.fillStyle = '#67e8f9';
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 14px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('B', ptA.x + 10, ptA.y - 10);
  ctx.textAlign = 'left';
  ctx.fillText('A', ptB.x + 10, ptB.y + 4);

  // Angle Arc 60°
  ctx.beginPath();
  ctx.arc(0, 0, 34, angleA, angleB);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.font = '700 14px ' + fontFam;
  ctx.textAlign = 'left';
  ctx.fillText('60°', 38, -14);

  // Radius r = 6 cm labels (highlighted on Step 1+)
  if (stepIndex >= 1) {
    ctx.fillStyle = '#67e8f9';
    ctx.font = '700 14px ' + fontFam;
    ctx.textAlign = 'center';
    ctx.fillText('r = 6 cm', ptB.x * 0.54, 18);
  }
}

// 3. Sector Fill (Emphasized when To Find / Formula / Answer steps appear)
if (stepIndex >= 3) {
  const pulse = stepIndex === 12 ? 0.28 + 0.08 * Math.sin(elapsedTime * 3.5) : 0.20 + 0.05 * Math.sin(elapsedTime * 2.5);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, radius, angleA, angleB);
  ctx.closePath();
  ctx.fillStyle = 'rgba(134, 239, 172, ' + pulse + ')';
  ctx.fill();
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.fillStyle = '#86efac';
  ctx.font = '700 14px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('Sector OAB', radius * 0.44, -radius * 0.2);
}

ctx.restore();`
  },

  // ==========================================
  // QUESTION 2: Quadrant of Circle (Circumference = 22 cm)
  // ==========================================
  {
    id: 'circle-quadrant',
    title: '11.1.2. 2. Find the area of a quadrant of a circle whose circumference is 22 cm.',
    steps: [
      {
        id: '0',
        holdSecs: 8,
        text: "Given: Circumference = 22 cm; Quadrant = [1 / 4] circle",
        narration: "Find the area of a quadrant of a circle whose circumference is twenty-two centimeters. A quadrant is one-fourth of a circle, obtained by dividing the circle into four equal parts.",
        col: 'col1',
        highlightColor: 'rgba(56, 189, 248, 0.25)'
      },
      {
        id: '1',
        holdSecs: 6,
        text: "Sector OAB bounded by radii OA, OB & arc AB",
        narration: "A quadrant of a circle is a sector bounded by first radius OA, second radius OB, and circular arc AB.",
        col: 'col1'
      },
      {
        id: '2',
        holdSecs: 5,
        text: "To Find: Area of quadrant (sector) = ?",
        narration: "We need to find the area of this quadrant sector.",
        col: 'col1'
      },
      {
        id: '3',
        holdSecs: 6,
        text: "Formula: Area of Sector = [θ / 360°] × πr²",
        narration: "Area of sector equals theta divided by three hundred sixty degrees times pi r squared. To evaluate this, we first need angle theta and radius r.",
        col: 'col1'
      },
      {
        id: '4',
        holdSecs: 6,
        text: "Angle of quadrant: θ = [360° / 4] = 90°",
        narration: "Since the total angle at the centre of a circle is three hundred sixty degrees and a quadrant is one-fourth, theta equals three hundred sixty divided by four, which is ninety degrees.",
        col: 'col2',
        highlightColor: 'rgba(250, 204, 21, 0.25)'
      },
      {
        id: '5',
        holdSecs: 6,
        text: "Circumference: 2πr = 22 ⇒ 2 × [22 / 7] × r = 22",
        narration: "Using the given circumference: two pi r equals twenty-two centimeters, so two times twenty-two over seven times r equals twenty-two.",
        col: 'col2'
      },
      {
        id: '6',
        holdSecs: 7,
        text: "r = [\\cancel[1]{22} × 7 / \\cancel[1]{22} × 2] = [7 / 2] cm (3.5 cm)",
        narration: "Solving for r and cancelling twenty-two gives r equals seven over two centimeters, or three point five centimeters.",
        col: 'col2',
        highlightColor: 'rgba(234, 179, 8, 0.25)'
      },
      {
        id: '7',
        holdSecs: 6,
        text: "Area = [90 / 360] × [22 / 7] × [7 / 2] × [7 / 2]",
        narration: "Substitute theta equals ninety degrees and r equals seven over two centimeters into the sector formula.",
        col: 'col2'
      },
      {
        id: '8',
        holdSecs: 8,
        text: "∴ Area = [1 / 4] × [77 / 2] = [77 / 8] = 9.625 cm²",
        narration: "Simplifying gives one-fourth times seventy-seven over two, which equals seventy-seven over eight, or nine point six two five square centimeters.",
        col: 'col2',
        highlightColor: 'rgba(16, 185, 129, 0.35)'
      }
    ],
    drawScript: `// Quadrant of Circle (Circumference = 22 cm) - Laser Animation
const fontFam = (typeof fontStyle !== 'undefined' && fontStyle === 'handwritten') ? "'Kalam', 'Caveat', cursive, sans-serif" : "Arial, sans-serif";
const R = Math.min(w, h) * 0.35;
const t = stepProgress;

function drawBaseGeometry() {
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = 'bold 16px ' + fontFam;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText('O', -10, 10);
  ctx.restore();
}

function drawPointLabel(label, x, y) {
  ctx.save();
  ctx.font = 'bold 16px ' + fontFam;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#000000';
  ctx.shadowBlur = 4;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
  ctx.restore();
}

const ptA = { x: R, y: 0 };
const ptB = { x: 0, y: -R };

// Step 0: Divide circle into 4 equal parts & laser circumference
if (stepIndex === 0) {
  drawBaseGeometry();
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-R, 0); ctx.lineTo(R, 0);
  ctx.moveTo(0, -R); ctx.lineTo(0, R);
  ctx.stroke();

  ctx.strokeStyle = '#00f3ff';
  ctx.lineWidth = 4;
  ctx.shadowColor = '#00f3ff';
  ctx.shadowBlur = 15;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2 * t);
  ctx.stroke();

  ctx.fillStyle = '#39FF14';
  ctx.font = 'bold 14px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('quadrant-1', R * 0.5, -R * 0.5);
  ctx.fillText('quadrant-2', -R * 0.5, -R * 0.5);
  ctx.fillText('quadrant-3', -R * 0.5, R * 0.5);
  ctx.fillText('quadrant-4', R * 0.5, R * 0.5);
  ctx.restore();
}

// Step 1: Highlight OA, OB, arc AB & purple sector fill
else if (stepIndex === 1) {
  drawBaseGeometry();
  drawPointLabel('A', ptA.x + 18, ptA.y);
  drawPointLabel('B', ptB.x, ptB.y - 18);

  ctx.save();
  ctx.strokeStyle = '#ff0055';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(R, 0);
  ctx.arc(0, 0, R, 0, -Math.PI / 2, true);
  ctx.lineTo(0, 0);
  ctx.stroke();
  ctx.fillStyle = 'rgba(168, 85, 247, 0.45)';
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('sector', R * 0.45, -R * 0.45);
  ctx.restore();
}

// Step 2 & 3: Breathing angle & sector slice
else if (stepIndex === 2 || stepIndex === 3) {
  drawBaseGeometry();
  drawPointLabel('A', ptA.x + 18, ptA.y);
  drawPointLabel('B', ptB.x, ptB.y - 18);

  ctx.save();
  ctx.fillStyle = 'rgba(168, 85, 247, 0.45)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, R, 0, -Math.PI / 2, true);
  ctx.closePath();
  ctx.fill();

  const breath = (Math.sin(elapsedTime * 6) + 1) / 2;
  ctx.strokeStyle = 'rgba(57, 255, 20, ' + (0.4 + breath * 0.6) + ')';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 35, 0, -Math.PI / 2, true);
  ctx.stroke();

  ctx.fillStyle = '#ffee00';
  ctx.font = 'bold 15px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('angle of sector', R * 0.48, -R * 0.45);
  ctx.restore();
}

// Step 4: θ = 90° right-angle marker
else if (stepIndex === 4) {
  drawBaseGeometry();
  drawPointLabel('A', ptA.x + 18, ptA.y);
  drawPointLabel('B', ptB.x, ptB.y - 18);

  ctx.save();
  ctx.fillStyle = 'rgba(168, 85, 247, 0.45)';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, 0, -Math.PI / 2, true); ctx.closePath(); ctx.fill();

  ctx.strokeStyle = '#ffee00';
  ctx.lineWidth = 2.5;
  const sq = 24;
  ctx.beginPath(); ctx.moveTo(sq, 0); ctx.lineTo(sq, -sq); ctx.lineTo(0, -sq); ctx.stroke();

  ctx.fillStyle = '#ffee00';
  ctx.font = 'bold 16px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('θ = 90°', sq + 26, -sq * 0.6);
  ctx.restore();
}

// Step 5: Running circumference laser & mark 22 cm
else if (stepIndex === 5) {
  drawBaseGeometry();
  ctx.save();
  ctx.strokeStyle = '#00f3ff';
  ctx.lineWidth = 4;
  ctx.shadowColor = '#00f3ff';
  ctx.shadowBlur = 15;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2 * t);
  ctx.stroke();

  ctx.fillStyle = '#00f3ff';
  ctx.font = 'bold 18px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('Circumference = 22 cm', 0, R + 28);
  ctx.restore();
}

// Step 6: Highlight radius OA, mark r = 7/2 cm (3.5 cm)
else if (stepIndex === 6) {
  drawBaseGeometry();
  drawPointLabel('A', ptA.x + 18, ptA.y);
  drawPointLabel('B', ptB.x, ptB.y - 18);

  ctx.save();
  ctx.fillStyle = 'rgba(0, 243, 255, 0.22)';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, 0, -Math.PI / 2, true); ctx.closePath(); ctx.fill();

  ctx.strokeStyle = '#ff0055';
  ctx.lineWidth = 5;
  ctx.shadowColor = '#ff0055';
  ctx.shadowBlur = 15;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R, 0); ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('r = 7/2 cm (3.5 cm)', R * 0.5, 24);
  ctx.restore();
}

// Step 7: Highlight Area of Quadrant
else if (stepIndex === 7) {
  drawBaseGeometry();
  drawPointLabel('A', ptA.x + 18, ptA.y);
  drawPointLabel('B', ptB.x, ptB.y - 18);

  ctx.save();
  ctx.fillStyle = 'rgba(0, 243, 255, 0.35)';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, 0, -Math.PI / 2, true); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#00f3ff'; ctx.lineWidth = 3.5; ctx.stroke();

  ctx.fillStyle = '#00f3ff';
  ctx.font = 'bold 16px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('Area of Quadrant', R * 0.45, -R * 0.45);
  ctx.restore();
}

// Step 8+: Final purple quadrant highlight
else {
  drawBaseGeometry();
  drawPointLabel('A', ptA.x + 18, ptA.y);
  drawPointLabel('B', ptB.x, ptB.y - 18);

  ctx.save();
  ctx.fillStyle = 'rgba(168, 85, 247, 0.45)';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, 0, -Math.PI / 2, true); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}
`
  },

  // ==========================================
  // QUESTION 3: Clock Minute Hand (14 cm, 5 minutes)
  // ==========================================
  {
    id: 'clock-minute-hand',
    title: '3. The length of the minute hand of a clock is 14 cm. Find the area swept by the minute hand in 5 minutes.',
    steps: [
      {
        id: '0',
        holdSecs: 7,
        text: "Given: Minute hand length [r] = 14 cm, Time = 5 min",
        narration: "Question: The length of the minute hand of a clock is fourteen centimeters. Find the area swept by the minute hand in five minutes. So radius r equals fourteen centimeters.",
        col: 'col1',
        highlightColor: 'rgba(56, 189, 248, 0.25)'
      },
      {
        id: '1',
        holdSecs: 8,
        text: "60 min = 360° | 15 min = 90° | 5 min: θ = [90° / 3] = 30°",
        narration: "In sixty minutes the hand sweeps three hundred sixty degrees, and in fifteen minutes from twelve to three it sweeps ninety degrees. Since fifteen minutes holds three five-minute intervals, in five minutes from twelve to one the angle theta equals ninety divided by three, which is thirty degrees.",
        col: 'col1',
        highlightColor: 'rgba(250, 204, 21, 0.25)'
      },
      {
        id: '2',
        holdSecs: 5,
        text: "To Find: Area swept in 5 minutes (30° sector)",
        narration: "We need to find the area swept by the minute hand in five minutes, which is the area of this thirty-degree sector.",
        col: 'col1'
      },
      {
        id: '3',
        holdSecs: 5,
        text: "Formula: Area of Sector = [θ / 360°] × πr²",
        narration: "Area of sector equals theta divided by three hundred sixty degrees, multiplied by pi r squared.",
        col: 'col1'
      },
      {
        id: '4',
        holdSecs: 5,
        text: "Substitute: Area = [30 / 360] × [22 / 7] × 14 × 14",
        narration: "Substitute thirty over three-sixty, times twenty-two over seven, times fourteen centimeters multiplied by fourteen centimeters.",
        col: 'col2'
      },
      {
        id: '5',
        holdSecs: 6,
        text: "Simplify: = [\\cancel[1]{3\\cancel{0}} / \\cancel[12]{36\\cancel{0}}] × [22 / \\cancel[1]{7}] × \\cancel[2]{14} × 14",
        narration: "Cancel the zeroes, reduce three over thirty-six to one over twelve, and cancel seven into fourteen to get two.",
        col: 'col2'
      },
      {
        id: '6',
        holdSecs: 6,
        text: "Reduce: = [1 / \\cancel[3]{6}] × \\cancel[11]{22} × 14 = [11 / 3] × 14",
        narration: "Cancel two with twelve leaving six, then divide twenty-two and six by two to get eleven over three times fourteen.",
        col: 'col2'
      },
      {
        id: '7',
        holdSecs: 5,
        text: "Multiply: = [154 / 3] cm²",
        narration: "Multiply eleven by fourteen: eleven times fourteen is one hundred fifty-four over three square centimeters.",
        col: 'col2'
      },
      {
        id: '8',
        holdSecs: 7,
        text: "∴ Area swept in 5 min = 51.33 cm² (or 51 ⅓ cm²)",
        narration: "Dividing one hundred fifty-four by three gives fifty-one point three three square centimeters, or fifty-one and one-third square centimeters.",
        col: 'col2',
        highlightColor: 'rgba(16, 185, 129, 0.35)'
      }
    ],
    drawScript: `// Clock Minute Hand (14 cm, 5 minutes) Animation
const fontFam = (typeof fontStyle !== 'undefined' && fontStyle === 'handwritten') ? "'Kalam', 'Caveat', cursive, sans-serif" : "Arial, sans-serif";
const R = Math.min(w, h) * 0.36;
const handLen = R * 0.85;
const hourHandLen = R * 0.52;

ctx.save();

// Outer Bezel Rim
ctx.beginPath();
ctx.arc(0, 0, R + 14, 0, Math.PI * 2);
ctx.fillStyle = '#0f172a';
ctx.fill();
ctx.strokeStyle = '#334155';
ctx.lineWidth = 6;
ctx.stroke();

// Dial Face
ctx.beginPath();
ctx.arc(0, 0, R, 0, Math.PI * 2);
ctx.fillStyle = '#090d16';
ctx.fill();
ctx.strokeStyle = '#1e293b';
ctx.lineWidth = 2;
ctx.stroke();

// 12 Hour Ticks & Numbers
for (let i = 1; i <= 12; i++) {
  const angle = (i * Math.PI) / 6 - Math.PI / 2;
  const tx = Math.cos(angle) * (R - 10);
  const ty = Math.sin(angle) * (R - 10);
  const nx = Math.cos(angle) * (R - 26);
  const ny = Math.sin(angle) * (R - 26);

  ctx.beginPath();
  ctx.arc(tx, ty, 2, 0, Math.PI * 2);
  ctx.fillStyle = '#64748b';
  ctx.fill();

  ctx.fillStyle = i === 12 || i === 1 || i === 3 || i === 6 ? '#38bdf8' : '#94a3b8';
  ctx.font = 'bold 13px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(i), nx, ny);
}

// 60 Minute Dots
for (let m = 0; m < 60; m++) {
  if (m % 5 !== 0) {
    const angle = (m * Math.PI) / 30 - Math.PI / 2;
    const mx = Math.cos(angle) * (R - 6);
    const my = Math.sin(angle) * (R - 6);
    ctx.beginPath();
    ctx.arc(mx, my, 1, 0, Math.PI * 2);
    ctx.fillStyle = '#334155';
    ctx.fill();
  }
}

// Fixed Hour Hand pointing slightly past 12
const hourAngle = -Math.PI / 2 + 0.08;
ctx.beginPath();
ctx.moveTo(0, 0);
ctx.lineTo(Math.cos(hourAngle) * hourHandLen, Math.sin(hourAngle) * hourHandLen);
ctx.strokeStyle = '#64748b';
ctx.lineWidth = 5;
ctx.lineCap = 'round';
ctx.stroke();

// Swept Sector Fill (From 12 o'clock = -π/2 to 1 o'clock = -π/3)
const startAngle = -Math.PI / 2;
const endAngle = -Math.PI / 2 + Math.PI / 6;

if (stepIndex >= 1) {
  const isTarget = stepIndex >= 2;
  const pulse = isTarget ? 0.28 + 0.08 * Math.sin(elapsedTime * 3.5) : 0.18;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, handLen, startAngle, endAngle);
  ctx.closePath();
  ctx.fillStyle = 'rgba(16, 185, 129, ' + pulse + ')';
  ctx.fill();
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 42, startAngle, endAngle);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('θ = 30°', 16, -46);
}

// Initial Minute Hand at 12 o'clock (Dotted reference line)
ctx.beginPath();
ctx.moveTo(0, 0);
ctx.lineTo(0, -handLen);
ctx.strokeStyle = '#475569';
ctx.lineWidth = 2;
ctx.setLineDash([4, 4]);
ctx.stroke();
ctx.setLineDash([]);

// Animated Minute Hand moving from 12 to 1 in step 1, resting at 1 in step 2+
let minuteHandAngle = startAngle;
if (stepIndex === 0) {
  minuteHandAngle = startAngle;
} else if (stepIndex === 1) {
  minuteHandAngle = startAngle + (Math.PI / 6) * stepProgress;
} else {
  minuteHandAngle = endAngle;
}

const mX = Math.cos(minuteHandAngle) * handLen;
const mY = Math.sin(minuteHandAngle) * handLen;

ctx.beginPath();
ctx.moveTo(0, 0);
ctx.lineTo(mX, mY);
ctx.strokeStyle = '#38bdf8';
ctx.lineWidth = 3.5;
ctx.lineCap = 'round';
ctx.stroke();

ctx.beginPath();
ctx.arc(mX, mY, 4, 0, Math.PI * 2);
ctx.fillStyle = '#38bdf8';
ctx.fill();

// Radius label along minute hand (r = 14 cm)
ctx.save();
ctx.translate(mX * 0.52, mY * 0.52);
ctx.rotate(minuteHandAngle + Math.PI / 2);
ctx.fillStyle = '#6ee7b7';
ctx.font = 'bold 12px Arial';
ctx.textAlign = 'center';
ctx.fillText('r = 14 cm', 0, -8);
ctx.restore();

// Center Pin O
ctx.beginPath();
ctx.arc(0, 0, 6, 0, Math.PI * 2);
ctx.fillStyle = '#06b6d4';
ctx.fill();
ctx.strokeStyle = '#ffffff';
ctx.lineWidth = 2;
ctx.stroke();

ctx.fillStyle = '#f8fafc';
ctx.font = 'bold 14px ' + fontFam;
ctx.textAlign = 'right';
ctx.fillText('O', -10, 4);

ctx.restore();`
  },

  // ==========================================
  // QUESTION 4: Chord Subtending Right Angle at Center (r = 10 cm, θ = 90°)
  // ==========================================
  {
    id: 'chord-right-angle',
    title: '11.1.4. A chord of a circle of radius 10 cm subtends a right angle at the centre. Find the area of the corresponding: (i) minor segment (ii) major sector. (Use π = 3.14)',
    fontStyle: 'kalam',
    boardTheme: 'green',
    autoHideQuestion: false,
    steps: [
      {
        id: '0',
        holdSecs: 3,
        text: 'Given:',
        narration: 'A chord AB of a circle of radius ten centimeters subtends a right angle of ninety degrees between radii OA and OB at the centre O.',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-a',
        questionHighlight: 'radius 10 cm'
      },
      {
        id: '1',
        holdSecs: 4,
        text: 'Radius of circle (r) = 10 cm',
        narration: '',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-a',
        questionHighlight: 'radius 10 cm'
      },
      {
        id: '2',
        holdSecs: 4,
        text: 'Angle of the sector (θ) = 90°',
        narration: '',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-a',
        questionHighlight: 'right angle'
      },
      {
        id: '3',
        holdSecs: 4,
        text: 'Given: r = 10 cm,  θ = 90°  (π = 3.14)',
        narration: '',
        col: 'col1',
        boxStyle: 'cyan',
        pinned: true
      },
      {
        id: '4',
        holdSecs: 2,
        text: 'To find out:',
        narration: 'Chord AB divides the circle into a minor segment and a major segment. We must find the minor segment and the major sector.',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-b',
        questionHighlight: '(i) minor segment'
      },
      {
        id: '5',
        holdSecs: 3,
        text: '1. Area of minor segment = ?',
        narration: '',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-b',
        questionHighlight: 'minor segment'
      },
      {
        id: '6',
        holdSecs: 3,
        text: '2. Area of major sector = ?',
        narration: '',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-b',
        questionHighlight: 'major sector'
      },
      {
        id: '7',
        holdSecs: 4,
        text: 'To find: (i) Minor segment = ?   (ii) Major sector = ?',
        narration: '',
        col: 'col1',
        boxStyle: 'cyan',
        pinned: true
      },
      {
        id: '8',
        holdSecs: 6,
        text: '1. Area of minor segment = Area of sector − Area of triangle',
        narration: 'If we subtract right triangle OAB from minor sector OAB, the shaded region left is the minor segment.',
        col: 'col1',
        highlightColor: 'rgba(250, 204, 21, 0.28)'
      },
      {
        id: '9',
        holdSecs: 4,
        text: '= [θ / 360] πr² − Area of triangle',
        narration: '',
        col: 'col1'
      },
      {
        id: '10',
        holdSecs: 6,
        text: '= [θ / 360] πr² − [1 / 2] b × h',
        narration: 'We use the sector area formula, and since triangle OAB is right-angled at O with perpendicular radii OA and OB, its area is half base times height.',
        col: 'col1',
        boxStyle: 'amber'
      },
      {
        id: '11',
        holdSecs: 4,
        text: '= [θ / 360] πr² − [1 / 2] × OA × OB',
        narration: '',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-c'
      },
      {
        id: '12',
        holdSecs: 4,
        text: '= [90 / 360] πr² − [1 / 2] × OA × OB',
        narration: '',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-c'
      },
      {
        id: '13',
        holdSecs: 5,
        text: '= [90 / 360] × 3.14 × 10 cm × 10 cm − [1 / 2] × 10 cm × 10 cm',
        narration: 'Substitute ninety over three-sixty, which is one-fourth, times three point one four times ten squared equals one hundred. Three hundred fourteen divided by four gives seventy-eight point five square centimeters.',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-c'
      },
      {
        id: '14',
        holdSecs: 4,
        text: '= [9\\cancel{0} / 36\\cancel{0}] × 3.14 × 10 cm × 10 cm − [1 / 2] × 10 cm × 10 cm',
        narration: '',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-c'
      },
      {
        id: '15',
        holdSecs: 4,
        text: '= [\\cancel[9×1]{9} / \\cancelb[9×4]{36}] × 3.14 × 10 cm × 10 cm − [1 / 2] × 10 cm × 10 cm',
        narration: '',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-c'
      },
      {
        id: '16',
        holdSecs: 4,
        text: '= [1 / 4] × 3.14 × 10 cm × 10 cm − [1 / 2] × 10 cm × 10 cm',
        narration: '',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-c'
      },
      {
        id: '17',
        holdSecs: 4,
        text: '= [1 / 4] × ==3.14 × 100== cm² − [1 / 2] × 100 cm²',
        narration: '',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-c'
      },
      {
        id: '18',
        holdSecs: 5,
        text: '= [1 / 4] × ==314.== cm² − [1 / \\cancelb[1]{2}] × \\cancel[50]{100} cm²',
        narration: 'Triangle OAB has base ten and height ten, so half of one hundred gives fifty square centimeters.',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-c'
      },
      {
        id: '19',
        holdSecs: 4,
        text: '= 78.5 cm² − 50 cm²',
        narration: '',
        col: 'col1',
        isCallout: true,
        calloutGroup: 'float-c'
      },
      {
        id: '20',
        holdSecs: 4,
        text: 'Area of sector (OAB) = 78.5 cm²',
        narration: '',
        col: 'col1',
        boxStyle: 'cyan',
        pinned: true
      },
      {
        id: '21',
        holdSecs: 3,
        text: 'Area of triangle (△OAB) = 50 cm²',
        narration: 'Subtracting the triangle area from the minor sector gives seventy-eight point five minus fifty, which equals twenty-eight point five square centimeters.',
        col: 'col2',
        isCallout: true,
        calloutGroup: 'float-d'
      },
      {
        id: '22',
        holdSecs: 4,
        text: 'Area of minor segment = 78.5 cm² − 50 cm²',
        narration: '',
        col: 'col2',
        isCallout: true,
        calloutGroup: 'float-d'
      },
      {
        id: '23',
        holdSecs: 5,
        text: '∴ (i) Area of minor segment = 28.5 cm²',
        narration: '',
        col: 'col2',
        boxStyle: 'emerald',
        highlightColor: 'rgba(244, 63, 94, 0.35)'
      },
      {
        id: '24',
        holdSecs: 5,
        text: '2. Area of major sector = Area of circle − Area of minor sector',
        narration: 'For part two, the major sector equals the full circle area minus the minor sector area.',
        col: 'col2',
        boxStyle: 'amber'
      },
      {
        id: '25',
        holdSecs: 4,
        text: '= πr² − 78.5 cm²',
        narration: '',
        col: 'col2'
      },
      {
        id: '26',
        holdSecs: 4,
        text: '= 3.14 × 10 cm × 10 cm − 78.5 cm²',
        narration: 'Circle area is three point one four times ten squared equals three hundred fourteen square centimeters.',
        col: 'col2',
        isCallout: true,
        calloutGroup: 'float-e'
      },
      {
        id: '27',
        holdSecs: 4,
        text: '= ==3.14 × 100== cm² − 78.5 cm²',
        narration: '',
        col: 'col2',
        isCallout: true,
        calloutGroup: 'float-e'
      },
      {
        id: '28',
        holdSecs: 4,
        text: '= ==314.== cm² − 78.5 cm²',
        narration: '',
        col: 'col2',
        isCallout: true,
        calloutGroup: 'float-e'
      },
      {
        id: '29',
        holdSecs: 7,
        text: '∴ (ii) Area of major sector = 235.5 cm²',
        narration: 'Three hundred fourteen minus seventy-eight point five gives two hundred thirty-five point five square centimeters for the major sector.',
        col: 'col2',
        boxStyle: 'emerald',
        highlightColor: 'rgba(16, 185, 129, 0.35)'
      }
    ],
    drawScript: `// Question 4: Chord Subtending Right Angle at Center (r = 10 cm, θ = 90°)
const fontFam = (typeof fontStyle !== 'undefined' && fontStyle === 'handwritten') ? "'Kalam', 'Caveat', cursive, sans-serif" : "Arial, sans-serif";
const R = Math.min(w, h) * 0.33;

const angleA = (3 * Math.PI) / 4;
const angleB = (5 * Math.PI) / 4;
const ptA = { x: R * Math.cos(angleA), y: R * Math.sin(angleA) };
const ptB = { x: R * Math.cos(angleB), y: R * Math.sin(angleB) };

ctx.save();

// Center O
ctx.beginPath();
ctx.arc(0, 0, 5, 0, Math.PI * 2);
ctx.fillStyle = '#06b6d4';
ctx.fill();
ctx.strokeStyle = '#ffffff';
ctx.lineWidth = 2;
ctx.stroke();

ctx.fillStyle = '#f8fafc';
ctx.font = 'bold 14px ' + fontFam;
ctx.textAlign = 'left';
ctx.textBaseline = 'middle';
ctx.fillText('O', 11, 0);

// Full Circle Base Outline
const circP = stepIndex === 0 ? Math.min(1, stepProgress * 1.4) : 1;
ctx.beginPath();
ctx.arc(0, 0, R, 0, Math.PI * 2 * circP);
ctx.strokeStyle = 'rgba(226, 232, 240, 0.52)';
ctx.lineWidth = 2;
ctx.stroke();

// Major Sector Shading (Steps 6, 24-29)
if (stepIndex === 6 || stepIndex >= 24) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, R, angleB, angleA);
  ctx.closePath();
  ctx.fillStyle = stepIndex >= 24 ? 'rgba(56, 189, 248, 0.24)' : 'rgba(56, 189, 248, 0.14)';
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 13px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Major Sector (270°)', R * 0.48, stepIndex === 29 ? -10 : 0);
  if (stepIndex === 29) {
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 14px ' + fontFam;
    ctx.fillText('= 235.5 cm²', R * 0.48, 12);
  }
}

// Minor Sector Highlight & Non-Overlapping Outer Span (Steps 8-20)
const showMinorSector = stepIndex >= 8 && stepIndex <= 20;
if (showMinorSector) {
  const pulse = 0.22 + 0.06 * Math.sin(elapsedTime * 3);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, R, angleA, angleB);
  ctx.closePath();
  ctx.fillStyle = 'rgba(16, 185, 129, ' + pulse + ')';
  ctx.fill();
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Outer emerald span arc embracing BOTH triangle & minor segment cleanly with zero text overlap
  const spanR = R + 14;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, spanR, angleA, angleB);
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2;
  ctx.stroke();
  [angleA, angleB].forEach(ang => {
    ctx.beginPath();
    ctx.moveTo((R + 4) * Math.cos(ang), (R + 4) * Math.sin(ang));
    ctx.lineTo(spanR * Math.cos(ang), spanR * Math.sin(ang));
    ctx.stroke();
  });
  ctx.translate(-(spanR + 12), 0);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 12px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stepIndex >= 20 ? 'Minor Sector (78.5 cm²)' : 'Minor Sector (90°)', 0, 0);
  ctx.restore();
}

// Right Triangle OAB Shading (Steps 8-19, 21)
if ((stepIndex >= 8 && stepIndex <= 19) || stepIndex === 21) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(ptA.x, ptA.y);
  ctx.lineTo(ptB.x, ptB.y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(234, 179, 8, 0.24)';
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 12px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('△ OAB', -R * 0.44, -R * 0.14);
}

// Minor Segment Shading (Steps 4-10, 21-29) — Label strictly INSIDE the minor segment crescent
if ((stepIndex >= 4 && stepIndex <= 10) || stepIndex >= 21) {
  ctx.beginPath();
  ctx.arc(0, 0, R, angleA, angleB);
  ctx.lineTo(ptA.x, ptA.y);
  ctx.closePath();
  ctx.fillStyle = stepIndex >= 21 && stepIndex <= 23 ? 'rgba(244, 63, 94, 0.42)' : 'rgba(244, 63, 94, 0.30)';
  ctx.fill();
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 2;
  ctx.stroke();

  const segFontPx = Math.max(9.5, Math.min(12, Math.round(R * 0.095)));
  ctx.save();
  ctx.translate(-R * 0.855, 0);
  ctx.rotate(-Math.PI / 2);
  ctx.font = 'bold ' + segFontPx + 'px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(9, 13, 22, 0.85)';
  ctx.strokeText('Minor segment', 0, 0);
  ctx.fillStyle = '#fecdd3';
  ctx.fillText('Minor segment', 0, 0);
  ctx.restore();
}

// Radii OA & OB + 90° marker + "r = 10 cm" cleanly rotated along the length of OA and OB
const radP = stepIndex === 0 ? Math.min(1, stepProgress * 1.4) : 1;
ctx.beginPath();
ctx.moveTo(0, 0); ctx.lineTo(ptA.x * radP, ptA.y * radP);
ctx.moveTo(0, 0); ctx.lineTo(ptB.x * radP, ptB.y * radP);
ctx.strokeStyle = '#38bdf8';
ctx.lineWidth = 2.5;
ctx.stroke();

if (radP > 0.6) {
  ctx.beginPath();
  ctx.arc(ptA.x, ptA.y, 4, 0, Math.PI * 2);
  ctx.arc(ptB.x, ptB.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px ' + fontFam;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('A', ptA.x - 8, ptA.y + 10);
  ctx.fillText('B', ptB.x - 8, ptB.y - 8);

  // "r = 10 cm" aligned directly along radius OA (below-right side of OA, clear of triangle interior)
  ctx.save();
  ctx.translate(ptA.x * 0.54, ptA.y * 0.54);
  ctx.rotate(angleA - Math.PI);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 12px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('r = 10 cm', 0, 12);
  ctx.restore();

  // "r = 10 cm" aligned directly along radius OB (above-right side of OB, clear of triangle interior)
  ctx.save();
  ctx.translate(ptB.x * 0.54, ptB.y * 0.54);
  ctx.rotate(angleB - Math.PI);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 12px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('r = 10 cm', 0, -12);
  ctx.restore();

  const sq = 16;
  ctx.beginPath();
  const uA = { x: Math.cos(angleA) * sq, y: Math.sin(angleA) * sq };
  const uB = { x: Math.cos(angleB) * sq, y: Math.sin(angleB) * sq };
  ctx.moveTo(uA.x, uA.y);
  ctx.lineTo(uA.x + uB.x, uA.y + uB.y);
  ctx.lineTo(uB.x, uB.y);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 12px ' + fontFam;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('90°', uA.x + uB.x - 4, 0);
}

// Chord AB (labeled vertically right beside inner lower segment of chord, zero collision with △ OAB or Minor segment)
ctx.beginPath();
ctx.moveTo(ptA.x, ptA.y);
ctx.lineTo(ptB.x, ptB.y);
ctx.strokeStyle = '#ec4899';
ctx.lineWidth = 2.5;
ctx.stroke();

ctx.save();
ctx.translate(ptA.x + 11, R * 0.34);
ctx.rotate(-Math.PI / 2);
ctx.fillStyle = '#f472b6';
ctx.font = 'bold 11px ' + fontFam;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText('Chord AB', 0, 0);
ctx.restore();

ctx.restore();`
  },

  // ==========================================
  // PYTHAGOREAN THEOREM (3, 4, 5 Triangle)
  // ==========================================
  {
    id: 'pythagoras',
    title: 'Pythagorean Theorem: In a right-angled triangle, a² + b² = c² (3, 4, 5 Triangle).',
    steps: [
      { id: '1', holdSecs: 3, text: "Plotting base leg BC of length a = 4 cm...", col: 'col1' },
      { id: '2', holdSecs: 3, text: "Plotting perpendicular leg AC of length b = 3 cm...", col: 'col1' },
      { id: '3', holdSecs: 3, text: "Connecting hypotenuse AB of length c = 5 cm...", col: 'col1' },
      { id: '4', holdSecs: 4, text: "Constructing square on base BC (Area = 4² = 16 cm²)...", col: 'col2' },
      { id: '5', holdSecs: 4, text: "Constructing square on leg AC (Area = 3² = 9 cm²)...", col: 'col2' },
      { id: '6', holdSecs: 5, text: "Constructing square on hypotenuse AB (Area = 5² = 25 cm²)...", col: 'col2' },
      { id: '7', holdSecs: 6, text: "Sum: [a²] + [b²] = 16 + 9 = 25 = [c²] (Q.E.D.)", col: 'col2', highlightColor: 'rgba(250, 204, 21, 0.35)' }
    ],
    drawScript: `// Pythagoras 3-4-5 Animation
const scale = Math.min(w, h) * 0.055;
const a = 4 * scale;
const b = 3 * scale;
const c = 5 * scale;
const C = { x: -scale * 1, y: scale * 2 };
const B = { x: C.x + a, y: C.y };
const A = { x: C.x, y: C.y - b };

if (stepIndex >= 0) {
  ctx.beginPath(); ctx.moveTo(C.x, C.y); ctx.lineTo(B.x, B.y);
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 12px Arial';
  ctx.fillText('a = 4', (C.x + B.x) / 2, C.y + 18);
}

if (stepIndex >= 1) {
  ctx.beginPath(); ctx.moveTo(C.x, C.y); ctx.lineTo(A.x, A.y);
  ctx.strokeStyle = '#ec4899'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ec4899'; ctx.font = 'bold 12px Arial';
  ctx.fillText('b = 3', C.x - 28, (C.y + A.y) / 2);
}

if (stepIndex >= 2) {
  ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y);
  ctx.strokeStyle = '#10b981'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.fillStyle = '#10b981'; ctx.font = 'bold 12px Arial';
  ctx.fillText('c = 5', (A.x + B.x) / 2 + 10, (A.y + B.y) / 2 - 8);
}

if (stepIndex >= 3) {
  ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.fillRect(C.x, C.y, a, a);
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.strokeRect(C.x, C.y, a, a);
  ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 14px Arial'; ctx.textAlign = 'center';
  ctx.fillText('Area = 16', C.x + a / 2, C.y + a / 2 + 5);
}

if (stepIndex >= 4) {
  ctx.fillStyle = 'rgba(236, 72, 153, 0.25)';
  ctx.fillRect(A.x - b, A.y, b, b);
  ctx.strokeStyle = '#ec4899'; ctx.lineWidth = 2; ctx.strokeRect(A.x - b, A.y, b, b);
  ctx.fillStyle = '#ec4899'; ctx.font = 'bold 14px Arial'; ctx.textAlign = 'center';
  ctx.fillText('Area = 9', A.x - b / 2, A.y + b / 2 + 5);
}

if (stepIndex >= 5) {
  const angle = Math.atan2(C.y - B.y, C.x - B.x);
  ctx.save();
  ctx.translate(B.x, B.y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
  ctx.fillRect(0, -c, c, c);
  ctx.strokeStyle = '#10b981'; ctx.lineWidth = 2; ctx.strokeRect(0, -c, c, c);
  ctx.fillStyle = '#10b981'; ctx.font = 'bold 16px Arial'; ctx.textAlign = 'center';
  ctx.fillText('Area = 25', c / 2, -c / 2 + 6);
  ctx.restore();
}`
  },

  // =========================================================================
  // QUESTION 6: 11.1.7 Chord Subtending 120° at Center (r = 12 cm) - Segment Area
  // =========================================================================
  {
    id: 'chord-120-segment',
    title: '11.1.7. A chord of a circle of radius 12 cm subtends an angle of 120° at the centre. Find the area of the corresponding segment of the circle. (Use π = 3.14 and √3 = 1.73)',
    steps: [
      {
        id: '0',
        holdSecs: 8,
        text: "Given: Radius [r] = 12 cm, ∠AOB = 120° (π = 3.14, √3 = 1.73)",
        narration: "A chord of a circle of radius twelve centimeters subtends an angle of one hundred twenty degrees at the centre. Use pi equals three point one four and root three equals one point seven three.",
        col: 'col1',
        highlightColor: 'rgba(56, 189, 248, 0.25)'
      },
      {
        id: '1',
        holdSecs: 6,
        text: "To Find: Area(Segment) = Area(Sector OAB) − Area(△OAB)",
        narration: "We need to find the area of the corresponding minor segment. By cutting away triangle OAB from sector OAB, we obtain the segment.",
        col: 'col1',
        highlightColor: 'rgba(250, 204, 21, 0.35)'
      },
      {
        id: '2',
        holdSecs: 6,
        text: "Part I — Sector OAB = [120 / 360] × 3.14 × 12 × 12",
        narration: "First, find the area of sector OAB using theta over three-sixty times pi r squared: substitute one hundred twenty over three-sixty times three point one four times twelve times twelve.",
        col: 'col1'
      },
      {
        id: '3',
        holdSecs: 6,
        text: "= [1 / 3] × 3.14 × 12 × 12 = 3.14 × 48",
        narration: "Reducing one hundred twenty over three-sixty gives one-third, and twelve divided by three gives four, so we multiply three point one four by forty-eight.",
        col: 'col1'
      },
      {
        id: '4',
        holdSecs: 6,
        text: "∴ Area(Sector OAB) = 150.72 cm²",
        narration: "Multiplying three point one four by forty-eight gives one hundred fifty point seven two square centimeters for sector OAB.",
        col: 'col1',
        highlightColor: 'rgba(56, 189, 248, 0.35)'
      },
      {
        id: '5',
        holdSecs: 7,
        text: "Part II — Draw OX ⊥ AB (bisects 120° → 60°; ∠OAX = 30°)",
        narration: "Now drop perpendicular OX from centre O to chord AB. It bisects the central angle of one hundred twenty degrees into sixty degrees each, making angle OAX thirty degrees.",
        col: 'col2'
      },
      {
        id: '6',
        holdSecs: 7,
        text: "Height: sin(30°) = [OX / 12] ⇒ OX = [1 / 2] × 12 = 6 cm",
        narration: "In right triangle OAX, sine thirty degrees equals OX over twelve. Since sine thirty is one-half, height OX equals six centimeters.",
        col: 'col2'
      },
      {
        id: '7',
        holdSecs: 7,
        text: "Base: cos(30°) = [AX / 12] ⇒ AX = 6√3 ⇒ AB = 12√3 cm",
        narration: "Cosine thirty degrees equals AX over twelve, giving AX equal to six root three centimeters. Since OX bisects chord AB, total base AB equals twelve root three centimeters.",
        col: 'col2'
      },
      {
        id: '8',
        holdSecs: 7,
        text: "Area(△OAB) = [1 / 2] × 12√3 × 6 = 36 × 1.73 = 62.28 cm²",
        narration: "Area of triangle OAB equals half times base twelve root three times height six, which is thirty-six times one point seven three, equal to sixty-two point two eight square centimeters.",
        col: 'col2',
        highlightColor: 'rgba(236, 72, 153, 0.35)'
      },
      {
        id: '9',
        holdSecs: 8,
        text: "∴ Area(Segment) = 150.72 − 62.28 = 88.44 cm² (Q.E.D.)",
        narration: "Subtract the triangle area from the sector area: one hundred fifty point seven two minus sixty-two point two eight gives eighty-eight point four four square centimeters.",
        col: 'col2',
        highlightColor: 'rgba(16, 185, 129, 0.45)'
      }
    ],
    drawScript: `// Question 11.1.7: Chord Subtending 120° at Center (r = 12 cm) - Segment Area
const fontFam = (typeof fontStyle !== 'undefined' && fontStyle === 'handwritten') ? "'Kalam', 'Caveat', cursive, sans-serif" : "Arial, sans-serif";
const R = Math.min(w, h) * 0.35;

const angleA = Math.PI / 2 + (60 * Math.PI / 180); // 150°
const angleB = Math.PI / 2 - (60 * Math.PI / 180); // 30°
const ptA = { x: R * Math.cos(angleA), y: R * Math.sin(angleA) };
const ptB = { x: R * Math.cos(angleB), y: R * Math.sin(angleB) };
const ptX = { x: (ptA.x + ptB.x) / 2, y: (ptA.y + ptB.y) / 2 };

ctx.save();

// Center Point O
ctx.beginPath();
ctx.arc(0, 0, 5, 0, Math.PI * 2);
ctx.fillStyle = '#06b6d4';
ctx.fill();
ctx.strokeStyle = '#ffffff';
ctx.lineWidth = 2;
ctx.stroke();

ctx.fillStyle = '#f8fafc';
ctx.font = 'bold 15px ' + fontFam;
ctx.textAlign = 'right';
ctx.textBaseline = 'bottom';
ctx.fillText('O', -8, -6);

// Circle Outline
const circP = stepIndex === 0 ? Math.min(1, stepProgress * 1.5) : 1;
ctx.beginPath();
ctx.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * circP);
ctx.strokeStyle = '#475569';
ctx.lineWidth = 2.5;
ctx.stroke();

// Radii OA & OB (12 cm)
const radP = stepIndex === 0 ? Math.min(1, stepProgress * 1.4) : 1;
ctx.beginPath();
ctx.moveTo(0, 0); ctx.lineTo(ptA.x * radP, ptA.y * radP);
ctx.moveTo(0, 0); ctx.lineTo(ptB.x * radP, ptB.y * radP);
ctx.strokeStyle = '#38bdf8';
ctx.lineWidth = 3;
ctx.stroke();

if (radP > 0.8) {
  ctx.beginPath();
  ctx.arc(ptA.x, ptA.y, 4.5, 0, Math.PI * 2);
  ctx.arc(ptB.x, ptB.y, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px ' + fontFam;
  ctx.textAlign = 'right';
  ctx.fillText('A', ptA.x - 10, ptA.y + 12);
  ctx.textAlign = 'left';
  ctx.fillText('B', ptB.x + 10, ptB.y + 12);

  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 12px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('r = 12 cm', ptA.x / 2 - 25, ptA.y / 2);
  ctx.fillText('r = 12 cm', ptB.x / 2 + 25, ptB.y / 2);
}

// Central Angle 120° Arc (Steps 0-4)
if (stepIndex <= 4) {
  ctx.beginPath();
  ctx.arc(0, 0, 32, angleB, angleA);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 13px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('120°', 0, 48);
}

// Steps 1-4: Sector OAB Highlight Fill
if (stepIndex >= 1 && stepIndex <= 4) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, R, angleB, angleA, false);
  ctx.closePath();
  ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.stroke();
}

// Chord AB (always visible from Step 1+, highlighted from Step 5+)
if (stepIndex >= 1) {
  ctx.beginPath();
  ctx.moveTo(ptA.x, ptA.y);
  ctx.lineTo(ptB.x, ptB.y);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3.5;
  ctx.stroke();
}

// Step 5+: Perpendicular OX dropped to Chord AB + Bisected 60° & 30°
if (stepIndex >= 5) {
  const p = stepIndex === 5 ? Math.min(1, stepProgress * 1.4) : 1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(ptX.x * p, ptX.y * p);
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  if (p > 0.8) {
    ctx.beginPath();
    ctx.arc(ptX.x, ptX.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#f43f5e';
    ctx.fill();

    ctx.fillStyle = '#f43f5e';
    ctx.font = 'bold 13px ' + fontFam;
    ctx.textAlign = 'center';
    ctx.fillText('X', ptX.x, ptX.y + 18);

    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ptX.x - 10, ptX.y - 10, 10, 10);
    ctx.strokeRect(ptX.x, ptX.y - 10, 10, 10);

    ctx.beginPath();
    ctx.arc(0, 0, 36, Math.PI / 2, angleA);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 36, angleB, Math.PI / 2);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 12px ' + fontFam;
    ctx.textAlign = 'center';
    ctx.fillText('60°', -18, 52);
    ctx.fillText('60°', 18, 52);

    ctx.fillStyle = '#a3e635';
    ctx.font = 'bold 12px ' + fontFam;
    ctx.textAlign = 'left';
    ctx.fillText('30°', ptA.x + 22, ptA.y - 8);
  }
}

// Step 6+: Height OX = 6 cm label
if (stepIndex >= 6) {
  ctx.fillStyle = '#f43f5e';
  ctx.font = 'bold 13px ' + fontFam;
  ctx.textAlign = 'left';
  ctx.fillText('OX = 6 cm', ptX.x + 8, ptX.y / 2);
}

// Step 7+: Base labels (AX = 6√3, BX = 6√3, Total AB = 12√3)
if (stepIndex >= 7) {
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 12px ' + fontFam;
  ctx.textAlign = 'center';
  ctx.fillText('6√3 cm', (ptA.x + ptX.x) / 2, ptA.y + 16);
  ctx.fillText('6√3 cm', (ptX.x + ptB.x) / 2, ptB.y + 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px ' + fontFam;
  ctx.fillText('AB = 12√3 cm', ptX.x, ptX.y + 34);
}

// Step 8: Triangle OAB Highlight Fill
if (stepIndex === 8) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(ptA.x, ptA.y);
  ctx.lineTo(ptB.x, ptB.y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
  ctx.fill();
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

// Step 9+: Shaded Minor Segment (88.44 cm²)
if (stepIndex >= 9) {
  ctx.beginPath();
  ctx.arc(0, 0, R, angleB, angleA, false);
  ctx.lineTo(ptA.x, ptA.y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(16, 185, 129, 0.4)';
  ctx.fill();
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 3.5;
  ctx.shadowColor = '#10b981';
  ctx.shadowBlur = 12;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

ctx.restore();`
  },

  // =========================================================================
  // OPTICS PRESET: Convex Lens Ray Diagram & Real Inverted Image
  // =========================================================================
  {
    id: 'optics-lens',
    title: 'Optics: Refraction through a Convex Lens and Formation of Real Inverted Image (Object beyond 2F₁).',
    steps: [
      { id: '1', holdSecs: 4, text: 'Draw the principal axis passing through optical centre O.', narration: 'First, draw the horizontal principal axis passing through the optical centre O.', col: 'col1' },
      { id: '2', holdSecs: 4, text: 'Place the thin converging convex lens vertically at optical centre O.', narration: 'Place the convex lens vertically at the optical centre O.', col: 'col1' },
      { id: '3', holdSecs: 4, text: 'Mark focal points F₁, F₂ at distance f and 2F₁, 2F₂ at 2f.', narration: 'Mark the focal points F1 and F2, and twice focal points 2F1 and 2F2 symmetrically on both sides.', col: 'col1' },
      { id: '4', holdSecs: 5, text: 'Place erect object AB beyond 2F₁ on the left side of the lens.', narration: 'Place an upright object AB beyond 2F1 on the left side of the convex lens.', col: 'col1' },
      { id: '5', holdSecs: 5, text: 'Ray 1: Parallel to principal axis refracts through focus F₂.', narration: 'The first ray travels parallel to the principal axis and refracts through focus F2.', col: 'col2' },
      { id: '6', holdSecs: 5, text: 'Ray 2: Passing through optical centre O emerges undeviated.', narration: 'The second ray passes straight through the optical centre O without deviation.', col: 'col2' },
      { id: '7', holdSecs: 6, text: 'Intersection A′ between F₂ & 2F₂ forms real, inverted, diminished image A′B′.', narration: 'Where the two refracted rays intersect between F2 and 2F2, a real, inverted, and diminished image A prime B prime is formed.', col: 'col2', highlightColor: 'rgba(16, 185, 129, 0.35)' }
    ],
    drawScript: `// Convex Lens Ray Tracing Diagram
const fontFam = (typeof fontStyle !== 'undefined' && fontStyle === 'handwritten') ? "'Kalam', 'Caveat', cursive, sans-serif" : "Arial, sans-serif";
const f = Math.min(w, h) * 0.16;
const lensH = Math.min(h * 0.36, 130);
const objX = -2.5 * f;
const objH = Math.min(h * 0.22, 68);
// Thin lens formula: 1/v = 1/f + 1/u (u = -2.5f => v = +5/3 f = 1.667f)
const imgX = (5 / 3) * f;
const imgH = objH * (imgX / Math.abs(objX)); // inverted downward (+y)

ctx.save();

// Step 0+: Principal Axis & Optical Centre O
ctx.beginPath();
ctx.moveTo(-w * 0.44, 0);
ctx.lineTo(w * 0.44, 0);
ctx.strokeStyle = '#64748b';
ctx.lineWidth = 1.5;
ctx.stroke();

ctx.beginPath();
ctx.arc(0, 0, 4, 0, Math.PI * 2);
ctx.fillStyle = '#38bdf8';
ctx.fill();
ctx.fillStyle = '#e2e8f0';
ctx.font = 'bold 13px ' + fontFam;
ctx.textAlign = 'center';
ctx.fillText('O', 10, 16);

// Step 1+: Convex Lens
if (stepIndex >= 1) {
  const p = stepIndex === 1 ? Math.min(1, stepProgress * 1.4) : 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12 * p, lensH * p, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

// Step 2+: Focal points F1, 2F1, F2, 2F2
if (stepIndex >= 2) {
  const marks = [
    { x: -2 * f, lbl: '2F₁' },
    { x: -f, lbl: 'F₁' },
    { x: f, lbl: 'F₂' },
    { x: 2 * f, lbl: '2F₂' }
  ];
  marks.forEach(m => {
    ctx.beginPath();
    ctx.arc(m.x, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 12px ' + fontFam;
    ctx.textAlign = 'center';
    ctx.fillText(m.lbl, m.x, 20);
  });
}

// Step 3+: Object AB
if (stepIndex >= 3) {
  ctx.beginPath();
  ctx.moveTo(objX, 0);
  ctx.lineTo(objX, -objH);
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(objX - 6, -objH + 10);
  ctx.lineTo(objX, -objH);
  ctx.lineTo(objX + 6, -objH + 10);
  ctx.stroke();
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 13px ' + fontFam;
  ctx.fillText('A', objX, -objH - 10);
  ctx.fillText('B', objX, 16);
}

// Step 4+: Ray 1 (Parallel to axis -> Focus F2 -> A')
if (stepIndex >= 4) {
  const p = stepIndex === 4 ? stepProgress : 1;
  ctx.beginPath();
  ctx.moveTo(objX, -objH);
  if (p < 0.45) {
    const q = p / 0.45;
    ctx.lineTo(objX + (0 - objX) * q, -objH);
  } else {
    const q = (p - 0.45) / 0.55;
    ctx.lineTo(0, -objH);
    ctx.lineTo(imgX * q, -objH + (imgH + objH) * q);
  }
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

// Step 5+: Ray 2 (Through O undeviated -> A')
if (stepIndex >= 5) {
  const p = stepIndex === 5 ? stepProgress : 1;
  ctx.beginPath();
  ctx.moveTo(objX, -objH);
  ctx.lineTo(objX + (imgX - objX) * p, -objH + (imgH + objH) * p);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

// Step 6+: Real Inverted Image A'B'
if (stepIndex >= 6) {
  ctx.beginPath();
  ctx.moveTo(imgX, 0);
  ctx.lineTo(imgX, imgH);
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(imgX - 5, imgH - 8);
  ctx.lineTo(imgX, imgH);
  ctx.lineTo(imgX + 5, imgH - 8);
  ctx.stroke();
  ctx.fillStyle = '#e879f9';
  ctx.font = 'bold 13px ' + fontFam;
  ctx.fillText("B′", imgX, -10);
  ctx.fillText("A′", imgX, imgH + 16);
}

ctx.restore();`
  }
];

