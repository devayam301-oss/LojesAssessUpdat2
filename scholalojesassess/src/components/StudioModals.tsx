/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { X, Plus, Trash2, Split, Sparkles, BookOpen, Check, Download, Pin, FoldVertical, MessageSquare, Link2, Upload, FileCode2, FileText, Cloud, Users, UserPlus, Lock, Share2, Copy, Minus, Maximize2, Minimize2 } from 'lucide-react';
import { BoardTheme, PresetFontStyle, ProblemPreset, StepAnimLayerMode, StepBoxStyle, StepItem } from '../types';
import { compileDrawScript, compileLessonDrawFn, diagnoseDrawScript, extractDrawScriptCode } from '../utils/drawScriptUtils';
import { computePhraseRevealFraction } from '../utils/speechUtils';
import { CloudLessonRecord, TeamMemberRecord } from '../hooks/useCloudWorkspace';

interface GraphicsModalProps {
  isOpen: boolean;
  onClose: () => void;
  presets: ProblemPreset[];
  currentPresetId: string;
  currentTitle?: string;
  currentSteps?: StepItem[];
  currentBoardTheme?: BoardTheme;
  currentFontStyle?: PresetFontStyle;
  currentStepFontSize?: number;
  currentAutoHideQuestion?: boolean;
  drawScript: string;
  onSelectPreset: (preset: ProblemPreset) => void;
  onApplyScript: (script: string) => void;
  userRole?: 'owner' | 'collaborator';
  userEmail?: string;
  cloudLessons?: CloudLessonRecord[];
  teamMembers?: TeamMemberRecord[];
  isSyncing?: boolean;
  onSaveCloudLesson?: (preset: ProblemPreset, opts?: { isTeamEditable?: boolean; forceNew?: boolean }) => Promise<CloudLessonRecord | null>;
  onDeleteCloudLesson?: (lessonId: string) => Promise<void>;
  onToggleLessonTeamShare?: (lesson: CloudLessonRecord) => Promise<void>;
  onAddTeamMember?: (email: string, name: string) => Promise<void>;
  onToggleTeamMemberActive?: (member: TeamMemberRecord) => Promise<void>;
  onRemoveTeamMember?: (member: TeamMemberRecord) => Promise<void>;
}

const VALID_THEMES: BoardTheme[] = ['green', 'navy', 'slate', 'white'];
const SAVED_LESSONS_KEY = 'devamath.savedLessons.v1';

function loadSavedLessons(): ProblemPreset[] {
  try {
    const raw = localStorage.getItem(SAVED_LESSONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is ProblemPreset =>
        Boolean(p && typeof p.id === 'string' && typeof p.title === 'string' && Array.isArray(p.steps))
    );
  } catch {
    return [];
  }
}

function persistSavedLessons(lessons: ProblemPreset[]) {
  try {
    localStorage.setItem(SAVED_LESSONS_KEY, JSON.stringify(lessons));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeImportedFeed(
  rawText: string,
  fallbackDrawScript: string,
  currentLessonTitle?: string
): ProblemPreset {
  const parsed = JSON.parse(rawText);
  const rawSteps: Record<string, unknown>[] = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.steps)
      ? parsed.steps
      : [];

  if (rawSteps.length === 0) {
    throw new Error('No "steps" array found in feed JSON.');
  }

  const mappedSteps: StepItem[] = rawSteps.map((raw, idx) => {
    const text = String(raw.text ?? '').trim();
    const narration = String(raw.narration ?? raw.voice ?? '').trim();
    const displayHint = String(raw.display ?? raw.spaceMode ?? '').toLowerCase();
    const visualNote = String(raw.visualNote ?? raw.visual ?? '').trim();

    const pinned = Boolean(raw.pinned) || /\bpin(ned)?\b/i.test(displayHint);
    const isSimplification =
      Boolean(raw.isSimplification) || /\b(curtain|simplify|simplification)\b/i.test(displayHint);
    const isCallout = Boolean(raw.isCallout) || /\b(float|callout|popout)\b/i.test(displayHint);
    const calloutGroup = raw.calloutGroup ? String(raw.calloutGroup).trim() : undefined;
    const questionHighlight = raw.questionHighlight ? String(raw.questionHighlight).trim() : undefined;
    const revealAfterPhrase = raw.revealAfterPhrase ? String(raw.revealAfterPhrase).trim() : undefined;
    const colRaw = raw.col;
    const col: 'col1' | 'col2' | 'col3' =
      colRaw === 'col2' || colRaw === 'col3' ? colRaw : 'col1';
    const holdNum = Number(raw.holdSecs);

    const stepObj: StepItem = {
      id: String(raw.id || `s${idx + 1}`),
      holdSecs: Number.isFinite(holdNum) && holdNum >= 1 ? Math.round(holdNum) : 5,
      text,
      col
    };
    if (narration) stepObj.narration = narration;
    if (pinned) stepObj.pinned = true;
    if (isCallout) {
      stepObj.isCallout = true;
      if (calloutGroup) stepObj.calloutGroup = calloutGroup;
    }
    if (isSimplification) stepObj.isSimplification = true;
    if (questionHighlight) stepObj.questionHighlight = questionHighlight;
    if (revealAfterPhrase) stepObj.revealAfterPhrase = revealAfterPhrase;
    if (visualNote) stepObj.visualNote = visualNote;
    const layerRaw = raw.animLayerMode ?? raw.layer;
    const resolvedLayerMode: StepAnimLayerMode | undefined =
      layerRaw === 'add' || layerRaw === 'fresh' || layerRaw === 'stepOnly'
        ? layerRaw
        : undefined;
    const animJsonRaw =
      typeof raw.animJson === 'string'
        ? raw.animJson.trim()
        : raw.animJson && typeof raw.animJson === 'object'
          ? JSON.stringify(raw.animJson, null, 2)
          : Array.isArray(raw.elements)
            ? JSON.stringify({ layer: resolvedLayerMode || 'add', elements: raw.elements }, null, 2)
            : '';
    if (animJsonRaw) stepObj.animJson = animJsonRaw;
    if (resolvedLayerMode) {
      stepObj.animLayerMode = resolvedLayerMode;
    }
    if (typeof raw.animStepIndex === 'number' && Number.isFinite(raw.animStepIndex)) {
      stepObj.animStepIndex = Math.max(0, Math.round(raw.animStepIndex));
    }
    if (raw.boxStyle) stepObj.boxStyle = raw.boxStyle as StepBoxStyle;
    if (raw.highlightColor) stepObj.highlightColor = String(raw.highlightColor);
    if (raw.customColor) stepObj.customColor = String(raw.customColor);
    const customFontNum = Number(raw.customFontSize);
    if (Number.isFinite(customFontNum) && customFontNum >= 10 && customFontNum <= 48) {
      stepObj.customFontSize = Math.round(customFontNum);
    }
    return stepObj;
  });

  if (mappedSteps.every(s => !s.text && !s.narration && !s.visualNote && !s.animJson)) {
    throw new Error('This JSON has steps with no text, voice, or animation. Load your original lesson first before applying layers.');
  }

  const obj = Array.isArray(parsed) ? {} : (parsed as Record<string, unknown>);
  const exerciseStr = obj.exercise ? `${String(obj.exercise).trim()}. ` : '';
  const fallbackTitle = `${exerciseStr}${String(obj.topic || 'Imported Lesson Script')}`.trim();
  const title = String(obj.title || fallbackTitle || 'Imported Lesson Script');
  const fontStyle: PresetFontStyle = obj.fontStyle === 'sans' ? 'sans' : 'kalam';
  const boardTheme: BoardTheme = VALID_THEMES.includes(obj.boardTheme as BoardTheme)
    ? (obj.boardTheme as BoardTheme)
    : 'green';
  const rawStepFont = Number(obj.stepFontSize);
  const stepFontSize =
    Number.isFinite(rawStepFont) && rawStepFont >= 10 && rawStepFont <= 36
      ? Math.round(rawStepFont)
      : undefined;
  const autoHideQuestion =
    typeof obj.autoHideQuestion === 'boolean' ? obj.autoHideQuestion : false;
  const normCmp = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  const isSameLesson = Boolean(currentLessonTitle && normCmp(currentLessonTitle) === normCmp(title));
  const blankDiagramScript =
    '// Diagram canvas ready for this lesson (no old preset diagram kept).\n// Click "1. Copy AI Prompt" above to generate matching animation code.';
  const drawScript =
    typeof obj.drawScript === 'string' && obj.drawScript.trim()
      ? extractDrawScriptCode(obj.drawScript)
      : isSameLesson
        ? fallbackDrawScript
        : blankDiagramScript;

  return {
    id: String(obj.id || `imported-${Date.now()}`),
    title,
    fontStyle,
    boardTheme,
    ...(typeof stepFontSize === 'number' ? { stepFontSize } : {}),
    autoHideQuestion,
    steps: mappedSteps,
    drawScript
  };
}

function buildStepSkeletonScript(steps: StepItem[], presetTitle: string): string {
  const safeTitle = presetTitle.replace(/\n/g, ' ').slice(0, 80);
  const stepBlocks = steps
    .map((s, idx) => {
      const cue = (s.visualNote || s.text || `Step ${idx + 1}`).replace(/\n/g, ' ').slice(0, 90);
      return `// Step ${idx + 1} (stepIndex === ${idx}): ${cue}
if (stepIndex >= ${idx}) {
  // Draw elements introduced on Step ${idx + 1}
  // Use (stepIndex === ${idx} ? stepProgress : 1) for smooth stepwise animation
}`;
    })
    .join('\n\n');

  return `// Stepwise Animation Feed — ${safeTitle}
const fontFam = (typeof fontStyle !== 'undefined' && fontStyle === 'handwritten') ? "'Kalam', 'Caveat', cursive, sans-serif" : "Arial, sans-serif";
const R = Math.min(w, h) * 0.32;

ctx.save();
ctx.strokeStyle = '#38bdf8';
ctx.fillStyle = '#f8fafc';
ctx.lineWidth = 2.2;
ctx.font = 'bold 14px ' + fontFam;

// Base center marker
ctx.beginPath();
ctx.arc(0, 0, 4, 0, Math.PI * 2);
ctx.fill();

${stepBlocks}

ctx.restore();`;
}

function cleanDrawScriptFence(raw: string): string {
  return extractDrawScriptCode(raw);
}

function buildStepwiseAnimationPrompt(steps: StepItem[], presetTitle: string): string {
  const safeTitle = (presetTitle || 'DevAMathLab Lesson').replace(/\s+/g, ' ').trim();
  let cumSecs = 0;
  const lines = steps
    .map((s, idx) => {
      const dur = Math.max(1, Number(s.holdSecs) || 5);
      const tStart = cumSecs;
      const tEnd = tStart + dur;
      cumSecs = tEnd;
      const hasCue = Boolean((s.visualNote || '').trim());
      const isBlankBoard = !s.text?.trim();
      const tag = hasCue || isBlankBoard || idx === 0 ? 'ANIM: ON' : 'ANIM: SYNC/HOLD';
      const boardTxt = s.text?.trim() ? s.text.replace(/\s+/g, ' ').trim() : '(none — voice & diagram focus)';
      const voiceTxt = (s.narration || '').replace(/\s+/g, ' ').trim() || '(none)';
      const cueTxt = (s.visualNote || '').replace(/\s+/g, ' ').trim()
        || (hasCue || isBlankBoard || idx === 0
          ? 'Draw or highlight/animate geometry matching Voice & Board'
          : 'Keep existing diagram steady (optional subtle pulse if referenced)');
      const revTrig = (s.revealAfterPhrase || '').trim();
      let revealLine = '';
      if (revTrig) {
        const revFrac = computePhraseRevealFraction(s.narration, revTrig, dur);
        const revSec = (revFrac * dur).toFixed(1);
        revealLine = `\n  Board Text Appears: after "${revTrig}" (~${revSec}s into step / stepProgress >= ${revFrac.toFixed(2)})`;
      }
      const qHlLine = (s.questionHighlight || '').trim()
        ? `\n  Q-Highlight: "${s.questionHighlight!.trim()}"`
        : '';
      return `stepIndex === ${idx} [${tStart}s–${tEnd}s | dur: ${dur}s | ${tag}]
  Board: ${boardTxt}${revealLine}${qHlLine}
  Voice: ${voiceTxt}
  Visual: ${cueTxt}`;
    })
    .join('\n');

  return `Write DevAMathLab HTML5 Canvas drawScript for this math lesson.
Lesson: ${safeTitle}
Total Steps: ${steps.length} (stepIndex runs 0 to ${Math.max(0, steps.length - 1)}) | Total Duration: ${cumSecs}s

SANDBOX RULES (CRITICAL — FOLLOW EXACTLY):
1. Return ONE single \`\`\`javascript code block containing ONLY the body of function(ctx, w, h, stepIndex, stepProgress, elapsedTime). No outer function wrapper, no extra explanation.
2. Origin (0, 0) is ALREADY at the center of the canvas (w x h). Keep geometry inside safe radius R = Math.min(w, h) * 0.34.
3. Start with:
   const fontFam = (typeof fontStyle !== 'undefined' && fontStyle === 'handwritten') ? "'Kalam', 'Caveat', cursive, sans-serif" : "Arial, sans-serif";
   const R = Math.min(w, h) * 0.34;
   ctx.save();
   and finish with ctx.restore();
4. Dark chalkboard palette: #090d16 dark fill, #38bdf8 cyan, #facc15 yellow, #10b981 emerald, #f472b6 pink, #f8fafc chalk white.
5. STRICT NO-TEXT RULE ON DIAGRAM CANVAS: Draw ONLY geometry (circles, radii, chords, sectors, arcs, lines, angles, highlights) and tiny point/value markers (at most 1–6 chars like "O", "A", "B", "r", "θ", "35mm"). DO NOT draw ANY sentences, step headings, formulas, equations, word labels, legends, or calculation text with ctx.fillText — all text & calculations already belong to the left columns!
6. STEP-TIMER & VOICE SYNCHRONIZATION (IMPORTANT):
   - DevAMathLab advances stepIndex and drives stepProgress from 0.0 -> 1.0 over each step's exact dur seconds listed below.
   - Inside each step k, use if (stepIndex >= k) so earlier geometry stays visible on later steps, and compute sub-timings cleanly via stepProgress (e.g. const stepSec = stepProgress * dur; const p1 = stepIndex === k ? Math.min(1, stepProgress / 0.5) : 1; const p2 = stepIndex === k ? Math.max(0, Math.min(1, (stepProgress - 0.5) / 0.4)) : 1;).
   - Match diagram highlights/strokes to the Voice timeline (and if "Board Text Appears" is noted, finish intro/reading setup before that timestamp and emphasize the given/drawn result from that mark onward).
   - When a step has no new drawing, hold earlier geometry cleanly (or subtle pulse via elapsedTime).

STEP-BY-STEP TIMELINE:
${lines}`;
}

function buildRemakeLayersPrompt(steps: StepItem[], presetTitle: string, existingDrawScript?: string): string {
  const safeTitle = (presetTitle || 'DevAMathLab Lesson').replace(/\s+/g, ' ').trim();
  const stepLines = steps
    .map((s, idx) => {
      const boardTxt = s.text?.trim() ? s.text.replace(/\s+/g, ' ').trim() : '(none)';
      const voiceTxt = (s.narration || '').replace(/\s+/g, ' ').trim() || '(none)';
      const cueTxt = (s.visualNote || '').replace(/\s+/g, ' ').trim() || '(match board & voice)';
      const layerMode = s.animLayerMode || 'add';
      return `stepIndex ${idx} (Step #${idx + 1}, default layer: "${layerMode}"):
  Board: ${boardTxt}
  Voice: ${voiceTxt}
  Visual: ${cueTxt}`;
    })
    .join('\n');

  const cleanLegacy = (existingDrawScript || '').trim();
  const hasLegacyCode =
    Boolean(cleanLegacy) && !/^\/\/\s*Diagram canvas ready/i.test(cleanLegacy);

  return `Convert / remake this DevAMathLab lesson diagram into STANDALONE, DURATION-INDEPENDENT PER-STEP LAYERED ANIMATION JSON.

Lesson: ${safeTitle}
Total Steps: ${steps.length} (stepIndex 0 to ${Math.max(0, steps.length - 1)})

${hasLegacyCode ? `EXISTING DIAGRAM SCRIPT TO CONVERT INTO PER-STEP LAYERS:\n\`\`\`javascript\n${cleanLegacy}\n\`\`\`\n` : ''}STEPS:
${stepLines}

STRICT OUTPUT RULES:
1. Return ONLY ONE valid JSON object (no markdown commentary outside JSON):
   {
     "stepLayers": [
       { "stepIndex": 0, "layer": "add", "elements": [ ... ] },
       { "stepIndex": 1, "layer": "add", "elements": [ ... ] }
     ]
   }
2. NEVER use hardcoded clock seconds (Visualizer sliders and timers control duration dynamically). Every element must use normalized progress "from" and "to" between 0.0 and 1.0 within that step.
3. Layer modes ("layer"):
   - "add" = draw on top of earlier surviving steps (DO NOT duplicate earlier steps' geometry — only draw new items for this step!)
   - "fresh" = clear earlier diagram layers and start a fresh canvas from this step
   - "stepOnly" = temporary highlight/overlay shown only while this step is active
4. Coordinate space: center is (0, 0), safe radius R = 1.0 (keep coordinates roughly inside [-1.1, 1.1]). Degrees: 0=right, 90=down, -90=up.
5. Supported element types:
   - circle: {"type":"circle","x":0,"y":0,"r":1,"stroke":"#38bdf8","fill?":"#090d16","fillOpacity?":0.2,"width":2.5,"from":0,"to":0.75}
   - arc: {"type":"arc","x":0,"y":0,"r":1,"startDeg":0,"endDeg":90,"stroke":"#38bdf8","width":2.5,"from":0,"to":0.8}
   - sector: {"type":"sector","x":0,"y":0,"r":1,"startDeg":-45,"endDeg":45,"stroke":"#38bdf8","fill":"#38bdf8","fillOpacity":0.25,"from":0,"to":0.8}
   - line: {"type":"line","x1":0,"y1":0,"x2":1,"y2":0,"stroke":"#f8fafc","dash?":[5,4],"arrow?":true,"label?":"r","from":0,"to":0.7}
   - point: {"type":"point","x":0,"y":0,"label":"O","color":"#facc15","labelOffset?":[0.12,-0.12],"from":0.7,"to":1}
   - angle: {"type":"angle","cx":0,"cy":0,"r":0.25,"startDeg":0,"endDeg":60,"rightAngle?":false,"label":"60°","color":"#facc15","from":0,"to":0.8}
   - polygon: {"type":"polygon","points":[[-0.8,0.5],[0.8,0.5],[0,-0.7]],"stroke":"#10b981","fill?":"#10b981","fillOpacity?":0.15,"from":0,"to":0.9}
   - rect: {"type":"rect","x":-0.5,"y":-0.3,"w":1,"h":0.6,"stroke":"#38bdf8","fill?":"#090d16","fillOpacity?":0.2,"from":0,"to":0.8}
   - label: {"type":"label","x":0,"y":0,"text":"A","color":"#f8fafc","from":0,"to":1}
   - pulse: {"type":"pulse","x":0,"y":0,"r":0.16,"color":"#facc15","from":0,"to":1}`;
}

export const GraphicsLoaderModal: React.FC<GraphicsModalProps> = ({
  isOpen,
  onClose,
  presets,
  currentPresetId,
  currentTitle,
  currentSteps,
  currentBoardTheme,
  currentFontStyle,
  currentStepFontSize,
  currentAutoHideQuestion,
  drawScript,
  onSelectPreset,
  onApplyScript,
  userRole = 'owner',
  cloudLessons,
  teamMembers = [],
  isSyncing = false,
  onSaveCloudLesson,
  onDeleteCloudLesson,
  onToggleLessonTeamShare,
  onAddTeamMember,
  onToggleTeamMemberActive,
  onRemoveTeamMember
}) => {
  const isCollaborator = userRole === 'collaborator';
  const [savedLessons, setSavedLessons] = useState<ProblemPreset[]>(() => loadSavedLessons());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [shareNewWithTeam, setShareNewWithTeam] = useState<boolean>(true);
  const [inviteEmail, setInviteEmail] = useState<string>('');
  const [inviteName, setInviteName] = useState<string>('');
  const [teamNotice, setTeamNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [showTeamPanel, setShowTeamPanel] = useState<boolean>(false);
  const [draftScript, setDraftScript] = useState(drawScript);
  const [scriptError, setScriptError] = useState<string | null>(null);
  const [feedText, setFeedText] = useState('');
  const [feedStatus, setFeedStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [importedSteps, setImportedSteps] = useState<StepItem[] | null>(null);
  const [importedTitle, setImportedTitle] = useState<string>('');
  const [showAnimPromptBox, setShowAnimPromptBox] = useState(false);
  const [animPromptText, setAnimPromptText] = useState('');
  const [animPromptKind, setAnimPromptKind] = useState<'layers' | 'legacy'>('legacy');
  const [promptTargetLabel, setPromptTargetLabel] = useState('');
  const [promptCopied, setPromptCopied] = useState(false);
  const [previewStepIdx, setPreviewStepIdx] = useState(0);
  const [previewInfo, setPreviewInfo] = useState<{
    error: string | null;
    drewPixels: boolean;
    autoWrapped: boolean;
  }>({ error: null, drewPixels: true, autoWrapped: false });
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showScriptStudio, setShowScriptStudio] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('devamath.openScriptStudio') === '1';
    } catch {
      return false;
    }
  });
  const feedFileRef = useRef<HTMLInputElement | null>(null);
  const studioIframeRef = useRef<HTMLIFrameElement | null>(null);
  const pendingLoadIntoStudioRef = useRef(false);
  const [confirmLoadActive, setConfirmLoadActive] = useState(false);
  const confirmLoadTimerRef = useRef<number | null>(null);
  const wasOpenRef = useRef(false);
  const [winMode, setWinMode] = useState<'maximized' | 'normal' | 'minimized'>(() => {
    try {
      return localStorage.getItem('devamath.graphicsStudioWinMode') === 'normal' ? 'normal' : 'maximized';
    } catch {
      return 'maximized';
    }
  });
  const [lastExpandedMode, setLastExpandedMode] = useState<'maximized' | 'normal'>(() => {
    try {
      return localStorage.getItem('devamath.graphicsStudioWinMode') === 'normal' ? 'normal' : 'maximized';
    } catch {
      return 'maximized';
    }
  });

  const setAndSaveWinMode = (mode: 'maximized' | 'normal') => {
    setWinMode(mode);
    setLastExpandedMode(mode);
    try {
      localStorage.setItem('devamath.graphicsStudioWinMode', mode);
    } catch {}
  };

  React.useEffect(() => {
    try {
      if (showScriptStudio) sessionStorage.setItem('devamath.openScriptStudio', '1');
      else sessionStorage.removeItem('devamath.openScriptStudio');
    } catch {}
  }, [showScriptStudio]);

  React.useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setDraftScript(drawScript);
      setScriptError(null);
      setFeedStatus(null);
      setImportedSteps(null);
      setImportedTitle('');
      setPreviewStepIdx(0);
      setSavedLessons(loadSavedLessons());
      setConfirmDeleteId(null);
      setSavedNotice(null);
      setWinMode(lastExpandedMode);
    } else if (!isOpen) {
      setShowScriptStudio(false);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, drawScript, lastExpandedMode]);

  const activeSteps = currentSteps && currentSteps.length > 0 ? currentSteps : importedSteps || [];

  React.useEffect(() => {
    if (!isOpen || showScriptStudio) return;
    const hasPerStepAnim = activeSteps.some(s => Boolean(s.animJson?.trim()));
    const canvas = previewCanvasRef.current;
    const ctx = canvas?.getContext('2d');

    if (hasPerStepAnim) {
      const fn = compileLessonDrawFn(activeSteps, draftScript);
      setPreviewInfo({
        error: fn ? null : 'Invalid step animation JSON',
        drewPixels: Boolean(fn),
        autoWrapped: false
      });
      if (!canvas || !ctx || !fn) return;
      const pw = canvas.width;
      const ph = canvas.height;
      ctx.clearRect(0, 0, pw, ph);
      ctx.save();
      ctx.translate(pw / 2, ph / 2);
      try {
        (window as unknown as Record<string, unknown>).fontStyle = 'handwritten';
        fn(ctx, pw, ph, previewStepIdx, 1, 1.2);
      } catch {
        // handled cleanly
      }
      ctx.restore();
      return;
    }

    const diag = diagnoseDrawScript(draftScript, previewStepIdx, 1, 1.2);
    setPreviewInfo({
      error: diag.error,
      drewPixels: diag.drewPixels,
      autoWrapped: diag.autoWrapped
    });
    if (!canvas || !ctx) return;
    const pw = canvas.width;
    const ph = canvas.height;
    ctx.clearRect(0, 0, pw, ph);
    if (!diag.normalized || diag.error) return;
    const fn = compileDrawScript(diag.normalized);
    if (!fn) return;
    ctx.save();
    ctx.translate(pw / 2, ph / 2);
    try {
      (window as unknown as Record<string, unknown>).fontStyle = 'handwritten';
      fn(ctx, pw, ph, previewStepIdx, 1, 1.2);
    } catch {
      // handled by diagnoseDrawScript
    }
    ctx.restore();
  }, [isOpen, showScriptStudio, draftScript, previewStepIdx, activeSteps]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onMsg = async (ev: MessageEvent) => {
      if (ev.data && ev.data.type === 'DEVAMATH_DRAFT_DRAW_SCRIPT' && typeof ev.data.drawScript === 'string') {
        if (!isCollaborator) {
          setDraftScript(ev.data.drawScript);
          setScriptError(null);
        }
        return;
      }
      if (ev.data && ev.data.type === 'DEVAMATH_IMPORT_ASSESSMENT' && ev.data.payload) {
        try {
          const p = ev.data.payload as { title?: string; questions?: unknown[] };
          const qs = Array.isArray(p.questions) ? p.questions : [];
          if (qs.length > 0) {
            const raw = localStorage.getItem('devamath.assessmentDecks.v1');
            const existing = raw ? JSON.parse(raw) : [];
            const list = Array.isArray(existing) ? existing : [];
            const deck = {
              id: `deck-${Date.now()}`,
              title: String(p.title || 'Assessment Presentation'),
              boardTheme: currentBoardTheme || 'slate',
              fontStyle: currentFontStyle || 'kalam',
              questions: qs,
              updatedAtMs: Date.now()
            };
            localStorage.setItem('devamath.assessmentDecks.v1', JSON.stringify([deck, ...list]));
            try {
              localStorage.setItem('devamath.thinkSolveBridge.v1', JSON.stringify(deck));
            } catch {
              // ignore storage quota overflow
            }
            setFeedStatus({
              ok: true,
              msg: `Saved Assessment "${deck.title}" (${qs.length} questions)! Switch to Assessment in the top bar to present it.`
            });
            if (!ev.data.keepOpen) {
              setShowScriptStudio(false);
            }
          }
        } catch {
          setFeedStatus({ ok: false, msg: 'Failed to save assessment deck from Script Studio.' });
        }
        return;
      }
      if (
        ev.data &&
        (ev.data.type === 'DEVAMATH_IMPORT_FEED' || ev.data.type === 'DEVAMATH_SYNC_ONLY') &&
        ev.data.payload
      ) {
        const isSilentSync = ev.data.type === 'DEVAMATH_SYNC_ONLY';
        const jsonStr = JSON.stringify(ev.data.payload, null, 2);
        setFeedText(jsonStr);
        try {
          const hasEmbeddedDraw = Boolean(
            typeof ev.data.payload.drawScript === 'string' && ev.data.payload.drawScript.trim()
          );
          const normalized = normalizeImportedFeed(jsonStr, draftScript, currentTitle);
          if (isCollaborator) {
            // Preserve existing Owner drawScript if editing a cloud lesson; never accept pasted drawScript from collaborator
            const existingCloud = cloudLessons?.find(
              l => l.id === currentPresetId || l.title.trim().toLowerCase() === normalized.title.trim().toLowerCase()
            );
            normalized.drawScript = existingCloud ? existingCloud.drawScript : '';
          }
          const forceNew = Boolean(ev.data.forceNew);
          if (forceNew) {
            normalized.id = `lesson-${Date.now()}`;
          }
          setDraftScript(normalized.drawScript);
          setImportedSteps(normalized.steps);
          setImportedTitle(normalized.title);
          if (forceNew && onSaveCloudLesson) {
            try {
              const savedNew = await onSaveCloudLesson(normalized, {
                isTeamEditable: isCollaborator ? true : shareNewWithTeam,
                forceNew: true
              });
              onSelectPreset(savedNew || normalized);
            } catch {
              onSelectPreset(normalized);
            }
          } else {
            onSelectPreset(normalized);
            if (!isSilentSync && onSaveCloudLesson) {
              void onSaveCloudLesson(normalized, {
                isTeamEditable: isCollaborator ? true : shareNewWithTeam
              }).catch(() => {});
            } else if (!isSilentSync && !onSaveCloudLesson) {
              setSavedLessons(prev => {
                const idx = prev.findIndex(
                  l => l.id === normalized.id || l.title.trim().toLowerCase() === normalized.title.trim().toLowerCase()
                );
                const next =
                  idx >= 0
                    ? prev.map((l, i) => (i === idx ? { ...normalized, id: l.id } : l))
                    : [normalized, ...prev];
                persistSavedLessons(next);
                return next;
              });
            }
          }
          const pinCount = normalized.steps.filter(s => s.pinned).length;
          const floatCount = normalized.steps.filter(s => s.isCallout).length;
          const curtainCount = normalized.steps.filter(s => s.isSimplification).length;
          setFeedStatus({
            ok: true,
            msg: `${isSilentSync ? 'Synced' : forceNew ? 'Saved as NEW Lesson &' : 'Imported & Saved'} ${normalized.steps.length} steps from Script Studio (Pin: ${pinCount}, Float: ${floatCount}, Curtain: ${curtainCount}). ${
              hasEmbeddedDraw && !isCollaborator
                ? 'Diagram animation preserved!'
                : isCollaborator
                  ? 'Preview updated!'
                  : 'Click "1. Copy AI Prompt" below for a matching diagram!'
            }`
          });
          if (!isSilentSync) {
            setShowScriptStudio(false);
            if (hasEmbeddedDraw || isCollaborator || forceNew) {
              onClose();
            }
          }
        } catch (err) {
          if (!isSilentSync) setShowScriptStudio(false);
          setFeedStatus({
            ok: false,
            msg: err instanceof Error ? err.message : 'Failed to import feed from Script Studio.'
          });
        }
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [isOpen, draftScript, currentTitle, currentPresetId, isCollaborator, cloudLessons, shareNewWithTeam, onSaveCloudLesson, onSelectPreset, onClose]);

  const contextTitle = currentTitle || importedTitle || 'DevAMathLab Lesson';
  const postLessonContextToStudio = React.useCallback(() => {
    const win = studioIframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: 'DEVAMATH_SET_LESSON_CONTEXT',
        payload: {
          id: currentPresetId,
          title: contextTitle,
          fontStyle: currentFontStyle,
          boardTheme: currentBoardTheme
        }
      },
      '*'
    );
  }, [currentPresetId, contextTitle, currentFontStyle, currentBoardTheme]);

  React.useEffect(() => {
    if (showScriptStudio) {
      postLessonContextToStudio();
    }
  }, [showScriptStudio, postLessonContextToStudio]);

  if (!isOpen) return null;

  const stripCodeFences = (raw: string) =>
    raw
      .trim()
      .replace(/^```(?:json|js|javascript)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

  const upsertSavedLessons = (incoming: ProblemPreset[]) => {
    if (incoming.length === 0) return;
    setSavedLessons(prev => {
      let next = [...prev];
      for (const item of incoming) {
        const idx = next.findIndex(
          l => l.id === item.id || l.title.trim().toLowerCase() === item.title.trim().toLowerCase()
        );
        if (idx >= 0) {
          next = next.map((l, i) => (i === idx ? { ...item, id: l.id } : l));
        } else {
          next = [item, ...next];
        }
      }
      persistSavedLessons(next);
      return next;
    });
  };

  const loadFeedString = (raw: string) => {
    const trimmed = stripCodeFences(raw);
    if (!trimmed) {
      setFeedStatus({ ok: false, msg: 'Paste the lesson JSON, saved lessons backup, or choose .json file(s) first.' });
      return;
    }
    if (/^\s*Write\s+DevAMathLab\b/i.test(trimmed) || /STEP-BY-STEP TIMELINE:/i.test(trimmed)) {
      setFeedStatus({
        ok: false,
        msg: 'That is the AI Animation Prompt (not JSON). Paste that prompt into ChatGPT / Gemini / Claude Free first.'
      });
      return;
    }
    try {
      const parsed = JSON.parse(trimmed);

      // 1. Step Layers Remake JSON: { stepLayers: [...] }, { layers: [...] }, { steps: [layers-only] }, or array of layer objects
      const isLayerOnlyItem = (item: unknown): item is Record<string, unknown> => {
        if (!item || typeof item !== 'object') return false;
        const r = item as Record<string, unknown>;
        const hasTextContent =
          (typeof r.text === 'string' && r.text.trim().length > 0) ||
          (typeof r.narration === 'string' && r.narration.trim().length > 0) ||
          (typeof r.voice === 'string' && r.voice.trim().length > 0);
        if (hasTextContent) return false;
        return (
          typeof r.stepIndex === 'number' ||
          typeof r.stepIndex === 'string' ||
          typeof r.stepNumber === 'number' ||
          typeof r.step === 'number' ||
          Array.isArray(r.elements) ||
          Boolean(r.animJson) ||
          typeof r.script === 'string'
        );
      };

      let rawStepLayers: Record<string, unknown>[] | null = null;
      if (!Array.isArray(parsed) && parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        if (Array.isArray(obj.stepLayers)) {
          rawStepLayers = obj.stepLayers as Record<string, unknown>[];
        } else if (Array.isArray(obj.layers) && obj.layers.length > 0 && obj.layers.every(isLayerOnlyItem)) {
          rawStepLayers = obj.layers as Record<string, unknown>[];
        } else if (Array.isArray(obj.steps) && obj.steps.length > 0 && obj.steps.every(isLayerOnlyItem)) {
          rawStepLayers = obj.steps as Record<string, unknown>[];
        }
      } else if (Array.isArray(parsed) && parsed.length > 0 && parsed.every(isLayerOnlyItem)) {
        rawStepLayers = parsed as Record<string, unknown>[];
      }

      if (rawStepLayers) {
        const baseSteps = currentSteps && currentSteps.length > 0 ? currentSteps : importedSteps || [];
        if (baseSteps.length === 0) {
          setFeedStatus({
            ok: false,
            msg: 'Load your original lesson first before applying stepLayers JSON.'
          });
          return;
        }
        if (baseSteps.every(s => !s.text.trim() && !s.narration?.trim())) {
          const realSaved = savedLessons.find(
            l => l.steps.length === baseSteps.length && l.steps.some(s => Boolean(s.text?.trim()))
          );
          setFeedStatus({
            ok: false,
            msg: realSaved
              ? `Active lesson has empty step text! Click your original "${realSaved.title}" card in Saved Lessons above first, then re-apply these layers.`
              : 'Active lesson has empty step text! Click your original lesson in Saved Lessons above first, then re-apply these layers.'
          });
          return;
        }

        const hasZeroStepField = rawStepLayers.some(item => Number(item.step) === 0);
        let appliedCount = 0;
        const updatedSteps = baseSteps.map((st, idx) => {
          let match = rawStepLayers!.find(item => {
            if (item.stepIndex !== undefined && item.stepIndex !== null && item.stepIndex !== '') {
              return Number(item.stepIndex) === idx;
            }
            if (item.stepNumber !== undefined && item.stepNumber !== null && item.stepNumber !== '') {
              return Number(item.stepNumber) === idx + 1;
            }
            if (typeof item.step === 'number') {
              return hasZeroStepField ? item.step === idx : item.step === idx + 1;
            }
            return false;
          });
          if (!match && rawStepLayers!.every(item => item.stepIndex === undefined && item.stepNumber === undefined && item.step === undefined)) {
            match = rawStepLayers![idx];
          }
          if (!match) return st;
          const layerRaw = match.animLayerMode ?? match.layer;
          const layerMode: StepAnimLayerMode =
            layerRaw === 'fresh' || layerRaw === 'stepOnly' || layerRaw === 'add'
              ? layerRaw
              : st.animLayerMode || 'add';
          let animJsonStr = '';
          if (typeof match.animJson === 'string' && match.animJson.trim()) {
            animJsonStr = match.animJson.trim();
          } else if (match.animJson && typeof match.animJson === 'object') {
            animJsonStr = JSON.stringify(match.animJson, null, 2);
          } else if (Array.isArray(match.elements)) {
            animJsonStr = JSON.stringify({ layer: layerMode, elements: match.elements }, null, 2);
          } else if (typeof match.script === 'string' && match.script.trim()) {
            animJsonStr = match.script.trim();
          }
          if (!animJsonStr) return st;
          appliedCount++;
          return {
            ...st,
            animLayerMode: layerMode,
            animJson: animJsonStr
          };
        });
        if (appliedCount === 0) {
          setFeedStatus({
            ok: false,
            msg: 'No matching stepIndex entries found in stepLayers JSON.'
          });
          return;
        }
        const updatedPreset: ProblemPreset = {
          id: currentPresetId || `saved-${Date.now()}`,
          title: currentTitle || importedTitle || 'DevAMathLab Lesson',
          fontStyle: currentFontStyle || 'kalam',
          boardTheme: currentBoardTheme || 'green',
          ...(typeof currentStepFontSize === 'number' ? { stepFontSize: currentStepFontSize } : {}),
          autoHideQuestion: currentAutoHideQuestion ?? false,
          steps: updatedSteps,
          drawScript: draftScript.trim() ? draftScript : drawScript
        };
        setImportedSteps(updatedSteps);
        onSelectPreset(updatedPreset);
        if (!onSaveCloudLesson) {
          upsertSavedLessons([updatedPreset]);
        }
        setFeedStatus({
          ok: true,
          msg: `Updated "${updatedPreset.title}" with standalone per-step layers on ${appliedCount} of ${updatedSteps.length} steps! Press Play or open Steps Manager to inspect.`
        });
        return;
      }

      // 2. Multi-lesson library backup: Array of lessons [{ title, steps, ... }] or { savedLessons/lessons/presets: [...] }
      const rawLessonsList: Record<string, unknown>[] | null = Array.isArray(parsed) &&
        parsed.length > 0 &&
        parsed.every(item => item && typeof item === 'object' && Array.isArray((item as Record<string, unknown>).steps))
        ? (parsed as Record<string, unknown>[])
        : !Array.isArray(parsed) &&
            parsed &&
            typeof parsed === 'object' &&
            (Array.isArray((parsed as Record<string, unknown>).savedLessons) ||
              Array.isArray((parsed as Record<string, unknown>).lessons) ||
              Array.isArray((parsed as Record<string, unknown>).presets))
          ? (((parsed as Record<string, unknown>).savedLessons ||
              (parsed as Record<string, unknown>).lessons ||
              (parsed as Record<string, unknown>).presets) as Record<string, unknown>[])
          : null;

      if (rawLessonsList) {
        const normalizedList: ProblemPreset[] = [];
        for (const rawItem of rawLessonsList) {
          try {
            normalizedList.push(normalizeImportedFeed(JSON.stringify(rawItem), ''));
          } catch {
            // Skip malformed lesson entries
          }
        }
        if (normalizedList.length === 0) {
          throw new Error('No valid lessons with steps found in library JSON.');
        }
        if (!onSaveCloudLesson) {
          upsertSavedLessons(normalizedList);
        }
        const first = normalizedList[0];
        setDraftScript(first.drawScript);
        setImportedSteps(first.steps);
        setImportedTitle(first.title);
        onSelectPreset(first);
        setFeedStatus({
          ok: true,
          msg: `Restored ${normalizedList.length} saved lesson${normalizedList.length === 1 ? '' : 's'} into Saved Lessons and loaded "${first.title}"!`
        });
        return;
      }

      // 3. Single Lesson JSON or Steps Array
      const normalized = normalizeImportedFeed(trimmed, draftScript, currentTitle);
      const hasEmbeddedDraw = Boolean(
        !Array.isArray(parsed) &&
          typeof parsed?.drawScript === 'string' &&
          parsed.drawScript.trim()
      );
      const hasPerStepAnim = normalized.steps.some(s => Boolean(s.animJson?.trim()));
      setDraftScript(normalized.drawScript);
      setImportedSteps(normalized.steps);
      setImportedTitle(normalized.title);
      onSelectPreset(normalized);
      if (!onSaveCloudLesson) {
        upsertSavedLessons([normalized]);
      }

      const pinCount = normalized.steps.filter(s => s.pinned).length;
      const floatCount = normalized.steps.filter(s => s.isCallout).length;
      const curtainCount = normalized.steps.filter(s => s.isSimplification).length;
      setFeedStatus({
        ok: true,
        msg: `Loaded & saved ${normalized.steps.length} steps (Pin: ${pinCount}, Float: ${floatCount}, Curtain: ${curtainCount}). ${
          hasPerStepAnim
            ? 'Per-step layered animations loaded!'
            : hasEmbeddedDraw
              ? 'Embedded diagram loaded! Click "Remake as Layers (AI)" below to convert it into per-step layers.'
              : 'Now paste or generate animation below.'
        }`
      });
    } catch (err) {
      setFeedStatus({
        ok: false,
        msg: err instanceof Error ? `Invalid JSON feed: ${err.message}` : 'Invalid JSON feed.'
      });
    }
  };

  const handleFeedFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    if (files.length === 1) {
      const content = await files[0].text();
      setFeedText(content);
      loadFeedString(content);
      return;
    }
    const importedBatch: ProblemPreset[] = [];
    for (const file of files) {
      try {
        const content = stripCodeFences(await file.text());
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed) && parsed.every(x => x && Array.isArray(x.steps))) {
          for (const item of parsed) {
            importedBatch.push(normalizeImportedFeed(JSON.stringify(item), ''));
          }
        } else {
          importedBatch.push(normalizeImportedFeed(content, ''));
        }
      } catch {
        // skip invalid file
      }
    }
    if (importedBatch.length === 0) {
      setFeedStatus({ ok: false, msg: 'None of the selected .json files contained valid lessons.' });
      return;
    }
    if (!onSaveCloudLesson) {
      upsertSavedLessons(importedBatch);
    }
    const first = importedBatch[0];
    setDraftScript(first.drawScript);
    setImportedSteps(first.steps);
    setImportedTitle(first.title);
    onSelectPreset(first);
    setFeedStatus({
      ok: true,
      msg: `Imported & saved ${importedBatch.length} lesson(s) from ${files.length} files! Loaded "${first.title}".`
    });
  };

  const activeTitle = currentTitle || importedTitle || 'DevAMathLab Lesson';

  const handleCopyAnimPrompt = async () => {
    if (activeSteps.length === 0) return;
    const prompt = buildStepwiseAnimationPrompt(activeSteps, activeTitle);
    setAnimPromptKind('legacy');
    setPromptTargetLabel(`${activeTitle} (${activeSteps.length} steps)`);
    setAnimPromptText(prompt);
    try {
      await navigator.clipboard.writeText(prompt);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 2500);
    } catch {
      setShowAnimPromptBox(true);
    }
  };

  const handleCopyRemakeLayersPrompt = async () => {
    let targetSteps = activeSteps;
    let targetTitle = activeTitle;
    let targetDraw = draftScript.trim() ? draftScript : drawScript;

    // If user pasted a single lesson JSON in the Import box and forgot to click "Load Pasted JSON", load it automatically
    const pastedTrimmed = stripCodeFences(feedText);
    if (pastedTrimmed) {
      try {
        const pastedParsed = JSON.parse(pastedTrimmed);
        const isStepLayers =
          !Array.isArray(pastedParsed) &&
          pastedParsed &&
          Array.isArray((pastedParsed as Record<string, unknown>).stepLayers);
        const isMultiLesson =
          (Array.isArray(pastedParsed) &&
            pastedParsed.length > 0 &&
            pastedParsed.every(x => x && Array.isArray((x as Record<string, unknown>).steps))) ||
          (!Array.isArray(pastedParsed) &&
            pastedParsed &&
            (Array.isArray((pastedParsed as Record<string, unknown>).savedLessons) ||
              Array.isArray((pastedParsed as Record<string, unknown>).lessons) ||
              Array.isArray((pastedParsed as Record<string, unknown>).presets)));
        if (!isStepLayers && !isMultiLesson) {
          const norm = normalizeImportedFeed(pastedTrimmed, draftScript, currentTitle);
          const normCmp = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
          if (normCmp(norm.title) !== normCmp(activeTitle) || norm.steps.length !== activeSteps.length) {
            setDraftScript(norm.drawScript);
            setImportedSteps(norm.steps);
            setImportedTitle(norm.title);
            onSelectPreset(norm);
            if (!onSaveCloudLesson) {
              upsertSavedLessons([norm]);
            }
            setFeedStatus({
              ok: true,
              msg: `Loaded & saved "${norm.title}" (${norm.steps.length} steps) and generated its Layer-Remake prompt below.`
            });
          }
          targetSteps = norm.steps;
          targetTitle = norm.title;
          targetDraw = norm.drawScript;
        }
      } catch {
        // Ignore non-lesson text in feedText and use active lesson
      }
    }

    if (targetSteps.length === 0) return;
    const prompt = buildRemakeLayersPrompt(targetSteps, targetTitle, targetDraw);
    setAnimPromptKind('layers');
    setPromptTargetLabel(`${targetTitle} (${targetSteps.length} steps)`);
    setAnimPromptText(prompt);
    setShowAnimPromptBox(true);
    try {
      await navigator.clipboard.writeText(prompt);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 2500);
    } catch {
      // Prompt is already shown in showAnimPromptBox for manual copy
    }
  };

  const handleCopyShownPrompt = async () => {
    if (!animPromptText) return;
    try {
      await navigator.clipboard.writeText(animPromptText);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 2500);
    } catch {
      // User can select and copy directly from textarea
    }
  };

  const handleExportSavedLessons = () => {
    const listToExport: ProblemPreset[] =
      displayedLessons.length > 0
        ? displayedLessons
        : activeSteps.length > 0
          ? [
              {
                id: currentPresetId || `lesson-${Date.now()}`,
                title: activeTitle,
                fontStyle: currentFontStyle || 'kalam',
                boardTheme: currentBoardTheme || 'green',
                ...(typeof currentStepFontSize === 'number' ? { stepFontSize: currentStepFontSize } : {}),
                autoHideQuestion: currentAutoHideQuestion ?? false,
                steps: activeSteps.map(s => ({ ...s })),
                drawScript: draftScript.trim() ? draftScript : drawScript
              }
            ]
          : [];
    if (listToExport.length === 0) {
      setSavedNotice('No saved lessons to export yet.');
      setTimeout(() => setSavedNotice(null), 2500);
      return;
    }
    const blob = new Blob([JSON.stringify(listToExport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devamath-saved-lessons-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSavedNotice(`Exported ${listToExport.length} lesson${listToExport.length === 1 ? '' : 's'} as .json backup!`);
    setTimeout(() => setSavedNotice(null), 3000);
  };

  const handleApply = () => {
    const diag = diagnoseDrawScript(draftScript, previewStepIdx, 1, 1.2);
    if (diag.error) {
      setScriptError(diag.error);
      return;
    }
    setDraftScript(diag.normalized);
    setScriptError(null);
    onApplyScript(diag.normalized);
    onClose();
  };

  const postActiveLessonToStudio = () => {
    const win = studioIframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: 'DEVAMATH_LOAD_INTO_STUDIO',
        payload: {
          id: currentPresetId,
          title: activeTitle,
          fontStyle: currentFontStyle,
          boardTheme: currentBoardTheme,
          stepFontSize: currentStepFontSize,
          autoHideQuestion: currentAutoHideQuestion,
          steps: activeSteps,
          drawScript: isCollaborator ? '' : draftScript.trim() ? draftScript : drawScript,
          restrictedCollaborator: isCollaborator
        }
      },
      '*'
    );
  };

  const isMinimized = winMode === 'minimized';
  const isMaximized = winMode === 'maximized';

  if (showScriptStudio) {
    return (
      <div
        className={
          isMinimized
            ? 'fixed bottom-4 right-4 z-50 max-w-[94vw]'
            : `fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm ${isMaximized ? 'p-0' : 'p-3'}`
        }
      >
        <div
          className={
            isMinimized
              ? 'bg-[#0b1915] border border-emerald-500/80 rounded-xl shadow-2xl flex flex-col overflow-hidden'
              : `${isMaximized ? 'w-screen h-screen rounded-none border-0' : 'w-[92vw] max-w-7xl h-[90vh] rounded-xl border border-emerald-700/70'} bg-[#0b1915] shadow-2xl flex flex-col overflow-hidden transition-all duration-150`
          }
        >
          <div
            onDoubleClick={() => {
              if (isMinimized) setWinMode(lastExpandedMode);
              else setAndSaveWinMode(isMaximized ? 'normal' : 'maximized');
            }}
            className="bg-slate-900 px-3 py-2 flex items-center justify-between gap-2 flex-wrap border-b border-slate-700 select-none"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
              <FileText className="w-4 h-4 shrink-0" />
              <span>
                Schola Lojes Script Studio (Lesson · AI Writer · Assessment)
                {isCollaborator ? ' — Collaborator Storyboard Mode' : ''}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {!isMinimized && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (!confirmLoadActive) {
                        setConfirmLoadActive(true);
                        if (confirmLoadTimerRef.current) window.clearTimeout(confirmLoadTimerRef.current);
                        confirmLoadTimerRef.current = window.setTimeout(() => setConfirmLoadActive(false), 4500);
                        return;
                      }
                      setConfirmLoadActive(false);
                      if (confirmLoadTimerRef.current) window.clearTimeout(confirmLoadTimerRef.current);
                      postActiveLessonToStudio();
                    }}
                    className={`px-2.5 py-1 rounded text-white text-xs font-semibold transition ${
                      confirmLoadActive
                        ? 'bg-amber-600 hover:bg-amber-500 ring-2 ring-amber-300/70'
                        : 'bg-sky-700 hover:bg-sky-600'
                    }`}
                    title="Pulls the current DevAMathLab board INTO Script Studio (auto-backs up your current Studio draft first)"
                  >
                    {confirmLoadActive
                      ? '⚠ Replace Studio Draft? Click Again to Confirm'
                      : '⬇ Pull Active Board into Studio'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmLoadActive(false);
                      setShowScriptStudio(false);
                    }}
                    className="px-3 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-semibold transition"
                    title="Hides Script Studio without erasing your draft (use Open Script Studio to return to it)"
                  >
                    {isCollaborator ? '← Back to Team Lessons' : '← Back to Presets & drawScript'}
                  </button>
                </>
              )}
              <div className="flex items-center gap-1 pl-1 border-l border-slate-700/80">
                {isMinimized ? (
                  <button
                    type="button"
                    onClick={() => setWinMode(lastExpandedMode)}
                    className="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 transition"
                    title="Restore Script Studio"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Restore</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setWinMode('minimized')}
                    className="p-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 transition"
                    title="Minimize (keeps draft open while you check main board)"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAndSaveWinMode(isMaximized && !isMinimized ? 'normal' : 'maximized')}
                  className="p-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 transition"
                  title={isMaximized && !isMinimized ? 'Restore Window Size' : 'Full-Screen Workspace'}
                >
                  {isMaximized && !isMinimized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmLoadActive(false);
                    setShowScriptStudio(false);
                    onClose();
                  }}
                  className="p-1.5 rounded bg-slate-700 hover:bg-rose-600 text-slate-200 hover:text-white transition"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
          <iframe
            ref={studioIframeRef}
            src="./Lesson_Script_Studio.html"
            title="Schola Lojes Script Studio"
            allow="microphone"
            onLoad={() => {
              const win = studioIframeRef.current?.contentWindow;
              if (win) {
                win.postMessage({ type: 'DEVAMATH_SET_ROLE', restrictedCollaborator: isCollaborator }, '*');
                postLessonContextToStudio();
              }
              if (pendingLoadIntoStudioRef.current) {
                pendingLoadIntoStudioRef.current = false;
                postActiveLessonToStudio();
              }
            }}
            className={isMinimized ? 'hidden' : 'w-full flex-1 border-0 bg-[#0b1915]'}
          />
        </div>
      </div>
    );
  }

  const displayedLessons: (ProblemPreset | CloudLessonRecord)[] = cloudLessons ?? savedLessons;

  return (
    <div
      className={
        isMinimized
          ? 'fixed bottom-4 right-4 z-50 max-w-[94vw]'
          : `fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm ${isMaximized ? 'p-1.5' : 'p-4'}`
      }
    >
      <div
        className={
          isMinimized
            ? 'bg-[#111827] border border-indigo-500/80 rounded-xl shadow-2xl flex flex-col overflow-hidden'
            : `${isMaximized ? 'w-[99vw] h-[98vh] max-w-none max-h-none' : 'w-[92vw] max-w-6xl max-h-[90vh]'} bg-[#111827] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden transition-all duration-150`
        }
      >
        <div
          onDoubleClick={() => {
            if (isMinimized) setWinMode(lastExpandedMode);
            else setAndSaveWinMode(isMaximized ? 'normal' : 'maximized');
          }}
          className="bg-slate-800 px-4 py-3 flex items-center justify-between gap-2 flex-wrap border-b border-slate-700 select-none"
        >
          <div className="flex items-center gap-2 text-base font-bold text-slate-100">
            <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
            <span>
              {isCollaborator
                ? 'Team Storyboard Lessons & Script Studio'
                : onSaveCloudLesson
                  ? 'Cloud Lessons, Team & Graphics Script Studio'
                  : 'Saved Lessons & Graphics Script Studio'}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {!isMinimized && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    pendingLoadIntoStudioRef.current = true;
                    setShowScriptStudio(true);
                  }}
                  className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white text-xs font-semibold flex items-center gap-1.5 transition"
                  title="Open Script Studio with the current active lesson loaded for full Review & Editing"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Edit Active Lesson in Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pendingLoadIntoStudioRef.current = false;
                    setShowScriptStudio(true);
                  }}
                  className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 transition"
                  title="Open the integrated Lesson, AI Writer & Assessment Script Studio"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Open Script Studio</span>
                </button>
              </>
            )}
            <div className="flex items-center gap-1 pl-1 border-l border-slate-700/80">
              {isMinimized ? (
                <button
                  type="button"
                  onClick={() => setWinMode(lastExpandedMode)}
                  className="px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1 transition"
                  title="Restore Window"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Restore</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setWinMode('minimized')}
                  className="p-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 transition"
                  title="Minimize (keeps your edits & lets you view the main board)"
                >
                  <Minus className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setAndSaveWinMode(isMaximized && !isMinimized ? 'normal' : 'maximized')}
                className="p-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 transition"
                title={isMaximized && !isMinimized ? 'Restore Window Size' : 'Full-Width Workspace'}
              >
                {isMaximized && !isMinimized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded bg-slate-700 hover:bg-rose-600 text-slate-200 hover:text-white transition"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className={isMinimized ? 'hidden' : 'p-5 overflow-y-auto flex-1 flex flex-col gap-5 text-[13px]'}>
          {/* Cloud Synced Lessons (Synced across College PC, Home PC & Team) */}
          <div className="bg-slate-900/75 border border-sky-700/50 rounded-lg p-3 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Cloud className="w-4 h-4 text-sky-400" />
                <span className="text-sky-300 font-bold tracking-wider">
                  {isCollaborator
                    ? `Team Shared Lessons (${displayedLessons.length})`
                    : onSaveCloudLesson
                      ? `Cloud Synced Lessons (${displayedLessons.length})`
                      : `Saved Lessons (${displayedLessons.length})`}
                </span>
                <span className="text-[10.5px] text-emerald-300/90 bg-emerald-950/60 border border-emerald-700/50 rounded px-2 py-0.5">
                  {isSyncing
                    ? 'Syncing...'
                    : isCollaborator
                      ? 'Storyboard edits sync to Owner'
                      : onSaveCloudLesson
                        ? 'Auto-syncs across College & Home PCs'
                        : 'Saved locally in browser'}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {!isCollaborator && onSaveCloudLesson && (
                  <label
                    className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer select-none"
                    title="Allow invited team collaborators to edit this lesson's storyboard in Script Studio"
                  >
                    <input
                      type="checkbox"
                      checked={shareNewWithTeam}
                      onChange={e => setShareNewWithTeam(e.target.checked)}
                      className="accent-emerald-400"
                    />
                    <span>Share with Team</span>
                  </label>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const stepsToSave = activeSteps.length > 0 ? activeSteps : currentSteps || [];
                    const titleToSave = (activeTitle || 'Custom Lesson').trim();
                    const isBuiltIn = presets.some(p => p.id === currentPresetId);
                    const targetId = isBuiltIn ? `saved-${Date.now()}` : currentPresetId || `saved-${Date.now()}`;
                    const lessonToSave: ProblemPreset = {
                      id: targetId,
                      title: titleToSave,
                      fontStyle: currentFontStyle || 'kalam',
                      boardTheme: currentBoardTheme || 'green',
                      ...(typeof currentStepFontSize === 'number' ? { stepFontSize: currentStepFontSize } : {}),
                      autoHideQuestion: currentAutoHideQuestion ?? false,
                      steps: stepsToSave.map(s => ({ ...s })),
                      drawScript: isCollaborator ? '' : draftScript.trim() ? draftScript : drawScript
                    };
                    if (onSaveCloudLesson) {
                      try {
                        const saved = await onSaveCloudLesson(lessonToSave, {
                          isTeamEditable: isCollaborator ? true : shareNewWithTeam
                        });
                        if (saved) onSelectPreset(saved);
                        setSavedNotice(
                          isCollaborator
                            ? 'Storyboard saved & synced to Team Cloud!'
                            : 'Saved & synced to Cloud!'
                        );
                      } catch (err) {
                        setSavedNotice(err instanceof Error ? err.message : 'Cloud save failed.');
                      }
                    } else {
                      const existingIdx = savedLessons.findIndex(
                        l => l.id === lessonToSave.id || l.title.trim().toLowerCase() === titleToSave.toLowerCase()
                      );
                      const next =
                        existingIdx >= 0
                          ? savedLessons.map((l, i) => (i === existingIdx ? { ...lessonToSave, id: l.id } : l))
                          : [lessonToSave, ...savedLessons];
                      setSavedLessons(next);
                      persistSavedLessons(next);
                      setSavedNotice(existingIdx >= 0 ? 'Updated saved lesson!' : 'Saved lesson to library!');
                    }
                    setTimeout(() => setSavedNotice(null), 3000);
                  }}
                  className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold flex items-center gap-1 transition"
                  title={onSaveCloudLesson ? 'Update matching Cloud lesson or create it if new' : 'Save or update lesson in local browser storage'}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {isCollaborator
                      ? 'Save Storyboard to Team'
                      : onSaveCloudLesson
                        ? 'Save Current Lesson to Cloud'
                        : 'Save Current Lesson'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const stepsToSave = activeSteps.length > 0 ? activeSteps : currentSteps || [];
                    const titleToSave = (activeTitle || 'Custom Lesson').trim();
                    const newLesson: ProblemPreset = {
                      id: `lesson-${Date.now()}`,
                      title: titleToSave,
                      fontStyle: currentFontStyle || 'kalam',
                      boardTheme: currentBoardTheme || 'green',
                      ...(typeof currentStepFontSize === 'number' ? { stepFontSize: currentStepFontSize } : {}),
                      autoHideQuestion: currentAutoHideQuestion ?? false,
                      steps: stepsToSave.map(s => ({ ...s })),
                      drawScript: isCollaborator ? '' : draftScript.trim() ? draftScript : drawScript
                    };
                    if (onSaveCloudLesson) {
                      try {
                        const saved = await onSaveCloudLesson(newLesson, {
                          isTeamEditable: isCollaborator ? true : shareNewWithTeam,
                          forceNew: true
                        });
                        if (saved) onSelectPreset(saved);
                        setSavedNotice(
                          isCollaborator
                            ? 'Saved as a NEW Team Storyboard!'
                            : 'Saved as a NEW separate Cloud lesson!'
                        );
                      } catch (err) {
                        setSavedNotice(err instanceof Error ? err.message : 'Save as New failed.');
                      }
                    } else {
                      const next = [newLesson, ...savedLessons];
                      setSavedLessons(next);
                      persistSavedLessons(next);
                      onSelectPreset(newLesson);
                      setSavedNotice('Saved as a NEW lesson!');
                    }
                    setTimeout(() => setSavedNotice(null), 3200);
                  }}
                  className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 transition"
                  title="Always create a brand-new separate lesson copy without overwriting existing ones"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save as New Lesson</span>
                </button>
                {!isCollaborator && (
                  <button
                    type="button"
                    onClick={handleExportSavedLessons}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[11px] font-semibold flex items-center gap-1 transition"
                    title="Download all saved lessons (or current lesson) as a portable .json backup"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export .json</span>
                  </button>
                )}
              </div>
            </div>
            {savedNotice && (
              <div className="text-[11px] text-emerald-300 font-semibold">{savedNotice}</div>
            )}
            {displayedLessons.length === 0 ? (
              <div className="text-[11px] text-slate-400 leading-relaxed">
                {isCollaborator
                  ? 'No team lessons assigned yet. Click "Open Script Studio" above to create a new storyboard and Save/Send to DevAMathLab.'
                  : onSaveCloudLesson
                    ? 'No cloud lessons saved yet. Click "Save Current Lesson to Cloud" to save your lesson across all PCs.'
                    : 'No saved lessons in this browser URL yet. To bring lessons from another browser tab or old app: upload their .json files below, or paste the exported Saved Lessons JSON array (devamath.savedLessons.v1) into Import Lesson Script Feed.'}
              </div>
            ) : (
              <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 ${isMaximized ? 'xl:grid-cols-4' : ''} gap-2.5`}>
                {displayedLessons.map(lesson => {
                  const cloudMeta = 'isTeamEditable' in lesson ? (lesson as CloudLessonRecord) : null;
                  const isActive = lesson.id === currentPresetId;
                  const isConfirming = confirmDeleteId === lesson.id;
                  return (
                    <div
                      key={lesson.id}
                      className={`rounded-lg border p-2.5 flex flex-col justify-between gap-2 transition ${
                        isActive
                          ? 'bg-sky-900/45 border-sky-400 text-white'
                          : 'bg-slate-800/80 border-slate-700 hover:border-sky-500 text-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectPreset(lesson);
                          onClose();
                        }}
                        className="text-left flex-1 min-w-0 flex flex-col gap-1"
                        title="Click to load this cloud lesson"
                      >
                        <span className="font-bold text-xs text-sky-300 truncate">
                          {lesson.steps.length} steps · {cloudMeta?.lastEditedByName ? `by ${cloudMeta.lastEditedByName}` : 'Saved'}
                        </span>
                        <span className="line-clamp-2 text-xs text-slate-200 leading-snug">{lesson.title}</span>
                      </button>

                      {!isCollaborator && (
                        <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-700/60">
                          {cloudMeta && onToggleLessonTeamShare ? (
                            <button
                              type="button"
                              onClick={() => void onToggleLessonTeamShare(cloudMeta)}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 transition ${
                                cloudMeta.isTeamEditable
                                  ? 'bg-emerald-900/60 border border-emerald-500/60 text-emerald-200 hover:bg-emerald-800'
                                  : 'bg-slate-900 border border-slate-700 text-slate-400 hover:text-slate-200'
                              }`}
                              title={
                                cloudMeta.isTeamEditable
                                  ? 'Shared with team collaborators (click to make Owner-only)'
                                  : 'Owner-only private lesson (click to share with team)'
                              }
                            >
                              {cloudMeta.isTeamEditable ? <Share2 className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                              <span>{cloudMeta.isTeamEditable ? 'Team Shared' : 'Private'}</span>
                            </button>
                          ) : <span />}
                          <button
                            type="button"
                            onClick={async () => {
                              if (!isConfirming) {
                                setConfirmDeleteId(lesson.id);
                                return;
                              }
                              if (onDeleteCloudLesson && cloudMeta) {
                                await onDeleteCloudLesson(lesson.id);
                              } else {
                                const next = savedLessons.filter(l => l.id !== lesson.id);
                                setSavedLessons(next);
                                persistSavedLessons(next);
                              }
                              setConfirmDeleteId(null);
                            }}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 flex items-center gap-1 transition ${
                              isConfirming
                                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                                : 'bg-slate-900 hover:bg-rose-700/80 text-slate-300 hover:text-white border border-slate-700'
                            }`}
                            title={isConfirming ? 'Click again to delete permanently' : 'Delete saved lesson'}
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{isConfirming ? 'Confirm?' : 'Delete'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Owner-Only: Team Collaborators Manager */}
          {!isCollaborator && onAddTeamMember && (
            <div className="bg-slate-900/75 border border-emerald-700/50 rounded-lg p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300 font-bold tracking-wider">
                    Team Collaborators ({teamMembers.length})
                  </span>
                  <span className="text-[10.5px] text-slate-400">
                    Storyboard &amp; Send to DevAMathLab only — all downloads/exports blocked
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTeamPanel(v => !v)}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[10.5px] font-semibold"
                >
                  {showTeamPanel ? 'Hide Team' : 'Manage Team'}
                </button>
              </div>
              {showTeamPanel && (
                <div className="flex flex-col gap-2.5 pt-1 border-t border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="email"
                      value={inviteEmail}
                      onChange={e => setInviteEmail(e.target.value)}
                      placeholder="Collaborator Gmail (e.g. teacher@gmail.com)"
                      className="flex-1 min-w-[200px] bg-[#0b101d] border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-[11px] outline-none focus:border-emerald-500"
                    />
                    <input
                      type="text"
                      value={inviteName}
                      onChange={e => setInviteName(e.target.value)}
                      placeholder="Name (optional)"
                      className="w-36 bg-[#0b101d] border border-slate-700 rounded px-2.5 py-1.5 text-slate-100 text-[11px] outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        setTeamNotice(null);
                        try {
                          await onAddTeamMember(inviteEmail, inviteName);
                          setInviteEmail('');
                          setInviteName('');
                          setTeamNotice({ ok: true, msg: 'Collaborator invited! They can now sign in with Google to write storyboards.' });
                        } catch (err) {
                          setTeamNotice({ ok: false, msg: err instanceof Error ? err.message : 'Failed to invite collaborator.' });
                        }
                      }}
                      className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 transition"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Invite</span>
                    </button>
                  </div>
                  {teamNotice && (
                    <div className={`text-[11px] font-semibold ${teamNotice.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {teamNotice.msg}
                    </div>
                  )}
                  {teamMembers.length === 0 ? (
                    <div className="text-[11px] text-slate-400">
                      No team members added yet. Add a collaborator&apos;s Google email above to grant Script Studio access without download privileges.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {teamMembers.map(member => (
                        <div
                          key={member.id}
                          className="flex items-center justify-between gap-2 bg-slate-800/75 border border-slate-700 rounded px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-slate-100">{member.name || member.email}</span>
                            <span className="text-slate-400 ml-2">{member.email}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {onToggleTeamMemberActive && (
                              <button
                                type="button"
                                onClick={() => void onToggleTeamMemberActive(member)}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  member.active
                                    ? 'bg-emerald-900/70 text-emerald-200 border border-emerald-500/60'
                                    : 'bg-amber-900/60 text-amber-200 border border-amber-500/60'
                                }`}
                              >
                                {member.active ? 'Active' : 'Paused'}
                              </button>
                            )}
                            {onRemoveTeamMember && (
                              <button
                                type="button"
                                onClick={() => void onRemoveTeamMember(member)}
                                className="px-2 py-0.5 rounded bg-slate-900 hover:bg-rose-700 border border-slate-700 text-slate-300 hover:text-white text-[10px] font-bold"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {!isCollaborator && (
            <>
              <div>
                <div className="text-indigo-300 font-bold tracking-wider mb-2">
                  Choose Built-in Subject Preset
                </div>
                <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 ${isMaximized ? 'xl:grid-cols-4' : ''} gap-2.5`}>
                  {presets.map(p => {
                    const isActive = p.id === currentPresetId;
                    return (
                      <button
                        key={p.id}
                        onClick={() => {
                          onSelectPreset(p);
                          onClose();
                        }}
                        className={`text-left px-3.5 py-2.5 rounded-lg border transition flex flex-col gap-1 ${
                          isActive
                            ? 'bg-sky-900/50 border-sky-400 text-white'
                            : 'bg-slate-800/80 border-slate-700 hover:border-sky-500 text-slate-200'
                        }`}
                      >
                        <span className="font-bold text-xs text-sky-300 uppercase">{p.id}</span>
                        <span className="line-clamp-2 text-xs text-slate-300 leading-snug">{p.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-slate-900/70 border border-emerald-700/50 rounded-lg p-3 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-emerald-300 font-bold tracking-wider">
                    Import Lesson / Saved Backup / Layer Remake (.json)
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      ref={feedFileRef}
                      type="file"
                      multiple
                      accept=".json,application/json"
                      onChange={handleFeedFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => feedFileRef.current?.click()}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-emerald-700 border border-emerald-600/60 text-emerald-200 text-[11px] font-semibold flex items-center gap-1.5 transition"
                      title="Select one or multiple .json lesson files or a saved-lessons backup .json"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload .json File(s)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => loadFeedString(feedText)}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition"
                    >
                      Load Pasted JSON
                    </button>
                  </div>
                </div>
                <textarea
                  value={feedText}
                  onChange={e => setFeedText(e.target.value)}
                  spellCheck={false}
                  placeholder='Paste a Lesson .json, a Saved Lessons backup array [...], or an AI-generated { "stepLayers": [...] } reply here...'
                  className={`w-full ${isMaximized ? 'h-40' : 'h-28'} bg-[#0b101d] border border-slate-700 rounded-md text-slate-200 font-mono text-[13px] leading-relaxed p-3 outline-none focus:border-emerald-500 resize-y`}
                />
                {feedStatus && (
                  <div
                    className={`px-2.5 py-1.5 rounded border text-[11px] ${
                      feedStatus.ok
                        ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-200'
                        : 'bg-rose-950/60 border-rose-600/60 text-rose-300'
                    }`}
                  >
                    {feedStatus.msg}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-indigo-300 font-bold tracking-wider">
                    Canvas Graphics Script (drawScript — Runs Side-by-Side with Steps)
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {activeSteps.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={handleCopyRemakeLayersPrompt}
                          className="px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-600 border border-emerald-400/60 text-white text-[10px] font-bold flex items-center gap-1 transition"
                          title="Copy AI prompt to convert/remake this lesson's diagram into standalone per-step normalized 0..1 layered JSON"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Remake as Layers (AI)</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyAnimPrompt}
                          className="px-2 py-0.5 rounded bg-sky-700 hover:bg-sky-600 border border-sky-400/60 text-white text-[10px] font-bold flex items-center gap-1 transition"
                          title="Step 1: Copy prompt → Step 2: Run in ChatGPT / Gemini / Claude Free → Step 3: Paste returned JS below"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>{promptCopied ? 'Prompt Copied! Paste in AI →' : `1. Copy AI Prompt (${activeSteps.length} steps)`}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!showAnimPromptBox) {
                              setAnimPromptKind('legacy');
                              setPromptTargetLabel(`${activeTitle} (${activeSteps.length} steps)`);
                              setAnimPromptText(buildStepwiseAnimationPrompt(activeSteps, activeTitle));
                            }
                            setShowAnimPromptBox(v => !v);
                          }}
                          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[10px] font-semibold transition"
                        >
                          {showAnimPromptBox ? 'Hide Prompt' : 'View Prompt'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraftScript(buildStepSkeletonScript(activeSteps, activeTitle))}
                          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-indigo-700 border border-indigo-500/50 text-indigo-200 text-[10px] font-semibold flex items-center gap-1 transition"
                          title="Generate empty stepIndex === N animation blocks with your visualNote cues"
                        >
                          <FileCode2 className="w-3 h-3" />
                          <span>Step Skeleton</span>
                        </button>
                      </>
                    )}
                    <span className="text-[11px] text-slate-400 font-mono">
                      Args: (ctx, w, h, stepIndex, stepProgress, elapsedTime)
                    </span>
                  </div>
                </div>
                <div className="text-[10.5px] text-sky-300/90 bg-sky-950/35 border border-sky-800/50 rounded px-2.5 py-1">
                  <b>Per-step layers:</b> Click <b>Remake as Layers (AI)</b> → run in ChatGPT / Gemini / Claude → paste the returned <code className="text-emerald-300">{'{"stepLayers":[...]}'}</code> JSON into <b>Import Lesson / Layer Remake</b> above. Or use <b>1. Copy AI Prompt</b> for legacy JS below.
                </div>
                {showAnimPromptBox && (
                  <div className={`bg-[#08121f] border rounded-lg p-2 flex flex-col gap-1 ${animPromptKind === 'layers' ? 'border-emerald-500/60' : 'border-sky-600/50'}`}>
                    <div className={`flex items-center justify-between text-[10px] font-semibold ${animPromptKind === 'layers' ? 'text-emerald-300' : 'text-sky-300'}`}>
                      <span>
                        {animPromptKind === 'layers'
                          ? `Layer-Remake AI Prompt — ${promptTargetLabel || activeTitle} — paste into AI, then paste {"stepLayers":[...]} into Import above:`
                          : `Step-wise AI Animation Prompt — ${promptTargetLabel || activeTitle} — paste into AI, then paste returned JS below:`}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyShownPrompt}
                        className={`px-2 py-0.5 rounded text-white font-bold ${animPromptKind === 'layers' ? 'bg-emerald-700 hover:bg-emerald-600' : 'bg-sky-700 hover:bg-sky-600'}`}
                      >
                        {promptCopied ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                    <textarea
                      readOnly
                      value={animPromptText}
                      onFocus={e => e.currentTarget.select()}
                      className={`w-full ${isMaximized ? 'h-64' : 'h-48'} bg-[#050b14] border border-slate-700 rounded text-sky-100 font-mono text-[13px] leading-relaxed p-3 outline-none resize-y`}
                    />
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
                  <textarea
                    value={draftScript}
                    onChange={e => {
                      setDraftScript(e.target.value);
                      setScriptError(null);
                    }}
                    spellCheck={false}
                    placeholder="Paste AI-generated drawScript JS here (markdown ```js fences & function wrappers auto-fixed on Apply)..."
                    className={`md:col-span-2 w-full ${isMaximized ? 'h-96 min-h-[340px]' : 'h-72'} bg-[#0b101d] border border-slate-700 rounded-lg text-emerald-300 font-mono text-[13px] leading-relaxed p-3.5 outline-none focus:border-sky-500 resize-y`}
                  />
                  <div className="bg-[#0d3b2e] border border-emerald-700/60 rounded-lg p-3 flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between gap-1 text-xs">
                      <span className="font-bold text-emerald-200">Live Preview</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-emerald-300/80">Step:</span>
                        <select
                          value={previewStepIdx}
                          onChange={e => setPreviewStepIdx(Number(e.target.value) || 0)}
                          className="bg-[#06221b] border border-emerald-600/60 rounded px-2 py-1 text-emerald-100 text-xs outline-none"
                        >
                          {Array.from({ length: Math.max(1, activeSteps.length) }, (_, idx) => (
                            <option key={idx} value={idx}>
                              #{idx + 1} (idx {idx})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <canvas
                      ref={previewCanvasRef}
                      width={416}
                      height={240}
                      className={`w-full ${isMaximized ? 'h-[280px]' : 'h-[220px]'} bg-[#08241d] rounded border border-emerald-800/70 object-contain`}
                    />
                    <div className="text-[10px] leading-tight">
                      {previewInfo.error ? (
                        <span className="text-rose-300 font-semibold">Error: {previewInfo.error}</span>
                      ) : !draftScript.trim() ? (
                        <span className="text-slate-300">Paste code to test preview</span>
                      ) : !previewInfo.drewPixels ? (
                        <span className="text-amber-300 font-semibold">
                          0 pixels drawn at Step #{previewStepIdx + 1}. Try another Step # above or check coords.
                        </span>
                      ) : (
                        <span className="text-emerald-200 font-semibold">
                          ✓ Diagram OK{previewInfo.autoWrapped ? ' (auto-unwrapped function)' : ''}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {scriptError && (
                  <div className="text-rose-400 bg-rose-950/50 border border-rose-700/60 px-3 py-1.5 rounded text-[11px] font-mono">
                    Script Error: {scriptError}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className={isMinimized ? 'hidden' : 'bg-slate-800 px-4 py-2.5 border-t border-slate-700 flex items-center justify-end gap-2'}>
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-semibold"
          >
            {isCollaborator ? 'Close' : 'Cancel'}
          </button>
          {!isCollaborator && (
            <button
              onClick={handleApply}
              className="px-4 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply &amp; Run Graphics</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface StepsModalProps {
  isOpen: boolean;
  onClose: () => void;
  steps: StepItem[];
  onChangeSteps: (next: StepItem[]) => void;
  globalFontSize?: number;
}

const SYMBOLS = ['θ', 'π', '²', '³', '√', '°', '∠', '△', '×', '÷', '≈', '[1/2]', '[box]', '\\cancel[1]{6}', '\\cancelb[6]{36}', '\\cancel{0}'];

export const StepsManagerModal: React.FC<StepsModalProps> = ({
  isOpen,
  onClose,
  steps,
  onChangeSteps,
  globalFontSize = 14
}) => {
  const [focusedStepIdx, setFocusedStepIdx] = useState<number>(0);
  const [bulkHoldSecs, setBulkHoldSecs] = useState<number>(6);
  const [bulkHoldApplied, setBulkHoldApplied] = useState<boolean>(false);
  const [copiedSym, setCopiedSym] = useState<string | null>(null);
  const [rowModePopup, setRowModePopup] = useState<{
    idx: number;
    label: string;
    tone: 'amber' | 'cyan' | 'violet' | 'slate';
  } | null>(null);
  const popupTimerRef = useRef<number | null>(null);
  const inputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const [winMode, setWinMode] = useState<'maximized' | 'normal' | 'minimized'>(() => {
    try {
      return localStorage.getItem('devamath.stepsWinMode') === 'normal' ? 'normal' : 'maximized';
    } catch {
      return 'maximized';
    }
  });
  const [lastExpandedMode, setLastExpandedMode] = useState<'maximized' | 'normal'>(() => {
    try {
      return localStorage.getItem('devamath.stepsWinMode') === 'normal' ? 'normal' : 'maximized';
    } catch {
      return 'maximized';
    }
  });

  const setAndSaveWinMode = (mode: 'maximized' | 'normal') => {
    setWinMode(mode);
    setLastExpandedMode(mode);
    try {
      localStorage.setItem('devamath.stepsWinMode', mode);
    } catch {}
  };

  React.useEffect(() => {
    if (isOpen) {
      setWinMode(lastExpandedMode);
    }
  }, [isOpen, lastExpandedMode]);

  if (!isOpen) return null;

  const isMinimized = winMode === 'minimized';
  const isMaximized = winMode === 'maximized';

  const handleApplyHoldToAll = () => {
    const val = Math.max(1, Math.min(120, Math.round(bulkHoldSecs) || 5));
    onChangeSteps(steps.map(s => ({ ...s, holdSecs: val })));
    setBulkHoldApplied(true);
    setTimeout(() => setBulkHoldApplied(false), 1600);
  };

  const triggerRowPopup = (idx: number, label: string, tone: 'amber' | 'cyan' | 'violet' | 'slate') => {
    setRowModePopup({ idx, label, tone });
    if (popupTimerRef.current) window.clearTimeout(popupTimerRef.current);
    popupTimerRef.current = window.setTimeout(() => {
      setRowModePopup(null);
    }, 1800);
  };

  const insertSymbol = (sym: string) => {
    const idx = Math.min(Math.max(0, focusedStepIdx), steps.length - 1);
    const input = inputRefs.current[idx];
    const targetStep = steps[idx];
    if (!targetStep) return;

    const toInsert = sym === '[box]' ? '[box][/box]' : sym;

    if (input && typeof input.selectionStart === 'number') {
      const start = input.selectionStart;
      const end = input.selectionEnd ?? start;
      const updated = targetStep.text.slice(0, start) + toInsert + targetStep.text.slice(end);
      const next = steps.map((s, i) => (i === idx ? { ...s, text: updated } : s));
      onChangeSteps(next);
      requestAnimationFrame(() => {
        input.focus();
        const caret = sym === '[box]' ? start + 5 : start + toInsert.length;
        input.setSelectionRange(caret, caret);
      });
    } else {
      const next = steps.map((s, i) => (i === idx ? { ...s, text: s.text + toInsert } : s));
      onChangeSteps(next);
    }

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(toInsert).catch(() => {});
    }
    setCopiedSym(sym);
    setTimeout(() => setCopiedSym(null), 1200);
  };

  const handleAutoSplit = () => {
    const half = Math.ceil(steps.length / 2);
    onChangeSteps(
      steps.map((s, idx) => ({
        ...s,
        col: idx < half ? 'col1' : 'col2'
      }))
    );
  };

  const handleAddStep = () => {
    const nextIdx = steps.length + 1;
    const hasMappedSteps = steps.some(s => typeof s.animStepIndex === 'number');
    const anchored = hasMappedSteps
      ? steps.map((s, i) => (typeof s.animStepIndex === 'number' ? s : { ...s, animStepIndex: i }))
      : steps;
    const maxAnimIdx = anchored.reduce(
      (max, s, i) => Math.max(max, typeof s.animStepIndex === 'number' ? s.animStepIndex : i),
      -1
    );
    onChangeSteps([
      ...anchored,
      {
        id: String(Date.now()),
        holdSecs: 5,
        stepSpeed: 1,
        boxStyle: 'auto',
        text: `Step ${nextIdx}: New explanation line...`,
        col: 'col2',
        ...(hasMappedSteps ? { animStepIndex: maxAnimIdx + 1 } : {})
      }
    ]);
    setFocusedStepIdx(steps.length);
  };

  const handleDuplicateStep = (idx: number) => {
    const anchored = steps.map((s, i) =>
      typeof s.animStepIndex === 'number' ? s : { ...s, animStepIndex: i }
    );
    const src = anchored[idx];
    if (!src) return;
    const dup: StepItem = {
      ...src,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      animStepIndex: typeof src.animStepIndex === 'number' ? src.animStepIndex : idx
    };
    const next = [...anchored.slice(0, idx + 1), dup, ...anchored.slice(idx + 1)];
    onChangeSteps(next);
    setFocusedStepIdx(idx + 1);
  };

  const handleDeleteStep = (idx: number) => {
    if (steps.length <= 1) return;
    const anchored = steps.map((s, i) =>
      typeof s.animStepIndex === 'number' ? s : { ...s, animStepIndex: i }
    );
    onChangeSteps(anchored.filter((_, i) => i !== idx));
  };

  return (
    <div
      className={
        isMinimized
          ? 'fixed bottom-4 right-4 z-50 max-w-[94vw]'
          : `fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm ${isMaximized ? 'p-1.5' : 'p-4'}`
      }
    >
      <div
        className={
          isMinimized
            ? 'bg-[#111827] border border-sky-500/80 rounded-xl shadow-2xl flex flex-col overflow-hidden'
            : `${isMaximized ? 'w-[99vw] h-[98vh] max-w-none max-h-none' : 'w-[94vw] max-w-6xl h-[88vh]'} bg-[#111827] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden transition-all duration-150`
        }
      >
        <div
          onDoubleClick={() => {
            if (isMinimized) setWinMode(lastExpandedMode);
            else setAndSaveWinMode(isMaximized ? 'normal' : 'maximized');
          }}
          className="bg-slate-800 px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-700 select-none"
        >
          <div className="text-base font-bold text-slate-100">
            Step Sequence, Per-Step Speed, Hold Timers &amp; Neon Callout Boxes ({steps.length} steps)
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {isMinimized ? (
              <button
                type="button"
                onClick={() => setWinMode(lastExpandedMode)}
                className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1 transition"
                title="Restore Steps Manager"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Restore</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setWinMode('minimized')}
                className="p-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 transition"
                title="Minimize"
              >
                <Minus className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setAndSaveWinMode(isMaximized && !isMinimized ? 'normal' : 'maximized')}
              className="p-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 transition"
              title={isMaximized && !isMinimized ? 'Restore Window Size' : 'Full-Width Workspace'}
            >
              {isMaximized && !isMinimized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded bg-slate-700 hover:bg-rose-600 text-slate-200 hover:text-white transition"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className={isMinimized ? 'hidden' : 'p-5 flex flex-col gap-3 overflow-hidden flex-1'}>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-slate-400 font-semibold mr-1">
                Insert into Step #{focusedStepIdx + 1}:
              </span>
              {SYMBOLS.map(sym => (
                <button
                  key={sym}
                  onClick={() => insertSymbol(sym)}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-sky-600 border border-slate-700 text-slate-100 font-mono text-xs transition"
                >
                  {sym}
                </button>
              ))}
              {copiedSym && (
                <span className="text-[11px] text-emerald-400 font-medium ml-1">
                  Inserted {copiedSym}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-700">
                <span className="text-[11px] text-slate-300 font-semibold">All Hold (s):</span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={bulkHoldSecs}
                  onChange={e => setBulkHoldSecs(Math.max(1, Math.min(120, parseInt(e.target.value, 10) || 5)))}
                  className="w-12 bg-slate-800 border border-slate-600 rounded px-1.5 py-0.5 text-center font-mono text-xs text-emerald-300 font-bold"
                  title="Duration in seconds to apply to all steps (you can still edit individual steps below)"
                />
                <button
                  type="button"
                  onClick={handleApplyHoldToAll}
                  className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold transition"
                  title="Set this duration for all steps at once"
                >
                  {bulkHoldApplied ? '✓ Applied' : 'Apply All'}
                </button>
              </div>
              {steps.some(st => typeof st.customFontSize === 'number' && st.customFontSize >= 10) && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeSteps(steps.map(({ customFontSize: _drop, ...rest }) => rest))
                  }
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-amber-700 border border-amber-500/50 text-amber-200 text-xs font-semibold transition"
                  title={`Apply ${globalFontSize}px uniformly across all steps (clears custom per-step font sizes)`}
                >
                  Fix All Steps ({globalFontSize}px)
                </button>
              )}
              <button
                onClick={handleAutoSplit}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-sky-600 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1"
              >
                <Split className="w-3.5 h-3.5" />
                <span>Auto-Split 50/50</span>
              </button>
              <button
                onClick={handleAddStep}
                className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Step</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto flex flex-col gap-2.5 pt-3 pr-1">
            {steps.map((s, idx) => (
              <div
                key={s.id + '-' + idx}
                className="relative flex flex-col gap-2 bg-slate-900/40 border border-slate-800/80 rounded-lg p-2.5"
              >
                {rowModePopup && rowModePopup.idx === idx && (
                  <div
                    className={`pointer-events-none absolute -top-3 right-8 z-20 px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow-lg border transition-all ${
                      rowModePopup.tone === 'amber'
                        ? 'bg-amber-950 border-amber-400 text-amber-200'
                        : rowModePopup.tone === 'cyan'
                          ? 'bg-cyan-950 border-cyan-400 text-cyan-200'
                          : rowModePopup.tone === 'violet'
                            ? 'bg-violet-950 border-violet-400 text-violet-200'
                            : 'bg-slate-900 border-slate-400 text-slate-200'
                    }`}
                  >
                    ✓ {rowModePopup.label}
                  </div>
                )}
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono tabular-nums text-sky-400 font-bold text-sm w-7 text-right shrink-0">
                    {idx + 1}.
                  </span>
                  <input
                    ref={el => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    value={s.text}
                    onFocus={() => setFocusedStepIdx(idx)}
                    onChange={e => {
                      const val = e.target.value;
                      onChangeSteps(steps.map((st, i) => (i === idx ? { ...st, text: val } : st)));
                    }}
                    className="flex-1 min-w-0 bg-slate-900 border border-slate-700 focus:border-sky-500 text-slate-100 text-sm px-3 py-2 rounded outline-none"
                  />
                  <button
                    onClick={() => handleDuplicateStep(idx)}
                    className="p-1.5 rounded bg-slate-800 hover:bg-sky-700 text-slate-300 hover:text-white transition shrink-0"
                    title="Duplicate Step (copies text, narration & standalone animation layer)"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDeleteStep(idx)}
                    disabled={steps.length <= 1}
                    className="p-1.5 rounded bg-slate-800 hover:bg-rose-700 disabled:opacity-30 text-slate-300 hover:text-white transition shrink-0"
                    title="Delete Step"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pl-8">
                  <select
                    value={s.col === 'col2' ? 'col2' : 'col1'}
                    onChange={e => {
                      const col = e.target.value === 'col2' ? 'col2' : 'col1';
                      onChangeSteps(steps.map((st, i) => (i === idx ? { ...st, col } : st)));
                    }}
                    className="bg-slate-900 border border-slate-700 text-slate-200 text-xs px-2 py-1 rounded outline-none"
                    title="Column assignment"
                  >
                    <option value="col1">Col 1</option>
                    <option value="col2">Col 2</option>
                  </select>
                  <select
                    value={s.boxStyle || 'auto'}
                    onChange={e => {
                      const boxStyle = e.target.value as StepBoxStyle;
                      onChangeSteps(steps.map((st, i) => (i === idx ? { ...st, boxStyle } : st)));
                    }}
                    className="bg-slate-900 border border-slate-700 text-cyan-300 text-xs px-2 py-1 rounded outline-none"
                    title="Neon rectangular box style"
                  >
                    <option value="auto">Box: Auto</option>
                    <option value="none">Box: Plain</option>
                    <option value="cyan">Box: Cyan</option>
                    <option value="amber">Box: Amber</option>
                    <option value="emerald">Box: Emerald</option>
                  </select>
                  <div className="flex items-center gap-1 shrink-0" title="Per-step speed multiplier">
                    <input
                      type="number"
                      min={0.25}
                      max={3}
                      step={0.25}
                      value={s.stepSpeed ?? 1}
                      onChange={e => {
                        const val = Math.max(0.25, Math.min(3, parseFloat(e.target.value) || 1));
                        onChangeSteps(steps.map((st, i) => (i === idx ? { ...st, stepSpeed: val } : st)));
                      }}
                      className="w-14 bg-slate-900 border border-slate-700 text-sky-300 font-mono tabular-nums text-xs text-center py-1 rounded outline-none"
                    />
                    <span className="text-[11px] text-slate-400">×</span>
                  </div>
                  <div
                    className="flex items-center gap-1 shrink-0"
                    title="Appearance duration (seconds) — controls how long this step or floating callout stays visible before disappearing/advancing"
                  >
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={s.holdSecs}
                      onChange={e => {
                        const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                        onChangeSteps(steps.map((st, i) => (i === idx ? { ...st, holdSecs: val } : st)));
                      }}
                      className="w-12 bg-slate-900 border border-slate-700 text-emerald-400 font-mono tabular-nums text-xs text-center py-1 rounded outline-none"
                    />
                    <span className="text-[11px] text-slate-400">s</span>
                  </div>
                  <select
                    value={typeof s.customFontSize === 'number' && s.customFontSize >= 10 ? String(s.customFontSize) : ''}
                    onChange={e => {
                      const rawVal = e.target.value;
                      onChangeSteps(
                        steps.map((st, i) => {
                          if (i !== idx) return st;
                          if (!rawVal) {
                            const { customFontSize: _drop, ...rest } = st;
                            return rest;
                          }
                          return {
                            ...st,
                            customFontSize: Math.min(48, Math.max(10, parseInt(rawVal, 10) || 16))
                          };
                        })
                      );
                    }}
                    className={`bg-slate-900 border text-xs px-2 py-1 rounded outline-none shrink-0 ${
                      typeof s.customFontSize === 'number' && s.customFontSize >= 10
                        ? 'border-amber-400/70 text-amber-200 font-bold'
                        : 'border-slate-700 text-slate-300'
                    }`}
                    title="Text font size for ONLY this step (Auto = follow global Text Size)"
                  >
                    <option value="">Size: Auto</option>
                    {[10, 12, 14, 15, 16, 17, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48].map(sz => (
                      <option key={sz} value={String(sz)}>
                        {sz}px
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const nextPinned = !s.pinned;
                      onChangeSteps(
                        steps.map((st, i) =>
                          i === idx
                            ? {
                                ...st,
                                pinned: nextPinned,
                                isCallout: nextPinned ? false : st.isCallout,
                                isSimplification: nextPinned ? false : st.isSimplification
                              }
                            : st
                        )
                      );
                      triggerRowPopup(idx, nextPinned ? 'Pinned' : 'Normal Flow', nextPinned ? 'amber' : 'slate');
                    }}
                    className={`px-2 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 transition shrink-0 ${
                      s.pinned
                        ? 'bg-amber-600/90 border-amber-400 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-amber-300 hover:border-amber-500/60'
                    }`}
                    title="Pin step to top of Column 1 (stays visible even when steps shift or scroll away)"
                  >
                    <Pin className="w-3 h-3" />
                    <span>{s.pinned ? 'Pinned' : 'Pin'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextFloat = !s.isCallout;
                      onChangeSteps(
                        steps.map((st, i) =>
                          i === idx
                            ? {
                                ...st,
                                isCallout: nextFloat,
                                pinned: nextFloat ? false : st.pinned,
                                isSimplification: nextFloat ? false : st.isSimplification
                              }
                            : st
                        )
                      );
                      triggerRowPopup(
                        idx,
                        nextFloat ? 'Floated (Right Auto-Hide)' : 'Normal Flow',
                        nextFloat ? 'cyan' : 'slate'
                      );
                    }}
                    className={`px-2 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 transition shrink-0 ${
                      s.isCallout
                        ? 'bg-cyan-600/90 border-cyan-400 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/60'
                    }`}
                    title="Float (Right-Side Auto-Hide): floats on the right-hand side beside earlier steps, then disappears automatically when moving past this step/group"
                  >
                    <MessageSquare className="w-3 h-3" />
                    <span>{s.isCallout ? 'Floating' : 'Float'}</span>
                  </button>
                  {s.isCallout && (
                    <button
                      type="button"
                      onClick={() => {
                        const hasGroup = Boolean((s.calloutGroup || '').trim());
                        if (hasGroup) {
                          onChangeSteps(
                            steps.map((st, i) => (i === idx ? { ...st, calloutGroup: '' } : st))
                          );
                        } else {
                          const prevGrp =
                            idx > 0 && steps[idx - 1].isCallout && (steps[idx - 1].calloutGroup || '').trim()
                              ? (steps[idx - 1].calloutGroup || '').trim()
                              : `grp_${idx + 1}`;
                          onChangeSteps(
                            steps.map((st, i) => (i === idx ? { ...st, calloutGroup: prevGrp } : st))
                          );
                        }
                      }}
                      className={`px-2 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 transition shrink-0 ${
                        (s.calloutGroup || '').trim()
                          ? 'bg-teal-700/80 border-teal-400 text-teal-100'
                          : 'bg-slate-900 border-slate-700 text-cyan-200 hover:border-teal-400'
                      }`}
                      title="Toggle between 1-Step Solo Callout and Grouped Callout (shared box with adjacent callout steps)"
                    >
                      <Link2 className="w-3 h-3" />
                      <span>{(s.calloutGroup || '').trim() ? `Grp: ${s.calloutGroup}` : '1-Step'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const nextCurtain = !s.isSimplification;
                      onChangeSteps(
                        steps.map((st, i) =>
                          i === idx
                            ? {
                                ...st,
                                isSimplification: nextCurtain,
                                pinned: nextCurtain ? false : st.pinned,
                                isCallout: nextCurtain ? false : st.isCallout
                              }
                            : st
                        )
                      );
                      triggerRowPopup(
                        idx,
                        nextCurtain ? 'Curtain (Folds)' : 'Normal Flow',
                        nextCurtain ? 'violet' : 'slate'
                      );
                    }}
                    className={`px-2 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 transition shrink-0 ${
                      s.isSimplification
                        ? 'bg-violet-600/90 border-violet-400 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-violet-300 hover:border-violet-500/60'
                    }`}
                    title="Simplification Curtain: opens in an inline dropdown banner while active, then lifts automatically once final value arrives"
                  >
                    <FoldVertical className="w-3 h-3" />
                    <span>{s.isSimplification ? 'Curtain' : 'Work'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 pl-9">
                  <span className="text-[11px] font-semibold text-violet-300/90 shrink-0">
                    Narration:
                  </span>
                  <input
                    type="text"
                    value={s.narration || ''}
                    onFocus={() => setFocusedStepIdx(idx)}
                    onChange={e => {
                      const val = e.target.value;
                      onChangeSteps(steps.map((st, i) => (i === idx ? { ...st, narration: val } : st)));
                    }}
                    placeholder="Optional spoken wording (auto-reads step math if blank)"
                    className="flex-1 min-w-[220px] bg-slate-950/70 border border-slate-800 focus:border-violet-400 text-slate-200 placeholder:text-slate-600 text-xs px-2.5 py-1.5 rounded outline-none"
                  />
                  {s.isCallout && (
                    <>
                      <span className="text-[11px] font-semibold text-cyan-300/90 shrink-0">
                        Group ID:
                      </span>
                      <input
                        type="text"
                        value={s.calloutGroup || ''}
                        onFocus={() => setFocusedStepIdx(idx)}
                        onChange={e => {
                          const val = e.target.value;
                          onChangeSteps(steps.map((st, i) => (i === idx ? { ...st, calloutGroup: val } : st)));
                        }}
                        placeholder="blank = 1-step"
                        className="w-28 bg-slate-950/70 border border-slate-800 focus:border-cyan-400 text-cyan-200 placeholder:text-slate-600 text-xs px-2.5 py-1.5 rounded outline-none"
                      />
                    </>
                  )}
                  <span className="text-[11px] font-semibold text-rose-300/90 shrink-0">
                    Q-HL:
                  </span>
                  <input
                    type="text"
                    value={s.questionHighlight || ''}
                    onFocus={() => setFocusedStepIdx(idx)}
                    onChange={e => {
                      const val = e.target.value;
                      onChangeSteps(steps.map((st, i) => (i === idx ? { ...st, questionHighlight: val } : st)));
                    }}
                    placeholder="Question phrase to highlight"
                    className="w-48 bg-slate-950/70 border border-slate-800 focus:border-rose-400 text-rose-200 placeholder:text-slate-600 text-xs px-2.5 py-1.5 rounded outline-none"
                  />
                  <span
                    className="text-[11px] font-semibold text-amber-300/90 shrink-0"
                    title="Hide this step's board text until this spoken phrase (or e.g. 4s) is read"
                  >
                    Show After:
                  </span>
                  <input
                    type="text"
                    value={s.revealAfterPhrase || ''}
                    onFocus={() => setFocusedStepIdx(idx)}
                    onChange={e => {
                      const val = e.target.value;
                      onChangeSteps(steps.map((st, i) => (i === idx ? { ...st, revealAfterPhrase: val } : st)));
                    }}
                    placeholder="Spoken phrase or 4s"
                    title="Board text stays hidden until Voice-over finishes this phrase (or after N seconds e.g. 4s)"
                    className="w-48 bg-slate-950/70 border border-slate-800 focus:border-amber-400 text-amber-200 placeholder:text-slate-600 text-xs px-2.5 py-1.5 rounded outline-none"
                  />
                  {s.animJson?.trim() && (
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/40 text-emerald-300">
                        Anim JSON
                      </span>
                      <select
                        value={s.animLayerMode || 'add'}
                        onChange={e => {
                          const animLayerMode = e.target.value as StepAnimLayerMode;
                          onChangeSteps(
                            steps.map((st, i) => (i === idx ? { ...st, animLayerMode } : st))
                          );
                        }}
                        className="bg-slate-950/80 border border-emerald-700/60 text-emerald-200 text-[10.5px] px-1.5 py-0.5 rounded outline-none"
                        title="Per-step animation layer behavior"
                      >
                        <option value="add">Layer: Add on top</option>
                        <option value="fresh">Layer: Fresh Canvas</option>
                        <option value="stepOnly">Layer: This Step Only</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={isMinimized ? 'hidden' : 'bg-slate-800 px-4 py-2.5 border-t border-slate-700 flex justify-end'}>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

interface GuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GUIDE_TEXT_STEPS = `SCHOLA LOJES MATH VISUALIZER STUDIO
DUAL-SCREEN CONTROL & CURSOR-FREE STAGE RECORDING GUIDE
================================================================

PART 1 — SEPARATING CONTROL PANEL & CLEAN STAGE SCREEN
----------------------------------------------------------------
1. Open your problem / diagram in the main Studio window (this is your CONTROL screen).
2. In the top toolbar, click "2nd Screen Stage".
   - A new clean browser tab opens showing ONLY the lesson Stage (zero buttons, zero sliders, zero toolbars).
   - Wait ~1 second for the button in Studio to turn green ("Stage Synced"), then switch back to your Studio tab.
3. Choose how to place the two windows:
   - TWO MONITORS: Drag the CLEAN STAGE tab into its own window on your 2nd monitor (or projector) and click "Fullscreen (F)" on the Stage.
   - SINGLE MONITOR: Keep the CLEAN STAGE tab open in Chrome. You can keep your Studio control window in front / partially overlapping it — Chrome Tab Capture records ONLY the Stage tab contents!

PART 2 — RECORDING WITHOUT CURSOR MARKERS OR BUTTONS
----------------------------------------------------------------
1. On your Studio control screen, verify "Stage Synced" is green, then click the red "Record" button in the top bar.
   (Note: If you only see 1 tab in Chrome Tab selection, click "2nd Screen Stage" first so the CLEAN STAGE tab opens!)
2. In the browser share popup:
   - Click the "Chrome Tab" (or "Browser Tab") tab at the top — DO NOT pick "Entire Screen".
   - Select "CLEAN STAGE (Record This Tab) — Schola Lojes".
   - Optional: Check "Share tab audio" if you want tab audio captured alongside your mic.
   - Click "Share".
3. Teach and draw freely on your Studio control screen:
   - YOUR VIEW (Studio): You see your mouse cursor, local red laser dot, magnetic vertex snap rings, ray drag handles, and drawing previews so you know exactly where you are pointing/drawing.
   - RECORDED VIDEO (Stage): All cursor markers, red pointer dots, drag handles, step badges, and Studio buttons are automatically suppressed on Stage. Every line you draw (Pen, Disappearing Ink, Laser Beam, Ruler, Arrows, Shapes, Points) appears cleanly on the Stage recording with zero cursor clutter.
   - OVERLAPPING WINDOWS: Even if you slide your Studio control window partially over the Stage tab on a single screen, the recording captures only the Stage tab underneath—never the Studio controls!
4. Note on Magnifier / Spotlight tools:
   - Keep Pointer / Pen / Laser Beam / Shapes active when you want zero cursor/lens on Stage. Only switch to Magnifier or Spotlight when you intentionally want a spotlight/zoom lens shown to students.
5. Click the red "Rec ●" / "Stop" button in Studio when finished — your clean .webm video downloads automatically.

PART 3 — QUESTION TAG & Q-CARD CONTROLS (100% CLEAN ON STAGE)
----------------------------------------------------------------
- Font Size Buttons: Use "Q-Tag: A- [slider] A+ 14px ↺" in the bottom footer Row 1 to resize both the "Question" label and question text live on both screens without putting any buttons on the Q-Card itself.
- Move Q-Card: Drag anywhere inside the Question Card on Studio.
- Resize Q-Card: Hover over the bottom-right corner of the Question Card on Studio and drag the subtle corner grip.
- Reset Q-Card: Click "14px ↺" beside Q-Tag A+.

PART 4 — LIVE SLIDERS, VOICE & SHORTCUTS
----------------------------------------------------------------
- Anim Speed / Active Spd / Hold (s): Adjust speed and pause duration live without rewinding.
- Spd (0.50x–1.50x) & Voice Gap (0–5s): Control voice rate and silence gap cleanly.
- Text Focus (%): Magnify the current active step while gently scaling inactive steps down.
- HUD: Shows subtle Corner HUD (Step, Hold seconds, Active Tool) on Studio/Stage without overlapping Q-Card.
- Shortcuts: Space = Play/Pause | Left/Right = Prev/Next Step | P = Present Mode | L = Lock/Unlock | Ctrl+Z = Undo | Drag corner handle left to shrink columns.
`;

const buildGuideHtml = () => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Schola Lojes — Dual-Screen &amp; Cursor-Free Recording Guide</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: #0b1120; color: #e2e8f0; margin: 0; padding: 28px; line-height: 1.55; }
    .wrap { max-width: 820px; margin: 0 auto; background: #111827; border: 1px solid #334155; border-radius: 14px; padding: 26px 30px; }
    h1 { margin: 0 0 6px; font-size: 20px; color: #38bdf8; }
    .sub { font-size: 13px; color: #94a3b8; margin-bottom: 18px; }
    .toolbar { display: flex; gap: 10px; margin-bottom: 18px; }
    .btn { background: #0284c7; color: #fff; border: none; border-radius: 8px; padding: 7px 14px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 14px 18px; margin-bottom: 14px; }
    .card h2 { margin: 0 0 8px; font-size: 14px; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.04em; }
    ol, ul { margin: 0; padding-left: 20px; font-size: 13px; }
    li { margin-bottom: 6px; }
    code { background: #0f172a; color: #67e8f9; padding: 1px 6px; border-radius: 4px; font-size: 12px; }
    .note { background: #064e3b; border: 1px solid #10b981; color: #d1fae5; padding: 10px 14px; border-radius: 8px; font-size: 12.5px; margin-top: 8px; }
    @media print {
      body { background: #fff; color: #0f172a; padding: 12px; }
      .wrap { background: #fff; border-color: #cbd5e1; }
      .card { background: #f8fafc; border-color: #cbd5e1; }
      h1, .card h2 { color: #0369a1; }
      code { background: #e2e8f0; color: #0f172a; }
      .toolbar { display: none; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Schola Lojes — Dual-Screen &amp; Clean Recording Guide</h1>
    <div class="sub">Keep this checklist open in a side window or print it while testing two-screen recording.</div>
    <div class="toolbar">
      <button class="btn" onclick="window.print()">Print / Save as PDF</button>
    </div>

    <div class="card">
      <h2>1. Separate Control Screen &amp; Clean Recording Stage</h2>
      <ol>
        <li>Keep this main Studio page open as your <strong>Control Panel</strong>.</li>
        <li>Click <code>2nd Screen Stage</code> in the top toolbar first, wait for it to turn green (<code>Stage Synced</code>), then return to your Studio tab.</li>
        <li><strong>Two Monitors:</strong> Drag the <code>CLEAN STAGE</code> tab onto your 2nd monitor/projector and press <code>F</code> (Fullscreen).</li>
        <li><strong>Single Monitor:</strong> Leave the <code>CLEAN STAGE</code> tab open behind or beside Studio—Chrome records the tab itself, even if your Studio window overlaps it.</li>
      </ol>
    </div>

    <div class="card">
      <h2>2. Record Clean Video Without Cursor Markers or Controls</h2>
      <ol>
        <li>Click the red <code>Record</code> button in the Studio top bar (make sure <code>Stage Synced</code> is open first—otherwise only 1 tab appears!).</li>
        <li>In the browser picker, switch to <strong>Chrome Tab</strong> (never "Entire Screen"), pick <strong>CLEAN STAGE (Record This Tab) — Schola Lojes</strong>, and click <strong>Share</strong>.</li>
        <li>Draw and teach on your <strong>Studio</strong> window:
          <ul>
            <li><strong>On Studio (Only You See):</strong> OS cursor, local red laser dot, snap rings, and ray handles stay visible so you can draw accurately.</li>
            <li><strong>On Stage Recording (Students See):</strong> Cursor markers, red pointer dots, drag handles, and all UI buttons are hidden automatically. Your drawn lines (<code>Pen</code>, <code>Ink</code>, <code>Laser</code>, <code>Ruler</code>, <code>Shapes</code>) appear smoothly!</li>
          </ul>
        </li>
        <li>Click <code>Rec ●</code> / <code>Stop</code> in Studio when finished — your clean <code>.webm</code> video saves automatically.</li>
      </ol>
      <div class="note"><strong>Tip:</strong> Only use <code>Magnifier</code> or <code>Spotlight</code> when you intentionally want a highlight lens visible on Stage. Use <code>Pointer</code> or drawing tools for 100% marker-free recordings.</div>
    </div>

    <div class="card">
      <h2>3. Question Tag &amp; Q-Card Controls (Zero Buttons on Card)</h2>
      <ul>
        <li><strong>Font Size:</strong> Use <code>Q-Tag: A- [slider] A+ 14px ↺</code> in Footer Row 1 to scale both the <code>Question</code> tag and question text live.</li>
        <li><strong>Move &amp; Resize:</strong> Drag the Q-Card body to reposition; hover the bottom-right corner to resize width/height; click <code>14px ↺</code> to reset.</li>
      </ul>
    </div>

    <div class="card">
      <h2>4. Live Sliders &amp; Keyboard Shortcuts</h2>
      <ul>
        <li><code>Anim Speed</code> / <code>Active Spd</code> / <code>Hold</code>: Adjust animation pacing live mid-step.</li>
        <li><code>Spd</code> &amp; <code>Voice Gap</code>: Set speech rate (<code>0.50×–1.50×</code>) and silence pause (<code>0–5s</code>).</li>
        <li><code>Space</code> Play/Pause · <code>← / →</code> Step · <code>P</code> Present Mode · <code>L</code> Lock · <code>Ctrl+Z</code> Undo.</li>
      </ul>
    </div>
  </div>
</body>
</html>`;

export const GuideModal: React.FC<GuideModalProps & { isCollaborator?: boolean }> = ({
  isOpen,
  onClose,
  isCollaborator = false
}) => {
  const [winMode, setWinMode] = useState<'maximized' | 'normal' | 'minimized'>('normal');
  const [lastExpandedMode, setLastExpandedMode] = useState<'maximized' | 'normal'>('normal');

  React.useEffect(() => {
    if (isOpen) {
      setWinMode(lastExpandedMode);
    }
  }, [isOpen, lastExpandedMode]);

  if (!isOpen) return null;

  const isMinimized = winMode === 'minimized';
  const isMaximized = winMode === 'maximized';

  const triggerDownload = (content: string, filename: string, mime: string) => {
    if (isCollaborator) return;
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className={
        isMinimized
          ? 'fixed bottom-4 right-4 z-50 max-w-[94vw]'
          : `fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm ${isMaximized ? 'p-1.5' : 'p-4'}`
      }
    >
      <div
        className={
          isMinimized
            ? 'bg-[#111827] border border-sky-500/80 rounded-xl shadow-2xl flex flex-col overflow-hidden'
            : `${isMaximized ? 'w-[99vw] h-[98vh] max-w-none max-h-none' : 'w-[92vw] max-w-5xl max-h-[90vh]'} bg-[#111827] border border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden transition-all duration-150`
        }
      >
        <div
          onDoubleClick={() => {
            if (isMinimized) setWinMode(lastExpandedMode);
            else {
              const next = isMaximized ? 'normal' : 'maximized';
              setWinMode(next);
              setLastExpandedMode(next);
            }
          }}
          className="bg-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 select-none"
        >
          <div className="flex items-center gap-2 text-base font-bold text-slate-100">
            <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Dual-Screen &amp; Cursor-Free Recording Guide</span>
          </div>
          <div className="flex items-center gap-2">
            {!isMinimized && !isCollaborator && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(
                      buildGuideHtml(),
                      'Schola-Lojes-Dual-Screen-Recording-Guide.html',
                      'text/html;charset=utf-8'
                    )
                  }
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
                  title="Download printable HTML guide to open in another tab or print as PDF"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Guide (.html)</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(
                      GUIDE_TEXT_STEPS,
                      'Schola-Lojes-Dual-Screen-Recording-Steps.txt',
                      'text/plain;charset=utf-8'
                    )
                  }
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition cursor-pointer"
                  title="Download plain-text step-by-step checklist"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Steps (.txt)</span>
                </button>
              </>
            )}
            <div className="flex items-center gap-1 pl-1 border-l border-slate-700/80">
              {isMinimized ? (
                <button
                  type="button"
                  onClick={() => setWinMode(lastExpandedMode)}
                  className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                  title="Restore Guide"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Restore</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setWinMode('minimized')}
                  className="p-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 transition cursor-pointer"
                  title="Minimize"
                >
                  <Minus className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const next = isMaximized && !isMinimized ? 'normal' : 'maximized';
                  setWinMode(next);
                  setLastExpandedMode(next);
                }}
                className="p-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 transition cursor-pointer"
                title={isMaximized && !isMinimized ? 'Restore Window Size' : 'Full-Width Workspace'}
              >
                {isMaximized && !isMinimized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded bg-slate-700 hover:bg-rose-600 text-slate-200 hover:text-white transition cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className={isMinimized ? 'hidden' : 'p-5 overflow-y-auto flex-1 flex flex-col gap-3.5 text-sm text-slate-300 leading-relaxed'}>
          <div className="bg-slate-800/80 border border-slate-700/70 p-4 rounded-lg">
            <div className="font-bold text-sky-400 mb-1.5">
              1. Separate Control Screen &amp; Clean Recording Stage (Two Screens or Overlapping)
            </div>
            <ol className="list-decimal pl-5 space-y-1">
              <li>
                Keep this Studio page as your <strong>Control Panel</strong>, then click{' '}
                <strong>2nd Screen Stage</strong> in the top bar to open the clean Stage tab.
              </li>
              <li>
                <strong>Dual Monitors:</strong> Drag the Stage tab to your second monitor/projector and click{' '}
                <strong>Fullscreen (F)</strong>.
              </li>
              <li>
                <strong>Single Monitor (Overlapping OK):</strong> Leave the Stage tab open in Chrome. You can keep the
                Studio window overlapping on top while teaching—Chrome Tab Capture captures only the clean Stage tab
                underneath.
              </li>
            </ol>
          </div>

          <div className="bg-slate-800/80 border border-slate-700/70 p-4 rounded-lg">
            <div className="font-bold text-emerald-400 mb-1.5">
              2. Record Clean Video Without Cursor Markers or Control Buttons
            </div>
            <ol className="list-decimal pl-5 space-y-1">
              <li>
                Click the red <strong>Record</strong> button in Studio&apos;s top bar (if you only see 1 option in Chrome
                Tab list, click <strong>2nd Screen Stage</strong> first until it turns green{' '}
                <strong>Stage Synced</strong>).
              </li>
              <li>
                In the share dialog, pick <strong>Chrome Tab</strong> (NOT &quot;Entire Screen&quot;), choose{' '}
                <strong>CLEAN STAGE (Record This Tab) — Schola Lojes</strong>, and click <strong>Share</strong>.
              </li>
              <li>
                <strong>What You See vs. What Is Recorded:</strong> On Studio you still see your OS cursor, red pointer
                dot, snap rings, and ray handles so you can draw accurately. On Stage, all cursor markers, pointer dots,
                handles, and UI buttons are suppressed—only your clean lesson, diagram, and drawn lines (Pen,
                Disappearing Ink, Laser Beam, Ruler, Shapes) are recorded!
              </li>
              <li>
                Click <strong>Rec ●</strong> again when done to auto-save your clean <code>.webm</code> video.
              </li>
            </ol>
          </div>

          <div className="bg-slate-800/80 border border-slate-700/70 p-4 rounded-lg">
            <div className="font-bold text-cyan-400 mb-1.5">
              3. Question Tag Font Buttons (A- / A+) &amp; Q-Card Drag/Resize
            </div>
            <p>
              Use <strong>Q-Tag: A- [slider] A+ 14px ↺</strong> in Footer Row 1 to enlarge or shrink both the{' '}
              <strong>Question</strong> tag and question text cleanly across both screens without placing buttons on
              the Stage card. Drag anywhere on the Q-Card body to move it, or hover its bottom-right corner to resize.
            </p>
          </div>

          <div className="bg-slate-800/80 border border-slate-700/70 p-4 rounded-lg">
            <div className="font-bold text-sky-400 mb-1.5">
              4. Live Sliders, Smart Ray Groups &amp; Keyboard Shortcuts
            </div>
            <p>
              Adjust <strong>Anim Speed</strong>, <strong>Active Spd</strong>, <strong>Hold</strong>,{' '}
              <strong>Spd</strong> (voice rate), <strong>Voice Gap</strong>, and <strong>Text Focus</strong> live while
              playing. <strong>Space</strong>: Play/Pause · <strong>← / →</strong>: Prev/Next Step ·{' '}
              <strong>P</strong>: Present Clean Mode · <strong>L</strong>: Lock · <strong>Ctrl+Z</strong>: Undo.
            </p>
          </div>
        </div>

        <div className={isMinimized ? 'hidden' : 'bg-slate-800 px-4 py-2.5 border-t border-slate-700 flex items-center justify-between'}>
          <span className="text-xs text-slate-400">
            Tip: Download the HTML guide to open/print it offline while testing on another screen.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
};
