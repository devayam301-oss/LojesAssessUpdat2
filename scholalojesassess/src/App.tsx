/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  CircleDot,
  Zap,
  MoreHorizontal,
  Link2,
  Target,
  GitFork,
  Flame,
  ArrowRight,
  ArrowLeftRight,
  Search,
  Ruler,
  Radio,
  Flashlight,
  Sparkles,
  Pencil,
  Tag,
  Circle,
  PieChart,
  Square,
  Triangle,
  Spline,
  Undo2,
  Trash2,
  Play,
  Pause,
  RotateCcw,
  Maximize2,
  Grid3X3,
  Video,
  Download,
  Volume2,
  VolumeX,
  Settings,
  Lock,
  Unlock,
  BookOpen,
  Eye,
  EyeOff,
  SkipBack,
  SkipForward,
  Clock,
  LayoutPanelLeft,
  X,
  Edit3,
  Check,
  MonitorPlay,
  BoxSelect,
  MessageSquareQuote,
  Pin,
  FoldVertical,
  ChevronDown,
  Hash,
  Palette,
  ClipboardCheck
} from 'lucide-react';
import { useCloudWorkspace } from './hooks/useCloudWorkspace';
import { AssessmentStudio } from './components/AssessmentStudio';
import {
  BoardAppearanceConfig,
  BoardTheme,
  BoxColorPreset,
  CanvasTextLabel,
  ComputedStep,
  DEFAULT_BOARD_APPEARANCE,
  DisappearingStroke,
  FloatColorPreset,
  LaserArrow,
  LaserRayGroup,
  LaserRenderStyle,
  OverflowMode,
  PlacedPoint,
  PlacedShape,
  PresetFontStyle,
  ProblemPreset,
  QCardRect,
  RulerMeasurement,
  SonarPing,
  StageSyncSnapshot,
  StepItem,
  StudioToolId,
  UndoAction
} from './types';
import { BUILT_IN_PRESETS } from './presets';
import { FormattedMathText, resolveStepNeonBox } from './utils/mathRenderer';
import { RayHandleHighlight, renderOpticsLayer, ShapeDraftConfig } from './utils/opticsRenderer';
import { computePhraseRevealFraction, isSecondsRevealTrigger, speakText, stopSpeaking } from './utils/speechUtils';
import { generateStandaloneHtml } from './utils/standaloneHtmlGenerator';
import { compileDrawScript, compileLessonDrawFn, diagnoseDrawScript } from './utils/drawScriptUtils';
import { GraphicsLoaderModal, GuideModal, StepsManagerModal } from './components/StudioModals';
import { StageView } from './components/StageView';
import { SCHOLA_LOJES_LOGO_DATA_URI } from './assets/logoBase64';
import {
  RECORD_QUALITY_PRESETS,
  RecordQualityMode,
  renderCleanCompositeFrame
} from './utils/cleanCompositorRecorder';
import {
  computeEffectiveShowQuestionBox,
  computeStepColumnAssignments,
  getBoardThemePalette,
  resolveFloatBoxVisuals,
  resolveStepBoxVisuals
} from './utils/stepFlowLayout';

const DEFAULT_PRESET_ID = 'chord-right-angle';
const DEFAULT_COLORS = ['#ef4444', '#38bdf8', '#10b981', '#facc15', '#c084fc', '#fb923c'];
const SYNC_CHANNEL_NAME = 'schola-lojes-studio-sync';
const SYNC_STORAGE_KEY = 'schola-lojes-studio-snapshot';
const BOARD_APPEARANCE_STORAGE_KEY = 'devamath_board_appearance_v1';
const LOCK_PASSWORD_STORAGE_KEY = 'schola-lojes-studio-lock-pass';
const DEFAULT_LOCK_PASS = '1234';

const MATH_QUICK_INSERTS = [
  { label: 'θ', value: 'θ' },
  { label: 'π', value: 'π' },
  { label: 'r²', value: 'r²' },
  { label: 'cm²', value: 'cm²' },
  { label: '°', value: '°' },
  { label: '√', value: '√' },
  { label: '½', value: '[1 / 2]' }
];

const LANGUAGES = [
  { code: 'en-US', label: 'English' },
  { code: 'hi-IN', label: 'Hindi (हिंदी)' },
  { code: 'ta-IN', label: 'Tamil (தமிழ்)' },
  { code: 'kn-IN', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'ml-IN', label: 'Malayalam (മലയാളം)' },
  { code: 'te-IN', label: 'Telugu (తెలుగు)' },
  { code: 'or-IN', label: 'Odia (ଓଡ଼ିଆ)' }
];

const POINT_SEQ = ['O', 'A', 'B', 'C', 'D', 'P', 'Q', 'R', 'M', 'N'];

export function App() {
  const isStageWindow = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('view') === 'stage' || params.get('mode') === 'stage';
  }, []);

  if (isStageWindow) {
    return <StageView />;
  }

  return <StudioControllerApp />;
}

function buildWorkspaceContentSig(preset: {
  id?: string;
  title?: string;
  fontStyle?: PresetFontStyle;
  boardTheme?: BoardTheme;
  stepFontSize?: number;
  autoHideQuestion?: boolean;
  steps: StepItem[];
  drawScript?: string;
}): string {
  return JSON.stringify({
    id: preset.id || '',
    title: preset.title || '',
    fontStyle: preset.fontStyle ?? 'kalam',
    boardTheme: preset.boardTheme ?? 'slate',
    stepFontSize: preset.stepFontSize ?? 14,
    autoHideQuestion: preset.autoHideQuestion ?? false,
    steps: preset.steps,
    drawScript: preset.drawScript || ''
  });
}

function StudioControllerApp() {
  const ACTIVE_WORKSPACE_KEY = 'devamath.activeWorkspace.v1';
  const ACTIVE_WORKSPACE_UPDATED_KEY = 'devamath.activeWorkspaceUpdatedAt.v1';

  const {
    user,
    authLoading,
    roleLoading,
    userRole,
    cloudLessons,
    cloudWorkspace,
    workspaceLoaded,
    cloudReady,
    syncActiveWorkspaceToCloud
  } = useCloudWorkspace();

  const isOwner = userRole === 'owner';
  const isCollaborator = userRole === 'collaborator';
  const lastCloudWsAppliedRef = useRef<number>(0);
  const skipNextCloudWsUploadRef = useRef<boolean>(false);
  const hasLocalMountRef = useRef<boolean>(false);
  const hasUserEditedSinceBootRef = useRef<boolean>(false);
  const collabInitializedRef = useRef<string | null>(null);
  const hasCloudWorkspaceRef = useRef<boolean>(false);
  hasCloudWorkspaceRef.current = Boolean(cloudWorkspace);
  const lastSyncedWorkspaceSigRef = useRef<string>('');
  const lastSelfUploadEndMsRef = useRef<number>(0);

  const initialPreset = useMemo(() => {
    const fallback =
      BUILT_IN_PRESETS.find(p => p.id === DEFAULT_PRESET_ID) || BUILT_IN_PRESETS[0];
    try {
      const raw = localStorage.getItem(ACTIVE_WORKSPACE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ProblemPreset>;
        if (parsed && Array.isArray(parsed.steps) && parsed.steps.length > 0) {
          return {
            id: typeof parsed.id === 'string' && parsed.id ? parsed.id : fallback.id,
            title: typeof parsed.title === 'string' ? parsed.title : fallback.title,
            fontStyle: (parsed.fontStyle === 'sans' ? 'sans' : 'kalam') as PresetFontStyle,
            boardTheme: (parsed.boardTheme || fallback.boardTheme || 'slate') as BoardTheme,
            stepFontSize:
              typeof parsed.stepFontSize === 'number' && Number.isFinite(parsed.stepFontSize)
                ? Math.min(36, Math.max(10, Math.round(parsed.stepFontSize)))
                : fallback.stepFontSize,
            autoHideQuestion:
              typeof parsed.autoHideQuestion === 'boolean'
                ? parsed.autoHideQuestion
                : fallback.autoHideQuestion ?? false,
            steps: parsed.steps.map(s => ({ ...s })),
            drawScript:
              typeof parsed.drawScript === 'string' ? parsed.drawScript : fallback.drawScript
          };
        }
      }
    } catch {
      // Ignore malformed localStorage
    }
    return fallback;
  }, []);

  // Studio Mode: Lesson Presentation vs Multimodal Assessment
  const [studioMode, setStudioMode] = useState<'lesson' | 'assessment'>('lesson');

  // Core Lesson State
  const [currentPresetId, setCurrentPresetId] = useState<string>(initialPreset.id);
  const [title, setTitle] = useState<string>(initialPreset.title);
  const [steps, setSteps] = useState<StepItem[]>(() =>
    initialPreset.steps.map(s => ({ ...s }))
  );
  const [drawScript, setDrawScript] = useState<string>(initialPreset.drawScript);

  // Live Step-Progress Playback Engine (starts strictly on command: Play / Space / Record)
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [startBreakSecs, setStartBreakSecs] = useState<number>(0);
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const [stepProgress, setStepProgress] = useState<number>(0);
  const playbackRef = useRef({ idx: 0, progress: 0 });

  // 4+ Precision Sliders State
  const [globalAnimSpeed, setGlobalAnimSpeed] = useState<number>(1);
  const [stepFontSize, setStepFontSize] = useState<number>(
    typeof initialPreset.stepFontSize === 'number' ? initialPreset.stepFontSize : 14
  );
  const [fontTargetStepIdx, setFontTargetStepIdx] = useState<number | null>(null);
  const [textFocusZoom, setTextFocusZoom] = useState<number>(100);
  const [silenceGapSec, setSilenceGapSec] = useState<number>(0.8);

  // Layout, Bordering & UI Modes (Locked by default; password-protected to permit modifications)
  const [lockPassword, setLockPassword] = useState<string>(() => {
    try {
      return localStorage.getItem(LOCK_PASSWORD_STORAGE_KEY) || DEFAULT_LOCK_PASS;
    } catch {
      return DEFAULT_LOCK_PASS;
    }
  });
  const [hasCustomLockPassword, setHasCustomLockPassword] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(LOCK_PASSWORD_STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [isLocked, setIsLocked] = useState<boolean>(true);
  const [isLockModalOpen, setIsLockModalOpen] = useState<boolean>(false);
  const [lockInputPass, setLockInputPass] = useState<string>('');
  const [lockNewPass, setLockNewPass] = useState<string>('');
  const [lockConfirmPass, setLockConfirmPass] = useState<string>('');
  const [lockModalError, setLockModalError] = useState<string | null>(null);

  const [isPresenting, setIsPresenting] = useState<boolean>(false);
  const [showMarginTimers, setShowMarginTimers] = useState<boolean>(false);
  const [showStepNumbers, setShowStepNumbers] = useState<boolean>(false);
  const [showNeonBoxes, setShowNeonBoxes] = useState<boolean>(false);
  const [showQuestionBox, setShowQuestionBox] = useState<boolean>(false);
  const [autoHideQuestion, setAutoHideQuestion] = useState<boolean>(false);
  const [presetFontStyle, setPresetFontStyle] = useState<PresetFontStyle>(
    initialPreset.fontStyle ?? 'kalam'
  );
  const [boardTheme, setBoardTheme] = useState<BoardTheme>(
    initialPreset.boardTheme ?? 'slate'
  );
  const [boardAppearance, setBoardAppearance] = useState<BoardAppearanceConfig>(() => {
    try {
      const raw = localStorage.getItem(BOARD_APPEARANCE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<BoardAppearanceConfig>;
        return {
          ...DEFAULT_BOARD_APPEARANCE,
          ...parsed
        };
      }
    } catch {
      // ignore malformed localStorage
    }
    return DEFAULT_BOARD_APPEARANCE;
  });
  const [isStylePopoverOpen, setIsStylePopoverOpen] = useState<boolean>(false);
  const [calloutOffset, setCalloutOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [calloutScale, setCalloutScale] = useState<number>(1);
  const [qCardRect, setQCardRect] = useState<QCardRect>({ x: 0.015, y: 0.015, w: 0.96, h: 0.085 });
  const [qCardFontSize, setQCardFontSize] = useState<number>(14);
  const [showFigHud, setShowFigHud] = useState<boolean>(false);
  const [isDiagramFull, setIsDiagramFull] = useState<boolean>(false);
  const [isResizingCols, setIsResizingCols] = useState<boolean>(false);
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [stageConnected, setStageConnected] = useState<boolean>(false);
  const [showSlidersBar, setShowSlidersBar] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem(BOARD_APPEARANCE_STORAGE_KEY, JSON.stringify(boardAppearance));
    } catch {
      // ignore storage quota limits
    }
  }, [boardAppearance]);

  // Built-in Clean 1080p/2K/4K Single-Screen Compositor & Tab/Stage Video Recorder
  const [recordQualityMode, setRecordQualityMode] = useState<RecordQualityMode>('1080p');
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isRecordingPaused, setIsRecordingPaused] = useState<boolean>(false);
  const [recordSecs, setRecordSecs] = useState<number>(0);
  const [recordBytes, setRecordBytes] = useState<number>(0);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [lastRecordedVideo, setLastRecordedVideo] = useState<{
    url: string;
    blob: Blob;
    filename: string;
    sizeText: string;
    modeLabel: string;
  } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordRafRef = useRef<number>(0);
  const recordIntervalRef = useRef<number>(0);
  const recordStopTimeoutRef = useRef<number>(0);
  const recordCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordPreviewHostRef = useRef<HTMLDivElement | null>(null);
  const recordedPreviewVideoRef = useRef<HTMLVideoElement | null>(null);
  const lastRecordedUrlRef = useRef<string | null>(null);
  const isRecordingPausedRef = useRef<boolean>(false);
  isRecordingPausedRef.current = isRecordingPaused;
  const logoImageRef = useRef<HTMLImageElement | null>(null);

  const updateLastRecordedVideo = useCallback(
    (
      next: {
        url: string;
        blob: Blob;
        filename: string;
        sizeText: string;
        modeLabel: string;
      } | null
    ) => {
      if (lastRecordedUrlRef.current && lastRecordedUrlRef.current !== next?.url) {
        URL.revokeObjectURL(lastRecordedUrlRef.current);
      }
      lastRecordedUrlRef.current = next?.url || null;
      setLastRecordedVideo(next);
    },
    []
  );

  // Three-column responsive widths (Flexible presets; default 38% Col1 / 38% Col2 / 24% Animation) + Overflow Mode
  const [autoFlowColumns, setAutoFlowColumns] = useState<boolean>(false);
  const [overflowMode, setOverflowMode] = useState<OverflowMode>('conveyor');
  const [colRatioPreset, setColRatioPreset] = useState<'38-38-24' | '35-35-30' | '40-40-20'>('38-38-24');
  const [col1Width, setCol1Width] = useState<number>(448);
  const [col2Width, setCol2Width] = useState<number>(448);
  const [col3Width, setCol3Width] = useState<number>(200);
  const [wsDimensions, setWsDimensions] = useState<{ w: number; h: number }>({ w: 1200, h: 680 });
  const savedColsRef = useRef<{ c1: number; c2: number; c3: number }>({ c1: 448, c2: 448, c3: 200 });
  const hasManualColWidthsRef = useRef<boolean>(false);
  const didPanRef = useRef<boolean>(false);

  // Diagram Zoom & Pan
  const [figZoom, setFigZoom] = useState<number>(1);
  const [figPan, setFigPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Inline Step Editing
  const [editingStepIdx, setEditingStepIdx] = useState<number | null>(null);
  const lastFocusedInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  // Modals & Popovers
  const [isGraphicsModalOpen, setIsGraphicsModalOpen] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('devamath.openGraphicsModal') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      if (isGraphicsModalOpen) sessionStorage.setItem('devamath.openGraphicsModal', '1');
      else sessionStorage.removeItem('devamath.openGraphicsModal');
    } catch {}
  }, [isGraphicsModalOpen]);
  const [isStepsModalOpen, setIsStepsModalOpen] = useState<boolean>(false);
  const [isGuideModalOpen, setIsGuideModalOpen] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Speech & Audio State
  const [isVoiceoverEnabled, setIsVoiceoverEnabled] = useState<boolean>(false);
  const [speechLang, setSpeechLang] = useState<string>('en-US');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>('');
  const [speechRate, setSpeechRate] = useState<number>(0.95);
  const lastSpokenStepIdxRef = useRef<number>(-1);
  const isSpeakingStepRef = useRef<boolean>(false);
  const [activeStepPhraseRevealed, setActiveStepPhraseRevealed] = useState<boolean>(true);

  // Active Tool & Optics Config
  const [activeTool, setActiveTool] = useState<StudioToolId>('none');
  const [arrowMode, setArrowMode] = useState<'single_short' | 'single_long'>('single_long');
  const [laserColor, setLaserColor] = useState<string>('#ef4444');
  const [laserStyle, setLaserStyle] = useState<LaserRenderStyle>('arrow');
  const [showLaserDot, setShowLaserDot] = useState<boolean>(false);
  const [fireContinuousRays, setFireContinuousRays] = useState<boolean>(false);
  const [spotlightRadius, setSpotlightRadius] = useState<number>(115);
  const [shapeConfig, setShapeConfig] = useState<ShapeDraftConfig>({
    radius: 56,
    width: 112,
    height: 76,
    angle: 60,
    rotation: 0,
    flipH: false,
    isSolid: false
  });

  // Workspace Optics & Smart Ray Groups State
  const [mousePos, setMousePos] = useState<{ x: number; y: number }>({ x: -500, y: -500 });
  const [placedShapes, setPlacedShapes] = useState<PlacedShape[]>([]);
  const [placedPoints, setPlacedPoints] = useState<PlacedPoint[]>([]);
  const [pointSeqIdx, setPointSeqIdx] = useState<number>(0);
  const [laserRays, setLaserRays] = useState<LaserRayGroup[]>([]);
  const [selectedRayGroupId, setSelectedRayGroupId] = useState<string | null>(null);
  const [hoveredRayHandle, setHoveredRayHandle] = useState<RayHandleHighlight | null>(null);
  const [snapTarget, setSnapTarget] = useState<{ x: number; y: number } | null>(null);
  const [activeChainOrigin, setActiveChainOrigin] = useState<{ x: number; y: number } | null>(null);
  const [activeChainPoints, setActiveChainPoints] = useState<{ x: number; y: number }[]>([]);
  const [arrows, setArrows] = useState<LaserArrow[]>([]);
  const [draftArrow, setDraftArrow] = useState<LaserArrow | null>(null);
  const [rulers, setRulers] = useState<RulerMeasurement[]>([]);
  const [draftRuler, setDraftRuler] = useState<RulerMeasurement | null>(null);
  const [sonarPings, setSonarPings] = useState<SonarPing[]>([]);
  const [disappearingStrokes, setDisappearingStrokes] = useState<DisappearingStroke[]>([]);
  const [permanentStrokes, setPermanentStrokes] = useState<DisappearingStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<DisappearingStroke | null>(null);
  const [textLabels, setTextLabels] = useState<CanvasTextLabel[]>([]);
  const [undoStack, setUndoStack] = useState<UndoAction[]>([]);

  // Inline Popover for Draggable Point Label
  const [pendingLabelCoord, setPendingLabelCoord] = useState<{ x: number; y: number } | null>(null);
  const [pendingLabelText, setPendingLabelText] = useState<string>('P');

  // Floating Video PiP
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [videoPos, setVideoPos] = useState<{ x: number; y: number }>({ x: 36, y: 36 });

  // DOM & Sync Refs
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const diagramCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const annCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const stepItemRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const syncChannelRef = useRef<BroadcastChannel | null>(null);
  const stageWindowRef = useRef<Window | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2400);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Compute Step Start/End Timestamps
  const computedSteps: ComputedStep[] = useMemo(() => {
    let acc = 0;
    return steps.map(s => {
      const dur = Math.max(1, Number(s.holdSecs) || 4);
      const item: ComputedStep = {
        ...s,
        startTime: acc,
        endTime: acc + dur
      };
      acc += dur;
      return item;
    });
  }, [steps]);

  const activeStep = computedSteps[activeStepIdx] || computedSteps[0];
  const currentTime = useMemo(() => {
    if (!activeStep) return 0;
    const dur = Math.max(1, activeStep.endTime - activeStep.startTime);
    return activeStep.startTime + stepProgress * dur;
  }, [activeStep, stepProgress]);

  // Keep activeStepIdx & fontTargetStepIdx clamped if steps are deleted
  useEffect(() => {
    if (steps.length > 0 && activeStepIdx >= steps.length) {
      const clamped = steps.length - 1;
      playbackRef.current = { idx: clamped, progress: 0 };
      setActiveStepIdx(clamped);
      setStepProgress(0);
    }
    if (fontTargetStepIdx !== null && fontTargetStepIdx >= steps.length) {
      setFontTargetStepIdx(null);
    }
  }, [steps.length, activeStepIdx, fontTargetStepIdx]);

  const resolvedFontTargetIdx =
    fontTargetStepIdx !== null && fontTargetStepIdx >= 0 && fontTargetStepIdx < steps.length
      ? fontTargetStepIdx
      : activeStepIdx;
  const targetFontStep = steps[resolvedFontTargetIdx] || activeStep;
  const customFontStepCount = useMemo(
    () => steps.filter(st => typeof st.customFontSize === 'number' && st.customFontSize >= 10).length,
    [steps]
  );
  const targetStepEffectiveFontSize =
    typeof targetFontStep?.customFontSize === 'number' && targetFontStep.customFontSize >= 10
      ? Math.min(48, Math.max(10, targetFontStep.customFontSize))
      : stepFontSize;

  const setSpecificStepFontSize = useCallback(
    (idx: number, nextPx: number | null) => {
      if (isCollaborator) return;
      const clamped = nextPx === null ? null : Math.min(48, Math.max(10, Math.round(nextPx)));
      setSteps(prev =>
        prev.map((st, i) => {
          if (i !== idx) return st;
          if (clamped === null) {
            const { customFontSize: _drop, ...rest } = st;
            return rest;
          }
          return { ...st, customFontSize: clamped };
        })
      );
      if (clamped === null) {
        showToast(`Step ${idx + 1} size set to Auto (${stepFontSize}px)`);
      } else {
        showToast(`Step ${idx + 1} font size set to ${clamped}px`);
      }
    },
    [isCollaborator, showToast, stepFontSize]
  );

  const applyGlobalFontSizeToAllSteps = useCallback(
    (targetPx?: number) => {
      if (isCollaborator) return;
      const cleanPx = Math.min(36, Math.max(10, Math.round((targetPx ?? stepFontSize) * 2) / 2));
      setStepFontSize(cleanPx);
      setSteps(prev => prev.map(({ customFontSize: _drop, ...st }) => st));
      showToast(`Fixed ${cleanPx}px across ALL steps & stages`);
    },
    [isCollaborator, showToast, stepFontSize]
  );

  const handleNudgeGlobalFont = useCallback(
    (delta: number) => {
      if (isCollaborator) return;
      const next = Math.min(36, Math.max(10, Math.round((stepFontSize + delta) * 2) / 2));
      setStepFontSize(next);
      if (customFontStepCount > 0) {
        showToast(`Global Text: ${next}px (${customFontStepCount} custom step${customFontStepCount > 1 ? 's' : ''} — click Fix All to unify)`);
      } else {
        showToast(`Text Size: ${next}px`);
      }
    },
    [customFontStepCount, isCollaborator, showToast, stepFontSize]
  );

  // Scroll active step into view inside column
  useEffect(() => {
    const el = stepItemRefs.current[activeStepIdx];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeStepIdx]);

  // Populate Web Speech Voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  // 1-Minute Pre-Start Standby Countdown (holds at Step 1 until Record/Play is clicked or countdown hits 0)
  useEffect(() => {
    if (isPlaying || startBreakSecs <= 0) return;
    const timer = window.setInterval(() => {
      setStartBreakSecs(prev => {
        if (prev <= 1) {
          setIsPlaying(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, startBreakSecs]);

  // Reset phrase reveal gate whenever active step changes
  useEffect(() => {
    const trig = (activeStep?.revealAfterPhrase || '').trim();
    if (!trig) {
      setActiveStepPhraseRevealed(true);
    } else {
      setActiveStepPhraseRevealed(false);
    }
    isSpeakingStepRef.current = false;
  }, [activeStepIdx, activeStep?.id, activeStep?.revealAfterPhrase]);

  // Trigger Speech Narration on Step Change with Inter-Utterance Silence Gap & Spoken-Phrase Reveal Sync
  useEffect(() => {
    if (!isVoiceoverEnabled || !activeStep) return;
    if (startBreakSecs > 0 && !isPlaying) return;
    if (lastSpokenStepIdxRef.current !== activeStepIdx) {
      lastSpokenStepIdxRef.current = activeStepIdx;
      if (activeStep.narration === '') {
        setActiveStepPhraseRevealed(true);
        return;
      }
      const toSpeak = activeStep.narration?.trim() ? activeStep.narration : activeStep.text;
      const trig = (activeStep.revealAfterPhrase || '').trim();
      const secTrigger = isSecondsRevealTrigger(trig);
      if (trig && secTrigger === null) {
        setActiveStepPhraseRevealed(false);
      }
      isSpeakingStepRef.current = true;
      speakText(toSpeak, {
        lang: speechLang,
        voiceName: selectedVoiceName,
        rate: speechRate,
        silenceGapSec,
        revealAfterPhrase: trig && secTrigger === null ? trig : undefined,
        onRevealPhraseReached: () => {
          if (trig && secTrigger === null) {
            setActiveStepPhraseRevealed(true);
          }
        },
        onComplete: () => {
          isSpeakingStepRef.current = false;
          if (trig && secTrigger === null) {
            setActiveStepPhraseRevealed(true);
          }
        }
      });
    }
  }, [
    activeStepIdx,
    activeStep,
    isVoiceoverEnabled,
    isPlaying,
    startBreakSecs,
    speechLang,
    selectedVoiceName,
    speechRate,
    silenceGapSec
  ]);

  useEffect(() => {
    return () => {
      if (videoSrc && videoSrc.startsWith('blob:')) {
        URL.revokeObjectURL(videoSrc);
      }
    };
  }, [videoSrc]);

  const compiledDrawFn = useMemo(() => compileLessonDrawFn(steps, drawScript), [steps, drawScript]);

  useEffect(() => {
    if (!hasLocalMountRef.current) {
      hasLocalMountRef.current = true;
      return;
    }
    try {
      const payload: ProblemPreset = {
        id: currentPresetId,
        title,
        fontStyle: presetFontStyle,
        boardTheme,
        stepFontSize,
        autoHideQuestion,
        steps,
        drawScript
      };
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, JSON.stringify(payload));
      if (!skipNextCloudWsUploadRef.current) {
        hasUserEditedSinceBootRef.current = true;
        localStorage.setItem(ACTIVE_WORKSPACE_UPDATED_KEY, String(Date.now()));
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [currentPresetId, title, steps, drawScript, presetFontStyle, boardTheme, stepFontSize, autoHideQuestion]);

  // Debounced Owner active workspace auto-sync across College & Home PCs (never depends on cloudWorkspace object ref)
  useEffect(() => {
    if (!isOwner || !cloudReady || !workspaceLoaded) return;
    if (skipNextCloudWsUploadRef.current) {
      skipNextCloudWsUploadRef.current = false;
      return;
    }
    if (!hasUserEditedSinceBootRef.current && hasCloudWorkspaceRef.current) {
      return;
    }
    const payload: ProblemPreset = {
      id: currentPresetId,
      title,
      fontStyle: presetFontStyle,
      boardTheme,
      stepFontSize,
      autoHideQuestion,
      steps,
      drawScript
    };
    const nextSig = buildWorkspaceContentSig(payload);
    if (nextSig === lastSyncedWorkspaceSigRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      lastSyncedWorkspaceSigRef.current = nextSig;
      lastSelfUploadEndMsRef.current = Date.now();
      try {
        localStorage.setItem(ACTIVE_WORKSPACE_UPDATED_KEY, String(Date.now()));
      } catch {}
      void syncActiveWorkspaceToCloud(payload)
        .then(() => {
          lastSelfUploadEndMsRef.current = Date.now();
          try {
            localStorage.setItem(ACTIVE_WORKSPACE_UPDATED_KEY, String(Date.now()));
          } catch {}
        })
        .catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [
    isOwner,
    cloudReady,
    workspaceLoaded,
    currentPresetId,
    title,
    steps,
    drawScript,
    presetFontStyle,
    boardTheme,
    stepFontSize,
    autoHideQuestion,
    syncActiveWorkspaceToCloud
  ]);

  const lastDrawErrorRef = useRef<string | null>(null);
  useEffect(() => {
    lastDrawErrorRef.current = null;
    if (drawScript.trim() && !compileDrawScript(drawScript)) {
      const diag = diagnoseDrawScript(drawScript);
      if (diag.error) {
        lastDrawErrorRef.current = diag.error;
        showToast(`Diagram script error: ${diag.error}`);
      }
    }
  }, [drawScript, showToast]);

  const latestCompiledDrawFnRef = useRef(compiledDrawFn);
  latestCompiledDrawFnRef.current = compiledDrawFn;

  useEffect(() => {
    const img = new Image();
    img.src = SCHOLA_LOJES_LOGO_DATA_URI;
    logoImageRef.current = img;
    return () => {
      if (recordRafRef.current) {
        cancelAnimationFrame(recordRafRef.current);
        recordRafRef.current = 0;
      }
      if (recordIntervalRef.current) {
        window.clearInterval(recordIntervalRef.current);
        recordIntervalRef.current = 0;
      }
      if (recordStopTimeoutRef.current) {
        window.clearTimeout(recordStopTimeoutRef.current);
        recordStopTimeoutRef.current = 0;
      }
      if (recordCanvasRef.current) {
        recordCanvasRef.current.remove();
        recordCanvasRef.current = null;
      }
      if (lastRecordedUrlRef.current) {
        URL.revokeObjectURL(lastRecordedUrlRef.current);
        lastRecordedUrlRef.current = null;
      }
    };
  }, []);

  const getRatioFraction = useCallback((preset: '38-38-24' | '35-35-30' | '40-40-20') => {
    if (preset === '35-35-30') return 0.35;
    if (preset === '40-40-20') return 0.4;
    return 0.38;
  }, []);

  // Track exact workspace dimensions so boundary-guarded auto-flow stays synchronized on resize
  useEffect(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const updateSize = () => {
      const w = Math.max(320, ws.clientWidth);
      const h = Math.max(240, ws.clientHeight);
      setWsDimensions(prev => (prev.w === w && prev.h === h ? prev : { w, h }));
      if (!hasManualColWidthsRef.current) {
        const avail = Math.max(240, w - 22);
        const frac = getRatioFraction(colRatioPreset);
        const colW = Math.floor(avail * frac);
        const c3Default = Math.max(130, Math.floor(avail * 0.17));
        setCol1Width(colW);
        setCol2Width(colW);
        setCol3Width(c3Default);
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(ws);
    return () => ro.disconnect();
  }, [isPresenting, colRatioPreset, getRatioFraction]);

  // Smooth Live Playback Loop (uses per-step speed + globalAnimSpeed without rewinding)
  const loopConfigRef = useRef({ isPlaying, steps, globalAnimSpeed });
  loopConfigRef.current = { isPlaying, steps, globalAnimSpeed };

  const lastFrameRef = useRef<number>(performance.now());
  useEffect(() => {
    let rafId = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;
      const cfg = loopConfigRef.current;

      if (cfg.isPlaying && cfg.steps.length > 0) {
        let { idx, progress } = playbackRef.current;
        if (idx >= cfg.steps.length) idx = cfg.steps.length - 1;
        const currStep = cfg.steps[idx];
        const dur = Math.max(1, Number(currStep?.holdSecs) || 4);
        const stepSpd = Math.max(0.25, currStep?.stepSpeed ?? 1);
        const effSpeed = cfg.globalAnimSpeed * stepSpd;

        progress += (dt * effSpeed) / dur;
        if (progress >= 1) {
          if (idx < cfg.steps.length - 1) {
            idx += 1;
            progress = 0;
            playbackRef.current = { idx, progress };
            setActiveStepIdx(idx);
            setStepProgress(0);
          } else {
            playbackRef.current = { idx, progress: 1 };
            setStepProgress(1);
            setIsPlaying(false);
          }
        } else {
          playbackRef.current = { idx, progress };
          setStepProgress(progress);
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    lastFrameRef.current = performance.now();
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const effectiveShowQuestionBox = computeEffectiveShowQuestionBox(
    steps,
    activeStepIdx,
    showQuestionBox,
    autoHideQuestion
  );
  const isKalamPreset = presetFontStyle === 'kalam';
  const activeTextFontFamily = isKalamPreset
    ? "'Kalam', cursive"
    : "'Plus Jakarta Sans', system-ui, sans-serif";
  const themePalette = getBoardThemePalette(boardTheme);

  const effectiveActiveStepPhraseRevealed = useMemo(() => {
    const trig = (activeStep?.revealAfterPhrase || '').trim();
    if (!trig) return true;
    const secDelay = isSecondsRevealTrigger(trig);
    if (secDelay !== null) {
      const frac = computePhraseRevealFraction(activeStep?.narration, trig, activeStep?.holdSecs);
      return stepProgress >= frac;
    }
    if (isVoiceoverEnabled) {
      if (activeStepPhraseRevealed) return true;
      return !isSpeakingStepRef.current && stepProgress >= 0.96;
    }
    const frac = computePhraseRevealFraction(activeStep?.narration, trig, activeStep?.holdSecs);
    return stepProgress >= frac;
  }, [activeStep, stepProgress, isVoiceoverEnabled, activeStepPhraseRevealed]);

  const stepFlowLayout = useMemo(
    () =>
      computeStepColumnAssignments({
        steps,
        autoFlowColumns,
        overflowMode,
        activeStepIdx,
        activeStepTextRevealed: effectiveActiveStepPhraseRevealed,
        wsWidth: wsDimensions.w,
        wsHeight: wsDimensions.h,
        col1Width,
        col2Width,
        col3CandidateWidth: Math.max(
          130,
          Math.min(col3Width, Math.max(130, wsDimensions.w - col1Width - col2Width - 28))
        ),
        stepFontSize,
        textFocusZoom,
        showMarginTimers,
        showStepNumbers,
        fontFamily: activeTextFontFamily,
        showQuestionBox: effectiveShowQuestionBox,
        qCardRect,
        headerOffsetPx: 0,
        textScale: 1
      }),
    [
      steps,
      autoFlowColumns,
      overflowMode,
      activeStepIdx,
      effectiveActiveStepPhraseRevealed,
      wsDimensions,
      col1Width,
      col2Width,
      col3Width,
      stepFontSize,
      textFocusZoom,
      showMarginTimers,
      showStepNumbers,
      activeTextFontFamily,
      effectiveShowQuestionBox,
      qCardRect
    ]
  );

  const hasRevealedCol3Step = useMemo(
    () => stepFlowLayout.assignments.some((col, idx) => col === 'col3' && idx <= activeStepIdx),
    [stepFlowLayout.assignments, activeStepIdx]
  );

  const effectiveCol3Width = useMemo(() => {
    if (isDiagramFull || overflowMode !== 'col3' || !stepFlowLayout.needsCol3 || !hasRevealedCol3Step) return 0;
    // Column 3 reduces the remaining Animation column space without shrinking Col 1 or Col 2
    const maxAvail = Math.max(0, wsDimensions.w - col1Width - col2Width - 28);
    return Math.min(col3Width, maxAvail);
  }, [
    isDiagramFull,
    overflowMode,
    stepFlowLayout.needsCol3,
    hasRevealedCol3Step,
    wsDimensions.w,
    col1Width,
    col2Width,
    col3Width
  ]);

  // Build Normalized Snapshot for 2nd-Screen Stage Sync
  const buildStageSnapshot = useCallback((): StageSyncSnapshot => {
    const ws = workspaceRef.current;
    const wsW = Math.max(1, ws?.clientWidth || wsDimensions.w || 1200);
    const wsH = Math.max(1, ws?.clientHeight || wsDimensions.h || 700);
    const minDim = Math.min(wsW, wsH);
    const nx = (x: number) => x / wsW;
    const ny = (y: number) => y / wsH;

    return {
      type: 'STATE_SYNC',
      timestamp: Date.now(),
      title,
      steps,
      drawScript,
      activeStepIdx,
      activeStepTextRevealed: effectiveActiveStepPhraseRevealed,
      stepProgress,
      currentTime,
      isPlaying,
      isRecording,
      globalAnimSpeed,
      textFocusZoom,
      stepFontSize,
      srcWsWidth: wsW,
      srcWsHeight: wsH,
      col1Ratio: col1Width / wsW,
      col2Ratio: col2Width / wsW,
      col3Ratio: (effectiveCol3Width > 0 ? effectiveCol3Width : col3Width) / wsW,
      autoFlowColumns,
      overflowMode,
      resolvedStepCols: stepFlowLayout.assignments,
      figZoom,
      figPanRatio: { x: figPan.x / wsW, y: figPan.y / wsH },
      showGrid,
      showMarginTimers,
      showStepNumbers,
      showNeonBoxes,
      showQuestionBox,
      autoHideQuestion,
      presetFontStyle,
      boardTheme,
      boardAppearance,
      calloutPosRatio: { x: calloutOffset.x / wsW, y: calloutOffset.y / wsH },
      calloutScale,
      qCardRect,
      qCardFontSize,
      showFigHud,
      activeTool,
      laserColor,
      laserStyle,
      showLaserDot,
      fireContinuousRays,
      spotlightRadiusRatio: spotlightRadius / minDim,
      mousePosNorm: { x: nx(mousePos.x), y: ny(mousePos.y) },
      shapeConfig,
      placedShapes: placedShapes.map(s => ({ ...s, x: nx(s.x), y: ny(s.y) })),
      placedPoints: placedPoints.map(p => ({ ...p, x: nx(p.x), y: ny(p.y) })),
      laserRays: laserRays.map(g => ({
        ...g,
        origin: { x: nx(g.origin.x), y: ny(g.origin.y) },
        points: g.points.map(pt => ({ x: nx(pt.x), y: ny(pt.y) }))
      })),
      activeChainOrigin: activeChainOrigin
        ? { x: nx(activeChainOrigin.x), y: ny(activeChainOrigin.y) }
        : null,
      activeChainPoints: activeChainPoints.map(pt => ({ x: nx(pt.x), y: ny(pt.y) })),
      arrows: arrows.map(a => ({ ...a, x1: nx(a.x1), y1: ny(a.y1), x2: nx(a.x2), y2: ny(a.y2) })),
      draftArrow: draftArrow
        ? {
            ...draftArrow,
            x1: nx(draftArrow.x1),
            y1: ny(draftArrow.y1),
            x2: nx(draftArrow.x2),
            y2: ny(draftArrow.y2)
          }
        : null,
      rulers: rulers.map(r => ({ ...r, x1: nx(r.x1), y1: ny(r.y1), x2: nx(r.x2), y2: ny(r.y2) })),
      draftRuler: draftRuler
        ? {
            ...draftRuler,
            x1: nx(draftRuler.x1),
            y1: ny(draftRuler.y1),
            x2: nx(draftRuler.x2),
            y2: ny(draftRuler.y2)
          }
        : null,
      sonarPings: sonarPings.map(p => ({ ...p, x: nx(p.x), y: ny(p.y) })),
      disappearingStrokes: disappearingStrokes.map(s => ({
        ...s,
        points: s.points.map(pt => ({ ...pt, x: nx(pt.x), y: ny(pt.y) }))
      })),
      permanentStrokes: permanentStrokes.map(s => ({
        ...s,
        points: s.points.map(pt => ({ ...pt, x: nx(pt.x), y: ny(pt.y) }))
      })),
      activeStroke: activeStroke
        ? {
            ...activeStroke,
            points: activeStroke.points.map(pt => ({ ...pt, x: nx(pt.x), y: ny(pt.y) }))
          }
        : null,
      textLabels: textLabels.map(l => ({ ...l, x: nx(l.x), y: ny(l.y) }))
    };
  }, [
    title,
    steps,
    drawScript,
    activeStepIdx,
    stepProgress,
    currentTime,
    isPlaying,
    isRecording,
    globalAnimSpeed,
    textFocusZoom,
    stepFontSize,
    col1Width,
    col2Width,
    col3Width,
    effectiveCol3Width,
    autoFlowColumns,
    overflowMode,
    stepFlowLayout.assignments,
    wsDimensions.w,
    wsDimensions.h,
    figZoom,
    figPan,
    showGrid,
    showMarginTimers,
    showStepNumbers,
    showNeonBoxes,
    showQuestionBox,
    autoHideQuestion,
    presetFontStyle,
    boardTheme,
    boardAppearance,
    calloutOffset,
    calloutScale,
    qCardRect,
    qCardFontSize,
    showFigHud,
    activeTool,
    laserColor,
    laserStyle,
    showLaserDot,
    fireContinuousRays,
    spotlightRadius,
    mousePos,
    shapeConfig,
    placedShapes,
    placedPoints,
    laserRays,
    activeChainOrigin,
    activeChainPoints,
    arrows,
    draftArrow,
    rulers,
    draftRuler,
    sonarPings,
    disappearingStrokes,
    permanentStrokes,
    activeStroke,
    textLabels
  ]);

  const latestBuildSnapshotRef = useRef(buildStageSnapshot);
  latestBuildSnapshotRef.current = buildStageSnapshot;

  // BroadcastChannel & direct window.postMessage setup + REQUEST_SYNC listener (handles Chrome Storage Partitioning)
  useEffect(() => {
    const ch = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(SYNC_CHANNEL_NAME) : null;
    syncChannelRef.current = ch;
    if (ch) {
      ch.onmessage = ev => {
        if (ev.data?.type === 'REQUEST_SYNC') {
          setStageConnected(true);
          const snap = latestBuildSnapshotRef.current();
          ch.postMessage(snap);
        }
      };
    }

    const safeTargetOrigin =
      window.location.origin && window.location.origin !== 'null' ? window.location.origin : '*';

    const onWindowMessage = (ev: MessageEvent) => {
      if (
        window.location.origin &&
        window.location.origin !== 'null' &&
        ev.origin !== window.location.origin
      ) {
        return;
      }
      if (ev.data?.type === 'REQUEST_SYNC' && ev.source && 'postMessage' in ev.source) {
        const srcWin = ev.source as Window;
        stageWindowRef.current = srcWin;
        setStageConnected(true);
        const snap = latestBuildSnapshotRef.current();
        try {
          srcWin.postMessage(snap, safeTargetOrigin);
        } catch {
          // ignore closed window
        }
      }
    };
    window.addEventListener('message', onWindowMessage);

    const closedCheck = window.setInterval(() => {
      if (stageWindowRef.current && stageWindowRef.current.closed) {
        stageWindowRef.current = null;
        setStageConnected(false);
      }
    }, 1500);

    return () => {
      window.clearInterval(closedCheck);
      window.removeEventListener('message', onWindowMessage);
      ch?.close();
      syncChannelRef.current = null;
    };
  }, []);

  // Push live state updates to 2nd Screen Stage (both BroadcastChannel & opener/target postMessage)
  useEffect(() => {
    const snap = buildStageSnapshot();
    syncChannelRef.current?.postMessage(snap);
    if (stageWindowRef.current && !stageWindowRef.current.closed) {
      const safeTargetOrigin =
        window.location.origin && window.location.origin !== 'null' ? window.location.origin : '*';
      try {
        stageWindowRef.current.postMessage(snap, safeTargetOrigin);
      } catch {
        // ignore closed target
      }
    }
  }, [buildStageSnapshot]);

  // Persist occasional snapshot to localStorage so newly opened tabs load immediately
  useEffect(() => {
    try {
      const snap = latestBuildSnapshotRef.current();
      localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(snap));
    } catch {
      // ignore storage quota limits
    }
  }, [
    currentPresetId,
    title,
    steps,
    drawScript,
    activeStepIdx,
    col1Width,
    col2Width,
    showNeonBoxes,
    showQuestionBox,
    qCardRect,
    qCardFontSize,
    stepFontSize,
    textFocusZoom,
    boardAppearance
  ]);

  // Finalize & isolate active stroke or ray group on tool switch
  const finalizeActiveSession = useCallback(
    (overrideTool?: StudioToolId) => {
      const toolUsed = overrideTool ?? activeTool;
      setActiveStroke(prev => {
        if (prev && prev.points.length >= 2) {
          const id = prev.id || `st-${Date.now()}-${Math.random()}`;
          const committed: DisappearingStroke = { ...prev, id };
          if (prev.isFade) {
            setDisappearingStrokes(ds => [...ds, committed]);
          } else {
            setPermanentStrokes(ps => [...ps, committed]);
          }
          setUndoStack(u => [...u, { type: 'stroke', id }]);
        }
        return null;
      });

      setActiveChainOrigin(origin => {
        if (origin) {
          setActiveChainPoints(pts => {
            if (pts.length > 0) {
              const modeMap: Record<string, LaserRayGroup['mode']> = {
                laserBeam: 'beam',
                laserDotted: 'dotted',
                laserChain: 'chain',
                converge: 'converge',
                diverge: 'diverge'
              };
              const groupId = `ray-${Date.now()}-${Math.random()}`;
              const group: LaserRayGroup = {
                id: groupId,
                mode: modeMap[toolUsed] || 'beam',
                origin,
                points: pts,
                color: laserColor,
                renderStyle: laserStyle,
                linkedStepIdx: null
              };
              setLaserRays(prev => [...prev, group]);
              setSelectedRayGroupId(groupId);
              setUndoStack(u => [...u, { type: 'ray', id: groupId }]);
            }
            return [];
          });
        } else {
          setActiveChainPoints([]);
        }
        return null;
      });

      setDraftArrow(null);
      setDraftRuler(null);
    },
    [activeTool, laserColor, laserStyle]
  );

  const selectTool = useCallback(
    (nextTool: StudioToolId) => {
      if (isLocked) {
        showToast('Studio locked — unlock with password to use drawing tools');
        return;
      }
      if (nextTool === 'arrow1' && activeTool === 'arrow1') {
        setArrowMode(m => {
          const next = m === 'single_long' ? 'single_short' : 'single_long';
          showToast(next === 'single_short' ? 'Single Arrow: Short Snap Mode' : 'Single Arrow: Drag Length Mode');
          return next;
        });
        return;
      }
      if (nextTool === activeTool) {
        finalizeActiveSession(activeTool);
        setActiveTool('none');
        setSelectedRayGroupId(null);
        setHoveredRayHandle(null);
        setSnapTarget(null);
        return;
      }
      if (nextTool !== activeTool) {
        finalizeActiveSession(activeTool);
        setActiveTool(nextTool);
        if (nextTool !== 'pointer') {
          setSelectedRayGroupId(null);
          setHoveredRayHandle(null);
          setSnapTarget(null);
        }
      }
    },
    [activeTool, finalizeActiveSession, isLocked, showToast]
  );

  // Magnetic Vertex Snap Helper (snaps within 14px to placed points, ray nodes, or diagram center)
  const findSnapTarget = useCallback(
    (pt: { x: number; y: number }, ignoreRayGroupId?: string | null): { x: number; y: number } | null => {
      const threshold = 14;
      let best: { x: number; y: number; dist: number } | null = null;

      const check = (cx: number, cy: number) => {
        const d = Math.hypot(pt.x - cx, pt.y - cy);
        if (d <= threshold && (!best || d < best.dist)) {
          best = { x: cx, y: cy, dist: d };
        }
      };

      placedPoints.forEach(p => check(p.x, p.y));
      laserRays.forEach(g => {
        if (g.id === ignoreRayGroupId) return;
        check(g.origin.x, g.origin.y);
        g.points.forEach(gp => check(gp.x, gp.y));
      });

      const ws = workspaceRef.current;
      const cBox = canvasBoxRef.current;
      if (ws && cBox) {
        const wsR = ws.getBoundingClientRect();
        const cR = cBox.getBoundingClientRect();
        check(cR.left - wsR.left + cR.width / 2 + figPan.x, cR.top - wsR.top + cR.height / 2 + figPan.y);
      }

      return best ? { x: (best as { x: number; y: number }).x, y: (best as { x: number; y: number }).y } : null;
    },
    [placedPoints, laserRays, figPan]
  );

  // Ray Handle Hit-Test Helper for Smart Ray Groups
  const hitTestRayHandle = useCallback(
    (pt: { x: number; y: number }): RayHandleHighlight | null => {
      const hitRadius = 13;
      const visibleGroups = laserRays.filter(
        g => g.linkedStepIdx === undefined || g.linkedStepIdx === null || g.linkedStepIdx === activeStepIdx
      );
      for (let i = visibleGroups.length - 1; i >= 0; i--) {
        const g = visibleGroups[i];
        if (Math.hypot(pt.x - g.origin.x, pt.y - g.origin.y) <= hitRadius) {
          return { groupId: g.id, target: 'origin' };
        }
        for (let pIdx = 0; pIdx < g.points.length; pIdx++) {
          if (Math.hypot(pt.x - g.points[pIdx].x, pt.y - g.points[pIdx].y) <= hitRadius) {
            return { groupId: g.id, target: pIdx };
          }
        }
      }
      return null;
    },
    [laserRays, activeStepIdx]
  );

  const didInitColsRef = useRef<boolean>(false);

  // Sync Column Bounds Strictly Inside Workspace on Mount & Window Resize
  useEffect(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const DIVIDERS_RESERVE = 22; // 6px Col1|Col2 + 8px LeftAnim + 8px TerminalRight
    const ro = new ResizeObserver(() => {
      const wsW = ws.clientWidth;
      if (wsW <= 0) return;
      const maxTextW = Math.max(0, wsW - DIVIDERS_RESERVE);

      if (!didInitColsRef.current) {
        didInitColsRef.current = true;
        const targetMaxInit = Math.floor(maxTextW * 0.62);
        const half = Math.min(320, Math.floor(targetMaxInit / 2));
        setCol1Width(half);
        setCol2Width(half);
      } else {
        setCol1Width(c1 => {
          const clamped1 = Math.min(c1, maxTextW);
          setCol2Width(c2 => Math.min(c2, Math.max(0, maxTextW - clamped1)));
          return clamped1;
        });
      }

      setTextLabels(prev =>
        prev.map(lbl => ({
          ...lbl,
          x: Math.max(18, Math.min(wsW - 18, lbl.x)),
          y: Math.max(18, Math.min(ws.clientHeight - 18, lbl.y))
        }))
      );

      const snap = latestBuildSnapshotRef.current();
      syncChannelRef.current?.postMessage(snap);
      if (stageWindowRef.current && !stageWindowRef.current.closed) {
        const safeTargetOrigin =
          window.location.origin && window.location.origin !== 'null' ? window.location.origin : '*';
        try {
          stageWindowRef.current.postMessage(snap, safeTargetOrigin);
        } catch {
          // ignore closed target
        }
      }
    });
    ro.observe(ws);
    return () => ro.disconnect();
  }, []);

  // Render Coordinate Grid Canvas
  useEffect(() => {
    const gridCanvas = gridCanvasRef.current;
    const ws = workspaceRef.current;
    if (!gridCanvas || !ws) return;

    const drawGrid = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = ws.clientWidth;
      const h = ws.clientHeight;
      gridCanvas.width = Math.max(1, Math.floor(w * dpr));
      gridCanvas.height = Math.max(1, Math.floor(h * dpr));
      const ctx = gridCanvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (!showGrid) return;

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 1;
      const step = 32;
      for (let x = 0; x <= w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    };

    drawGrid();
    const ro = new ResizeObserver(drawGrid);
    ro.observe(ws);
    return () => ro.disconnect();
  }, [showGrid]);

  // Continuous Animation Render Loop for Diagram Canvas + Annotation Canvas
  const renderStateRef = useRef({
    currentTime,
    activeStepIdx,
    stepProgress,
    isPlaying,
    figZoom,
    figPan,
    compiledDrawFn,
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
  });

  renderStateRef.current = {
    currentTime,
    activeStepIdx,
    stepProgress,
    isPlaying,
    figZoom,
    figPan,
    compiledDrawFn,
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
  };

  useEffect(() => {
    let rafId = 0;
    const renderAll = () => {
      const st = renderStateRef.current;
      const now = performance.now();

      // 1. Render Top-Layer Workspace-Wide Diagram Canvas (moves freely above Col 1/2/3 without clipping)
      const dCanvas = diagramCanvasRef.current;
      const cBox = canvasBoxRef.current;
      const ws = workspaceRef.current;
      if (dCanvas && ws) {
        const dpr = window.devicePixelRatio || 1;
        const wsW = ws.clientWidth;
        const wsH = ws.clientHeight;
        const targetW = Math.max(1, Math.floor(wsW * dpr));
        const targetH = Math.max(1, Math.floor(wsH * dpr));
        if (dCanvas.width !== targetW || dCanvas.height !== targetH) {
          dCanvas.width = targetW;
          dCanvas.height = targetH;
        }
        const ctx = dCanvas.getContext('2d');
        if (ctx && wsW > 0 && wsH > 0) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, wsW, wsH);
          if (st.compiledDrawFn) {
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
            ctx.translate(baseCenterX + st.figPan.x, baseCenterY + st.figPan.y);
            ctx.scale(st.figZoom, st.figZoom);
            try {
              (window as unknown as Record<string, unknown>).fontStyle = isKalamPreset
                ? 'handwritten'
                : 'standard';
              const effectiveProgress =
                !st.isPlaying && st.stepProgress === 0 ? 1 : st.stepProgress;
              st.compiledDrawFn(
                ctx,
                drawW,
                cH,
                st.activeStepIdx,
                effectiveProgress,
                st.currentTime
              );
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'Runtime error in drawScript';
              if (lastDrawErrorRef.current !== msg) {
                lastDrawErrorRef.current = msg;
                showToast(`Diagram script error: ${msg}`);
              }
            }
            ctx.restore();
          }
        }
      }

      // 2. Render Border-Contained Optics Annotation Canvas
      const aCanvas = annCanvasRef.current;
      if (aCanvas && ws) {
        const dpr = window.devicePixelRatio || 1;
        const w = ws.clientWidth;
        const h = ws.clientHeight;
        const targetW = Math.max(1, Math.floor(w * dpr));
        const targetH = Math.max(1, Math.floor(h * dpr));
        if (aCanvas.width !== targetW || aCanvas.height !== targetH) {
          aCanvas.width = targetW;
          aCanvas.height = targetH;
        }
        const actx = aCanvas.getContext('2d');
        if (actx && w > 0 && h > 0) {
          actx.setTransform(dpr, 0, 0, dpr, 0, 0);

          renderOpticsLayer({
            ctx: actx,
            width: w,
            height: h,
            now,
            diagramCanvas: dCanvas,
            diagramOffsetX: 0,
            diagramOffsetY: 0,
            activeStepIdx: st.activeStepIdx,
            activeTool: st.activeTool,
            isLocked: st.isLocked,
            laserColor: st.laserColor,
            laserStyle: st.laserStyle,
            showLaserDot: st.showLaserDot,
            fireContinuousRays: st.fireContinuousRays,
            mousePos: st.mousePos,
            spotlightRadius: st.spotlightRadius,
            shapeConfig: st.shapeConfig,
            placedShapes: st.placedShapes,
            placedPoints: st.placedPoints,
            laserRays: st.laserRays,
            selectedRayGroupId: st.selectedRayGroupId,
            hoveredRayHandle: st.hoveredRayHandle,
            snapTarget: st.snapTarget,
            activeChainOrigin: st.activeChainOrigin,
            activeChainPoints: st.activeChainPoints,
            arrows: st.arrows,
            draftArrow: st.draftArrow,
            rulers: st.rulers,
            draftRuler: st.draftRuler,
            sonarPings: st.sonarPings,
            disappearingStrokes: st.disappearingStrokes,
            permanentStrokes: st.permanentStrokes,
            activeStroke: st.activeStroke
          });
        }
      }

      rafId = requestAnimationFrame(renderAll);
    };
    rafId = requestAnimationFrame(renderAll);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Prune expired disappearing strokes & sonar pings cleanly (no-op when empty)
  useEffect(() => {
    const id = setInterval(() => {
      const now = performance.now();
      setDisappearingStrokes(prev => {
        if (prev.length === 0) return prev;
        const next = prev.filter(s => s.points[0] && now - s.points[0].time < 2600);
        return next.length === prev.length ? prev : next;
      });
      setSonarPings(prev => {
        if (prev.length === 0) return prev;
        const next = prev.filter(p => now - p.startTime < 2200);
        return next.length === prev.length ? prev : next;
      });
    }, 800);
    return () => clearInterval(id);
  }, []);

  // Actions: Undo, Clear, Play/Pause, Reset, Jump Step
  const handleUndo = useCallback(() => {
    if (activeChainOrigin) {
      if (activeChainPoints.length > 0) {
        setActiveChainPoints(pts => pts.slice(0, -1));
      } else {
        setActiveChainOrigin(null);
      }
      return;
    }

    setUndoStack(prev => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      if (last.type === 'shape') {
        setPlacedShapes(s => s.filter(item => item.id !== last.id));
      } else if (last.type === 'point') {
        setPlacedPoints(s => s.filter(item => item.id !== last.id));
        setPointSeqIdx(n => Math.max(0, n - 1));
      } else if (last.type === 'ray') {
        setLaserRays(s => s.filter(item => item.id !== last.id));
        setSelectedRayGroupId(curr => (curr === last.id ? null : curr));
      } else if (last.type === 'arrow') {
        setArrows(s => s.filter(item => item.id !== last.id));
      } else if (last.type === 'ruler') {
        setRulers(s => s.filter(item => item.id !== last.id));
      } else if (last.type === 'sonar') {
        setSonarPings(s => s.filter(item => item.id !== last.id));
      } else if (last.type === 'label') {
        setTextLabels(s => s.filter(item => item.id !== last.id));
      } else if (last.type === 'stroke') {
        setPermanentStrokes(s => s.filter(item => item.id !== last.id));
        setDisappearingStrokes(s => s.filter(item => item.id !== last.id));
      } else if (last.type === 'delete_step') {
        setSteps(curr => {
          const copy = [...curr];
          copy.splice(last.index, 0, last.step);
          return copy;
        });
      }
      return prev.slice(0, -1);
    });
  }, [activeChainOrigin, activeChainPoints.length]);

  const handleClearOptics = useCallback(() => {
    setPlacedShapes([]);
    setPlacedPoints([]);
    setPointSeqIdx(0);
    setLaserRays([]);
    setSelectedRayGroupId(null);
    setHoveredRayHandle(null);
    setSnapTarget(null);
    setActiveChainOrigin(null);
    setActiveChainPoints([]);
    setArrows([]);
    setDraftArrow(null);
    setRulers([]);
    setDraftRuler(null);
    setSonarPings([]);
    setDisappearingStrokes([]);
    setPermanentStrokes([]);
    setActiveStroke(null);
    setTextLabels([]);
    setFireContinuousRays(false);
    setPendingLabelCoord(null);
    setUndoStack([]);
    showToast('Workspace optics & annotations cleared');
  }, [showToast]);

  const jumpToStep = useCallback(
    (idx: number) => {
      if (steps.length === 0) return;
      setStartBreakSecs(0);
      const clamped = Math.max(0, Math.min(steps.length - 1, idx));
      playbackRef.current = { idx: clamped, progress: 0 };
      setActiveStepIdx(clamped);
      setStepProgress(0);
      lastSpokenStepIdxRef.current = -1;
    },
    [steps.length]
  );

  const handleTogglePlay = useCallback(() => {
    setStartBreakSecs(0);
    setIsPlaying(p => {
      if (!p && activeStepIdx >= steps.length - 1 && stepProgress >= 0.98) {
        playbackRef.current = { idx: 0, progress: 0 };
        setActiveStepIdx(0);
        setStepProgress(0);
        lastSpokenStepIdxRef.current = -1;
      }
      return !p;
    });
  }, [activeStepIdx, stepProgress, steps.length]);

  const handleResetTimeline = useCallback(() => {
    setStartBreakSecs(0);
    playbackRef.current = { idx: 0, progress: 0 };
    setActiveStepIdx(0);
    setStepProgress(0);
    setIsPlaying(false);
    lastSpokenStepIdxRef.current = -1;
    stopSpeaking();
  }, []);

  const handleResetZoom = useCallback(() => {
    setFigZoom(1);
    setFigPan({ x: 0, y: 0 });
    showToast('Canvas zoom & position reset');
  }, [showToast]);

  const handleSelectPreset = useCallback(
    (preset: ProblemPreset) => {
      handleClearOptics();
      setCurrentPresetId(preset.id);
      setTitle(preset.title);
      setPresetFontStyle(preset.fontStyle ?? 'kalam');
      setBoardTheme(preset.boardTheme ?? 'slate');
      if (typeof preset.stepFontSize === 'number' && Number.isFinite(preset.stepFontSize)) {
        setStepFontSize(Math.min(36, Math.max(10, Math.round(preset.stepFontSize))));
      }
      setAutoHideQuestion(preset.autoHideQuestion ?? false);
      setCalloutOffset({ x: 0, y: 0 });
      setCalloutScale(1);
      setSteps(preset.steps.map(s => ({ ...s })));
      setDrawScript(preset.drawScript);
      playbackRef.current = { idx: 0, progress: 0 };
      setActiveStepIdx(0);
      setStepProgress(0);
      setIsPlaying(false);
      setStartBreakSecs(0);
      setFigZoom(1);
      setFigPan({ x: 0, y: 0 });
      lastSpokenStepIdxRef.current = -1;
      isSpeakingStepRef.current = false;
      stopSpeaking();
    },
    [handleClearOptics]
  );

  const handleToggleDiagramFull = useCallback(() => {
    setIsDiagramFull(prev => {
      if (!prev) {
        savedColsRef.current = {
          c1: col1Width > 20 ? col1Width : 320,
          c2: col2Width > 20 ? col2Width : 340,
          c3: col3Width > 20 ? col3Width : 280
        };
        setCol1Width(0);
        setCol2Width(0);
        return true;
      } else {
        const wsW = workspaceRef.current?.clientWidth || 1000;
        const maxText = Math.max(0, wsW - 22);
        const totalSaved = savedColsRef.current.c1 + savedColsRef.current.c2;
        if (totalSaved > maxText) {
          const ratio = maxText / totalSaved;
          setCol1Width(Math.floor(savedColsRef.current.c1 * ratio));
          setCol2Width(Math.floor(savedColsRef.current.c2 * ratio));
        } else {
          setCol1Width(savedColsRef.current.c1);
          setCol2Width(savedColsRef.current.c2);
        }
        setCol3Width(savedColsRef.current.c3);
        return false;
      }
    });
  }, [col1Width, col2Width, col3Width]);

  const latestLocalSigRef = useRef<string>('');
  latestLocalSigRef.current = buildWorkspaceContentSig({
    id: currentPresetId,
    title,
    fontStyle: presetFontStyle,
    boardTheme,
    stepFontSize,
    autoHideQuestion,
    steps,
    drawScript
  });

  // Apply newer Owner Cloud Workspace automatically ONLY when genuinely updated from another PC
  useEffect(() => {
    if (!isOwner || !cloudWorkspace || cloudWorkspace.steps.length === 0) return;
    const remoteSig = buildWorkspaceContentSig(cloudWorkspace);
    if (remoteSig === latestLocalSigRef.current || remoteSig === lastSyncedWorkspaceSigRef.current) {
      lastCloudWsAppliedRef.current = Math.max(lastCloudWsAppliedRef.current, cloudWorkspace.updatedAtMs);
      lastSyncedWorkspaceSigRef.current = remoteSig;
      return;
    }
    if (Date.now() - lastSelfUploadEndMsRef.current < 10000) {
      return;
    }
    let localTs = 0;
    try {
      localTs = Number(localStorage.getItem(ACTIVE_WORKSPACE_UPDATED_KEY) || '0') || 0;
    } catch {}
    if (
      cloudWorkspace.updatedAtMs > localTs + 1500 &&
      cloudWorkspace.updatedAtMs > lastCloudWsAppliedRef.current
    ) {
      lastCloudWsAppliedRef.current = cloudWorkspace.updatedAtMs;
      lastSyncedWorkspaceSigRef.current = remoteSig;
      skipNextCloudWsUploadRef.current = true;
      handleSelectPreset(cloudWorkspace);
      try {
        localStorage.setItem(ACTIVE_WORKSPACE_UPDATED_KEY, String(cloudWorkspace.updatedAtMs));
      } catch {}
      showToast('Synced latest active lesson from Cloud');
    }
  }, [isOwner, cloudWorkspace, handleSelectPreset, showToast]);

  // Collaborator safe initial board: load shared team lesson or blank storyboard (never Owner private built-ins)
  useEffect(() => {
    if (!isCollaborator || !cloudReady || !user) return;
    if (collabInitializedRef.current === user.uid) return;
    collabInitializedRef.current = user.uid;
    if (cloudLessons.length > 0) {
      handleSelectPreset(cloudLessons[0]);
    } else {
      handleSelectPreset({
        id: `collab-draft-${Date.now()}`,
        title: 'Team Storyboard — Click Graphics → Open Script Studio to begin',
        fontStyle: 'kalam',
        boardTheme: 'green',
        stepFontSize: 16,
        autoHideQuestion: false,
        steps: [
          {
            id: 's1',
            holdSecs: 5,
            text: 'Write your storyboard in Graphics → Open Script Studio, then click Send to DevAMathLab.',
            narration: '',
            col: 'col1'
          }
        ],
        drawScript: ''
      });
    }
  }, [isCollaborator, cloudReady, user, cloudLessons, handleSelectPreset]);

  // Export Standalone HTML (Owner only)
  const handleExportHtml = useCallback(() => {
    if (isCollaborator) {
      showToast('Downloads are restricted to the Workspace Owner.');
      return;
    }
    const html = generateStandaloneHtml(title, steps, drawScript, {
      boardTheme,
      fontStyle: presetFontStyle === 'kalam' ? 'handwritten' : 'standard',
      laserColor,
      allPresets: BUILT_IN_PRESETS
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = title.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 42) || 'Math_Visualizer';
    a.download = `${safeName}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Standalone HTML exported');
  }, [isCollaborator, title, steps, drawScript, boardTheme, presetFontStyle, laserColor, showToast]);

  // Quick-insert Math Symbol
  const handleQuickInsertSymbol = useCallback(
    (sym: string) => {
      if (isLocked) {
        showToast('Unlock UI (L) to edit text');
        return;
      }
      const el = lastFocusedInputRef.current;
      if (el && document.contains(el)) {
        const start = el.selectionStart ?? el.value.length;
        const end = el.selectionEnd ?? start;
        const nextVal = el.value.slice(0, start) + sym + el.value.slice(end);
        if (el.dataset.role === 'title') {
          setTitle(nextVal);
        } else if (el.dataset.stepIdx) {
          const idx = Number(el.dataset.stepIdx);
          setSteps(prev => prev.map((s, i) => (i === idx ? { ...s, text: nextVal } : s)));
        }
        requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(start + sym.length, start + sym.length);
        });
        return;
      }
      setSteps(prev =>
        prev.map((s, i) => (i === activeStepIdx ? { ...s, text: s.text + sym } : s))
      );
      showToast(`Inserted ${sym} into Step ${activeStepIdx + 1}`);
    },
    [isLocked, activeStepIdx, showToast]
  );

  // Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (studioMode === 'assessment') return;
      const target = e.target as HTMLElement | null;
      const isEditingField =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (e.key === 'Escape') {
        if (isLockModalOpen || isGraphicsModalOpen || isStepsModalOpen || isGuideModalOpen) {
          setIsLockModalOpen(false);
          setIsGraphicsModalOpen(false);
          setIsStepsModalOpen(false);
          setIsGuideModalOpen(false);
          return;
        }
        if (pendingLabelCoord) {
          setPendingLabelCoord(null);
          return;
        }
        if (activeChainOrigin) {
          finalizeActiveSession(activeTool);
          return;
        }
        if (selectedRayGroupId) {
          setSelectedRayGroupId(null);
          return;
        }
        if (isPresenting) {
          setIsPresenting(false);
          return;
        }
        if (activeTool !== 'none') {
          setActiveTool('none');
          setHoveredRayHandle(null);
          setSnapTarget(null);
          return;
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isEditingField) {
        e.preventDefault();
        if (isLocked) {
          showToast('Locked — enter password to unlock modifications');
          return;
        }
        handleUndo();
        return;
      }

      if (isEditingField) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        jumpToStep(activeStepIdx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        jumpToStep(activeStepIdx - 1);
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (isOwner) setIsPresenting(p => !p);
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        if (isLocked) {
          setLockInputPass('');
          setLockModalError(null);
          setIsLockModalOpen(true);
        } else {
          finalizeActiveSession(activeTool);
          setActiveTool('none');
          setSelectedRayGroupId(null);
          setHoveredRayHandle(null);
          setSnapTarget(null);
          setIsLocked(true);
          showToast('All controls & designs locked (Password required to modify)');
        }
      } else if (e.key.toLowerCase() === 'r' && activeTool.startsWith('shape_') && !isLocked) {
        e.preventDefault();
        setShapeConfig(c => ({ ...c, rotation: (c.rotation + 15) % 360 }));
      } else if (e.key.toLowerCase() === 'f' && activeTool.startsWith('shape_') && !isLocked) {
        e.preventDefault();
        setShapeConfig(c => ({ ...c, flipH: !c.flipH }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeChainOrigin,
    activeStepIdx,
    activeTool,
    finalizeActiveSession,
    handleTogglePlay,
    handleUndo,
    isGraphicsModalOpen,
    isGuideModalOpen,
    isLockModalOpen,
    isLocked,
    isPresenting,
    isStepsModalOpen,
    jumpToStep,
    pendingLabelCoord,
    selectedRayGroupId,
    showToast,
    studioMode
  ]);

  // Column Divider Resizer (Col 1 <-> Col 2)
  const startColResize = useCallback(
    (e: React.MouseEvent) => {
      if (isLocked) return;
      e.preventDefault();
      const startX = e.clientX;
      const startC1 = col1Width;
      const startC2 = col2Width;
      const total = startC1 + startC2;
      const DIVIDERS_RESERVE = 22;

      hasManualColWidthsRef.current = true;
      setIsResizingCols(true);
      const onMove = (mv: MouseEvent) => {
        const wsW = workspaceRef.current?.clientWidth || 1000;
        const maxAllowed = Math.max(120, Math.min(total, wsW - DIVIDERS_RESERVE));
        const dx = mv.clientX - startX;
        const nextC1 = Math.max(80, Math.min(maxAllowed - 80, startC1 + dx));
        setCol1Width(nextC1);
        setCol2Width(Math.max(80, total - nextC1));
      };
      const onUp = () => {
        setIsResizingCols(false);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [col1Width, col2Width, isLocked]
  );

  // Column Divider Resizer (Col 2 <-> Col 3)
  const startCol23Resize = useCallback(
    (e: React.MouseEvent) => {
      if (isLocked) return;
      e.preventDefault();
      hasManualColWidthsRef.current = true;
      setIsResizingCols(true);
      const startX = e.clientX;
      const startC2 = col2Width;
      const startC3 = effectiveCol3Width > 0 ? effectiveCol3Width : col3Width;
      const total = startC2 + startC3;
      const DIVIDERS_RESERVE = 28;

      const onMove = (mv: MouseEvent) => {
        const wsW = workspaceRef.current?.clientWidth || 1000;
        const maxAllowed = Math.max(140, Math.min(total, wsW - col1Width - DIVIDERS_RESERVE));
        const dx = mv.clientX - startX;
        const nextC2 = Math.max(80, Math.min(maxAllowed - 80, startC2 + dx));
        setCol2Width(nextC2);
        setCol3Width(Math.max(80, total - nextC2));
      };
      const onUp = () => {
        setIsResizingCols(false);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [col1Width, col2Width, col3Width, effectiveCol3Width, isLocked]
  );

  // Multi-Stage Left Animation Divider Drag (Shrinks Col 3 -> Col 2 -> Col 1; Expands cleanly back to 40%/40%/20%)
  const startCornerResize = useCallback(
    (e: React.MouseEvent) => {
      if (isLocked) return;
      e.preventDefault();
      hasManualColWidthsRef.current = true;
      setIsResizingCols(true);
      const startX = e.clientX;
      const startC1 = col1Width;
      const startC2 = col2Width;
      const startC3 = effectiveCol3Width;
      const hasCol3 = startC3 > 0;
      const startTotal = startC1 + startC2 + startC3;
      const DIVIDERS_RESERVE = hasCol3 ? 28 : 22;

      const onMove = (mv: MouseEvent) => {
        const wsW = workspaceRef.current?.clientWidth || 1000;
        const maxTotal = Math.max(0, wsW - DIVIDERS_RESERVE);
        const dx = mv.clientX - startX;
        const targetTotal = Math.max(0, Math.min(maxTotal, startTotal + dx));

        if (hasCol3) {
          if (targetTotal >= startC1 + startC2) {
            setCol1Width(startC1);
            setCol2Width(startC2);
            setCol3Width(Math.max(80, targetTotal - startC1 - startC2));
          } else if (targetTotal >= startC1) {
            setCol1Width(startC1);
            setCol2Width(targetTotal - startC1);
          } else {
            setCol1Width(targetTotal);
            setCol2Width(0);
          }
        } else if (dx < 0) {
          if (targetTotal >= startC1) {
            setCol1Width(startC1);
            setCol2Width(targetTotal - startC1);
          } else {
            setCol1Width(targetTotal);
            setCol2Width(0);
          }
        } else {
          const minC1Anchor = startC1 >= 140 ? startC1 : Math.min(Math.floor(wsW * 0.4), targetTotal);
          const nextC1 = Math.min(minC1Anchor, targetTotal);
          setCol1Width(nextC1);
          setCol2Width(Math.max(0, targetTotal - nextC1));
        }
        setIsDiagramFull(targetTotal <= 8);
      };
      const onUp = () => {
        setIsResizingCols(false);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [col1Width, col2Width, effectiveCol3Width, isLocked]
  );

  const resetColumnWidths = useCallback(() => {
    hasManualColWidthsRef.current = false;
    const wsW = workspaceRef.current?.clientWidth || 1000;
    const avail = Math.max(240, wsW - 22);
    const w = Math.floor(avail * getRatioFraction(colRatioPreset));
    setCol1Width(w);
    setCol2Width(w);
    setCol3Width(Math.max(130, Math.floor(avail * 0.17)));
    setIsDiagramFull(false);
  }, [colRatioPreset, getRatioFraction]);

  // Workspace Coordinate Helper (Strictly Clamped Inside the 4 Borders)
  const getWorkspacePoint = useCallback((clientX: number, clientY: number) => {
    const ws = workspaceRef.current;
    if (!ws) return { x: 0, y: 0 };
    const rect = ws.getBoundingClientRect();
    return {
      x: Math.max(2, Math.min(rect.width - 2, clientX - rect.left)),
      y: Math.max(2, Math.min(rect.height - 2, clientY - rect.top))
    };
  }, []);

  // Interaction State Refs
  const interactionRef = useRef<{
    mode: 'none' | 'pan' | 'stroke' | 'arrow' | 'ruler' | 'ray_handle';
    startPanClient?: { x: number; y: number };
    origPan?: { x: number; y: number };
    rayHandle?: RayHandleHighlight;
  }>({ mode: 'none' });

  const handleWorkspaceMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement;
      if (
        target.closest('.no-canvas-capture') ||
        target.closest('input') ||
        target.closest('button') ||
        target.closest('.screen-label') ||
        target.closest('.floating-video') ||
        target.closest('.col-resizer') ||
        target.closest('.corner-drag-handle')
      ) {
        return;
      }

      didPanRef.current = false;
      const rawPt = getWorkspacePoint(e.clientX, e.clientY);

      const isOverFloatingDiagram = (() => {
        const ws = workspaceRef.current;
        const cBox = canvasBoxRef.current;
        if (!ws || !cBox) return false;
        if (cBox.contains(target)) return true;
        const wsR = ws.getBoundingClientRect();
        const cR = cBox.getBoundingClientRect();
        const drawW = cBox.clientWidth < ws.clientWidth * 0.18 ? Math.round(ws.clientWidth * 0.2) : cBox.clientWidth;
        const centerX = (cR.left - wsR.left) + cBox.clientWidth / 2 + figPan.x;
        const centerY = (cR.top - wsR.top) + cBox.clientHeight / 2 + figPan.y;
        const hitR = Math.max(85, Math.min(drawW, cBox.clientHeight) * 0.44 * figZoom);
        return Math.hypot(rawPt.x - centerX, rawPt.y - centerY) <= hitR;
      })();

      // Handleless animation dragging works anywhere on the top layer even when locked
      if ((isLocked || activeTool === 'none') && e.button === 0 && isOverFloatingDiagram) {
        interactionRef.current = {
          mode: 'pan',
          startPanClient: { x: e.clientX, y: e.clientY },
          origPan: { ...figPan }
        };
        return;
      }

      if (isLocked) return;

      setMousePos(rawPt);

      if (e.button === 2) {
        if (activeChainOrigin) {
          finalizeActiveSession(activeTool);
        }
        return;
      }

      if (activeTool === 'none') {
        setSelectedRayGroupId(null);
        return;
      }

      // Pointer tool: check Smart Ray Group handles first, else pan diagram anywhere on top layer
      if (activeTool === 'pointer') {
        const hit = hitTestRayHandle(rawPt);
        if (hit) {
          setSelectedRayGroupId(hit.groupId);
          setHoveredRayHandle(hit);
          interactionRef.current = { mode: 'ray_handle', rayHandle: hit };
          return;
        }
        setSelectedRayGroupId(null);
        if (isOverFloatingDiagram) {
          interactionRef.current = {
            mode: 'pan',
            startPanClient: { x: e.clientX, y: e.clientY },
            origPan: { ...figPan }
          };
        }
        return;
      }

      const snapped = findSnapTarget(rawPt);
      const pt = snapped || rawPt;

      // Point Marker (O, A, B, C...)
      if (activeTool === 'point') {
        const lbl = POINT_SEQ[pointSeqIdx % POINT_SEQ.length];
        const id = `pt-${Date.now()}`;
        setPlacedPoints(prev => [...prev, { id, x: pt.x, y: pt.y, label: lbl, color: laserColor }]);
        setPointSeqIdx(n => n + 1);
        setUndoStack(u => [...u, { type: 'point', id }]);
        return;
      }

      // Draggable Text Label
      if (activeTool === 'labelText') {
        setPendingLabelCoord(pt);
        setPendingLabelText(POINT_SEQ[pointSeqIdx % POINT_SEQ.length]);
        return;
      }

      // Sonar Ping
      if (activeTool === 'sonar') {
        const id = `sonar-${Date.now()}`;
        setSonarPings(prev => [...prev, { id, x: pt.x, y: pt.y, startTime: performance.now(), color: laserColor }]);
        setUndoStack(u => [...u, { type: 'sonar', id }]);
        return;
      }

      // Geometric Shape Highlighter
      if (activeTool.startsWith('shape_')) {
        const shapeType = activeTool.replace('shape_', '') as PlacedShape['type'];
        const id = `shape-${Date.now()}`;
        const shape: PlacedShape = {
          id,
          type: shapeType,
          x: pt.x,
          y: pt.y,
          radius: shapeConfig.radius,
          width: shapeConfig.width,
          height: shapeConfig.height,
          angle: shapeConfig.angle,
          rotation: shapeConfig.rotation,
          flipH: shapeConfig.flipH,
          isSolid: shapeConfig.isSolid,
          color: laserColor,
          fillOpacity: shapeConfig.isSolid ? 0.25 : 0
        };
        setPlacedShapes(prev => [...prev, shape]);
        setUndoStack(u => [...u, { type: 'shape', id }]);
        return;
      }

      // Multi-Point / Smart Ray Tools (Magnetic Snap enabled!)
      if (['laserBeam', 'laserDotted', 'laserChain', 'converge', 'diverge'].includes(activeTool)) {
        if (!activeChainOrigin) {
          setActiveChainOrigin(pt);
          setActiveChainPoints([]);
        } else {
          setActiveChainPoints(prev => [...prev, pt]);
        }
        return;
      }

      // Arrows
      if (activeTool === 'arrow1' || activeTool === 'arrow2') {
        if (activeTool === 'arrow1' && arrowMode === 'single_short') {
          const id = `arr-${Date.now()}`;
          const arr: LaserArrow = {
            id,
            type: 'single_short',
            x1: pt.x - 42,
            y1: pt.y,
            x2: pt.x + 28,
            y2: pt.y,
            color: laserColor
          };
          setArrows(prev => [...prev, arr]);
          setUndoStack(u => [...u, { type: 'arrow', id }]);
        } else {
          interactionRef.current = { mode: 'arrow' };
          setDraftArrow({
            id: `arr-${Date.now()}`,
            type: activeTool === 'arrow2' ? 'double' : 'single_long',
            x1: pt.x,
            y1: pt.y,
            x2: pt.x,
            y2: pt.y,
            color: laserColor
          });
        }
        return;
      }

      // Ruler
      if (activeTool === 'ruler') {
        interactionRef.current = { mode: 'ruler' };
        setDraftRuler({
          id: `rul-${Date.now()}`,
          x1: pt.x,
          y1: pt.y,
          x2: pt.x,
          y2: pt.y,
          color: laserColor
        });
        return;
      }

      // Pen & Disappearing Ink
      if (activeTool === 'pen' || activeTool === 'disappearing') {
        interactionRef.current = { mode: 'stroke' };
        setActiveStroke({
          id: `st-${Date.now()}-${Math.random()}`,
          points: [{ x: rawPt.x, y: rawPt.y, time: performance.now() }],
          color: laserColor,
          isFade: activeTool === 'disappearing'
        });
      }
    },
    [
      activeChainOrigin,
      activeTool,
      arrowMode,
      figPan,
      figZoom,
      finalizeActiveSession,
      findSnapTarget,
      getWorkspacePoint,
      hitTestRayHandle,
      isLocked,
      laserColor,
      pointSeqIdx,
      shapeConfig
    ]
  );

  const handleWorkspaceMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rawPt = getWorkspacePoint(e.clientX, e.clientY);
      setMousePos(rawPt);

      const mode = interactionRef.current.mode;
      if (mode === 'ray_handle' && interactionRef.current.rayHandle) {
        const handle = interactionRef.current.rayHandle;
        const snapped = findSnapTarget(rawPt, handle.groupId);
        setSnapTarget(snapped);
        const dest = snapped || rawPt;
        setLaserRays(prev =>
          prev.map(g => {
            if (g.id !== handle.groupId) return g;
            if (handle.target === 'origin') {
              return { ...g, origin: dest };
            }
            const nextPts = g.points.map((gp, idx) => (idx === handle.target ? dest : gp));
            return { ...g, points: nextPts };
          })
        );
        return;
      }

      if (mode === 'pan' && interactionRef.current.startPanClient && interactionRef.current.origPan) {
        const dx = e.clientX - interactionRef.current.startPanClient.x;
        const dy = e.clientY - interactionRef.current.startPanClient.y;
        if (Math.hypot(dx, dy) > 4) {
          didPanRef.current = true;
        }
        const ws = workspaceRef.current;
        const cBox = canvasBoxRef.current;
        if (ws && cBox) {
          const wsR = ws.getBoundingClientRect();
          const cR = cBox.getBoundingClientRect();
          const baseCenterX = (cR.left - wsR.left) + cBox.clientWidth / 2;
          const baseCenterY = (cR.top - wsR.top) + cBox.clientHeight / 2;
          const minX = 32 - baseCenterX;
          const maxX = Math.max(minX, ws.clientWidth - 32 - baseCenterX);
          const minY = 32 - baseCenterY;
          const maxY = Math.max(minY, ws.clientHeight - 32 - baseCenterY);
          setFigPan({
            x: Math.max(minX, Math.min(maxX, interactionRef.current.origPan.x + dx)),
            y: Math.max(minY, Math.min(maxY, interactionRef.current.origPan.y + dy))
          });
        } else {
          setFigPan({
            x: Math.max(-700, Math.min(700, interactionRef.current.origPan.x + dx)),
            y: Math.max(-420, Math.min(420, interactionRef.current.origPan.y + dy))
          });
        }
      } else if (mode === 'stroke') {
        setActiveStroke(prev =>
          prev ? { ...prev, points: [...prev.points, { x: rawPt.x, y: rawPt.y, time: performance.now() }] } : null
        );
      } else if (mode === 'arrow') {
        const snapped = findSnapTarget(rawPt);
        setSnapTarget(snapped);
        const dest = snapped || rawPt;
        setDraftArrow(prev => (prev ? { ...prev, x2: dest.x, y2: dest.y } : null));
      } else if (mode === 'ruler') {
        const snapped = findSnapTarget(rawPt);
        setSnapTarget(snapped);
        const dest = snapped || rawPt;
        setDraftRuler(prev => (prev ? { ...prev, x2: dest.x, y2: dest.y } : null));
      } else if (activeTool === 'pointer' && !isLocked) {
        setHoveredRayHandle(hitTestRayHandle(rawPt));
        setSnapTarget(null);
      } else if (
        ['laserBeam', 'laserDotted', 'laserChain', 'converge', 'diverge', 'arrow1', 'arrow2', 'ruler'].includes(activeTool)
      ) {
        setSnapTarget(findSnapTarget(rawPt));
      } else {
        setSnapTarget(null);
      }
    },
    [activeTool, findSnapTarget, getWorkspacePoint, hitTestRayHandle, isLocked]
  );

  const handleWorkspaceMouseUp = useCallback(() => {
    const mode = interactionRef.current.mode;
    interactionRef.current.mode = 'none';
    interactionRef.current.rayHandle = undefined;

    if (mode === 'stroke') {
      setActiveStroke(prev => {
        if (prev && prev.points.length >= 2) {
          const id = prev.id || `st-${Date.now()}`;
          const committed: DisappearingStroke = { ...prev, id };
          if (prev.isFade) {
            setDisappearingStrokes(ds => [...ds, committed]);
          } else {
            setPermanentStrokes(ps => [...ps, committed]);
          }
          setUndoStack(u => [...u, { type: 'stroke', id }]);
        }
        return null;
      });
    } else if (mode === 'arrow') {
      setDraftArrow(prev => {
        if (prev && Math.hypot(prev.x2 - prev.x1, prev.y2 - prev.y1) > 8) {
          setArrows(arrs => [...arrs, prev]);
          setUndoStack(u => [...u, { type: 'arrow', id: prev.id }]);
        }
        return null;
      });
    } else if (mode === 'ruler') {
      setDraftRuler(prev => {
        if (prev && Math.hypot(prev.x2 - prev.x1, prev.y2 - prev.y1) > 10) {
          setRulers(rs => [...rs, prev]);
          setUndoStack(u => [...u, { type: 'ruler', id: prev.id }]);
        }
        return null;
      });
    }
  }, []);

  useEffect(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const onNativeWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 1 : -1;
      setFigZoom(z => Math.max(0.45, Math.min(3.5, Number((z + delta * 0.08).toFixed(2)))));
    };
    ws.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => ws.removeEventListener('wheel', onNativeWheel);
  }, [authLoading, roleLoading, userRole]);

  const handleWorkspaceWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (e.ctrlKey) return;
      const delta = e.deltaY < 0 ? 1 : -1;

      const overDiagram = (() => {
        const ws = workspaceRef.current;
        const cBox = canvasBoxRef.current;
        if (!ws || !cBox) return false;
        if (cBox.contains(e.target as Node)) return true;
        const rawPt = getWorkspacePoint(e.clientX, e.clientY);
        const wsR = ws.getBoundingClientRect();
        const cR = cBox.getBoundingClientRect();
        const drawW = cBox.clientWidth < ws.clientWidth * 0.18 ? Math.round(ws.clientWidth * 0.2) : cBox.clientWidth;
        const centerX = (cR.left - wsR.left) + cBox.clientWidth / 2 + figPan.x;
        const centerY = (cR.top - wsR.top) + cBox.clientHeight / 2 + figPan.y;
        const hitR = Math.max(85, Math.min(drawW, cBox.clientHeight) * 0.44 * figZoom);
        return Math.hypot(rawPt.x - centerX, rawPt.y - centerY) <= hitR;
      })();

      // Allow resizing the animation anywhere on the top layer even when locked
      if ((isLocked || activeTool === 'none' || activeTool === 'pointer') && overDiagram) {
        setFigZoom(z => Math.max(0.45, Math.min(3.5, Number((z + delta * 0.1).toFixed(2)))));
        return;
      }

      if (isLocked) return;

      if (activeTool === 'spotlight') {
        setSpotlightRadius(r => Math.max(40, Math.min(260, r + delta * 12)));
        return;
      }

      if (activeTool.startsWith('shape_')) {
        setShapeConfig(c => ({
          ...c,
          radius: Math.max(16, Math.min(220, c.radius + delta * 6)),
          width: Math.max(24, Math.min(360, c.width + delta * 10)),
          height: Math.max(20, Math.min(280, c.height + delta * 7)),
          angle: Math.max(15, Math.min(340, c.angle + delta * 5))
        }));
      }
    },
    [activeTool, figPan, figZoom, getWorkspacePoint, isLocked]
  );

  // Dragging Placed Point Label (strictly clamped inside 4 borders)
  const startDragTextLabel = useCallback(
    (id: string, e: React.MouseEvent) => {
      if (isLocked) return;
      e.stopPropagation();
      e.preventDefault();
      const onMove = (mv: MouseEvent) => {
        const ws = workspaceRef.current;
        if (!ws) return;
        const rect = ws.getBoundingClientRect();
        const x = Math.max(18, Math.min(rect.width - 18, mv.clientX - rect.left));
        const y = Math.max(18, Math.min(rect.height - 18, mv.clientY - rect.top));
        setTextLabels(prev => prev.map(l => (l.id === id ? { ...l, x, y } : l)));
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [isLocked]
  );

  // Built-in Clean Stage / Window Video Recorder (Records picked Stage tab/window to .webm)
  useEffect(() => {
    if (!isRecording || isRecordingPaused) return;
    const t = window.setInterval(() => setRecordSecs(s => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [isRecording, isRecordingPaused]);

  const stopStageRecording = useCallback(() => {
    if (recordRafRef.current) {
      cancelAnimationFrame(recordRafRef.current);
      recordRafRef.current = 0;
    }
    if (recordIntervalRef.current) {
      window.clearInterval(recordIntervalRef.current);
      recordIntervalRef.current = 0;
    }
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      try {
        if (mr.state === 'paused') mr.resume();
      } catch {
        // ignore resume error before stop
      }
      // Safety fallback in case a browser encoder stalls on mr.stop()
      if (recordStopTimeoutRef.current) {
        window.clearTimeout(recordStopTimeoutRef.current);
      }
      recordStopTimeoutRef.current = window.setTimeout(() => {
        if (mediaRecorderRef.current === mr) {
          const chunks = recordChunksRef.current;
          const outMime = mr.mimeType || 'video/webm';
          const blob = new Blob(chunks, { type: outMime });
          if (chunks.length > 0 && blob.size > 0) {
            const url = URL.createObjectURL(blob);
            const filename = `Schola_Lojes_${recordQualityMode.toUpperCase()}_Clean_${new Date()
              .toISOString()
              .slice(0, 19)
              .replace(/[:T]/g, '-')}.webm`;
            const sizeText = `${(blob.size / (1024 * 1024)).toFixed(2)} MB`;
            updateLastRecordedVideo({
              url,
              blob,
              filename,
              sizeText,
              modeLabel: `${recordQualityMode.toUpperCase()} Clean`
            });
          } else {
            setRecordError(
              'Video finalization timed out with 0 bytes. Switch quality to 1080p Clean or open the studio in a standalone browser tab.'
            );
          }
          recordChunksRef.current = [];
          recordStreamRef.current?.getTracks().forEach(t => t.stop());
          recordStreamRef.current = null;
          mediaRecorderRef.current = null;
          if (recordCanvasRef.current) {
            recordCanvasRef.current.remove();
            recordCanvasRef.current = null;
          }
          setIsRecording(false);
          setIsRecordingPaused(false);
          setRecordSecs(0);
          setRecordBytes(0);
        }
      }, 2500);

      try {
        if (mr.state === 'recording' && typeof mr.requestData === 'function') {
          mr.requestData();
        }
      } catch {
        // ignore requestData unsupported error
      }
      try {
        mr.stop();
      } catch (err) {
        if (recordStopTimeoutRef.current) {
          window.clearTimeout(recordStopTimeoutRef.current);
          recordStopTimeoutRef.current = 0;
        }
        recordStreamRef.current?.getTracks().forEach(track => track.stop());
        recordStreamRef.current = null;
        if (recordCanvasRef.current) {
          recordCanvasRef.current.remove();
          recordCanvasRef.current = null;
        }
        setIsRecording(false);
        setIsRecordingPaused(false);
        setRecordError(
          `Could not finalize recording (${err instanceof Error ? err.message : 'encoder error'}). Try 1080p Clean or Tab/Stage.`
        );
      }
    } else {
      recordStreamRef.current?.getTracks().forEach(track => track.stop());
      recordStreamRef.current = null;
      if (recordCanvasRef.current) {
        recordCanvasRef.current.remove();
        recordCanvasRef.current = null;
      }
      setIsRecording(false);
      setIsRecordingPaused(false);
    }
  }, [recordQualityMode, updateLastRecordedVideo]);

  const handleTogglePauseRecording = useCallback(() => {
    const mr = mediaRecorderRef.current;
    if (!isRecording || !mr) return;
    if (mr.state === 'recording') {
      mr.pause();
      setIsRecordingPaused(true);
      showToast('Recording paused');
    } else if (mr.state === 'paused') {
      mr.resume();
      setIsRecordingPaused(false);
      showToast('Recording resumed');
    }
  }, [isRecording, showToast]);

  const handleToggleRecord = useCallback(async () => {
    if (isCollaborator) {
      showToast('Video recording is restricted to the Workspace Owner.');
      return;
    }
    if (isRecording) {
      stopStageRecording();
      return;
    }

    setRecordError(null);

    if (typeof MediaRecorder === 'undefined') {
      setRecordError(
        'Your browser does not support built-in MediaRecorder. Open this studio in Google Chrome or Microsoft Edge.'
      );
      return;
    }

    // Mode A: High-Res Vector-Sharp Clean Single-Screen Recording (4K / 2K / 1080p)
    // Records ONLY Question Card + Text Columns + Animation Column + Optics (zero UI chrome, zero tab picker)
    if (recordQualityMode !== 'tab') {
      try {
        const preset = RECORD_QUALITY_PRESETS[recordQualityMode];
        if (recordCanvasRef.current) {
          recordCanvasRef.current.remove();
          recordCanvasRef.current = null;
        }
        const offscreen = document.createElement('canvas');
        offscreen.width = preset.width;
        offscreen.height = preset.height;
        offscreen.getContext('2d', { alpha: false });
        // Mount inside a visible 100%-opacity live REC mini-monitor container so GPU Chrome never culls frames
        const host = recordPreviewHostRef.current;
        if (host) {
          offscreen.style.width = '100%';
          offscreen.style.height = '100%';
          offscreen.style.display = 'block';
          host.innerHTML = '';
          host.appendChild(offscreen);
        } else {
          offscreen.style.position = 'fixed';
          offscreen.style.right = '8px';
          offscreen.style.bottom = '8px';
          offscreen.style.width = '96px';
          offscreen.style.height = '54px';
          offscreen.style.opacity = '1';
          offscreen.style.zIndex = '9999';
          offscreen.style.pointerEvents = 'none';
          document.body.appendChild(offscreen);
        }
        recordCanvasRef.current = offscreen;

        if (typeof offscreen.captureStream !== 'function') {
          offscreen.remove();
          recordCanvasRef.current = null;
          setRecordError('Canvas captureStream is unavailable in this browser — switch selector to Tab/Stage.');
          return;
        }

        let videoTrack: (MediaStreamTrack & { requestFrame?: () => void }) | undefined;
        const drawFrame = () => {
          try {
            renderCleanCompositeFrame(offscreen, preset.width, preset.height, {
              snapshot: latestBuildSnapshotRef.current(),
              compiledDrawFn: latestCompiledDrawFnRef.current,
              now: performance.now(),
              logoImage: logoImageRef.current
            });
            videoTrack?.requestFrame?.();
          } catch {
            // keep stream alive if a single frame has transient script error
          }
        };

        drawFrame();
        const targetFps = recordQualityMode === '4k' ? 15 : 20;
        const frameIntervalMs = recordQualityMode === '4k' ? 66 : 48;
        const stream = offscreen.captureStream(targetFps);
        videoTrack = stream.getVideoTracks()[0] as (MediaStreamTrack & { requestFrame?: () => void }) | undefined;
        recordStreamRef.current = stream;
        recordChunksRef.current = [];

        const mimeTypes = [
          'video/webm;codecs=vp8',
          'video/webm',
          'video/webm;codecs=vp9',
          'video/mp4'
        ];
        const chosenMime = mimeTypes.find(m => {
          try {
            return MediaRecorder.isTypeSupported(m);
          } catch {
            return false;
          }
        }) || '';

        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(stream, {
            ...(chosenMime ? { mimeType: chosenMime } : {}),
            videoBitsPerSecond: preset.bitrate
          });
        } catch {
          try {
            recorder = chosenMime
              ? new MediaRecorder(stream, { mimeType: chosenMime })
              : new MediaRecorder(stream);
          } catch {
            recorder = new MediaRecorder(stream);
          }
        }
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = ev => {
          if (ev.data && ev.data.size > 0) {
            recordChunksRef.current.push(ev.data);
            setRecordBytes(b => b + ev.data.size);
          }
        };

        recorder.onerror = () => {
          setRecordError(
            `Video encoder error in ${recordQualityMode.toUpperCase()} Clean mode. Try switching selector to 1080p Clean or Tab/Stage.`
          );
        };

        recorder.onstop = () => {
          if (recordStopTimeoutRef.current) {
            window.clearTimeout(recordStopTimeoutRef.current);
            recordStopTimeoutRef.current = 0;
          }
          if (recordRafRef.current) {
            cancelAnimationFrame(recordRafRef.current);
            recordRafRef.current = 0;
          }
          if (recordIntervalRef.current) {
            window.clearInterval(recordIntervalRef.current);
            recordIntervalRef.current = 0;
          }
          const chunks = recordChunksRef.current;
          const outMime = recorder.mimeType || chosenMime || 'video/webm';
          const ext = outMime.includes('mp4') ? 'mp4' : 'webm';
          const blob = new Blob(chunks, { type: outMime });
          if (chunks.length > 0 && blob.size > 0) {
            const url = URL.createObjectURL(blob);
            const filename = `Schola_Lojes_${recordQualityMode.toUpperCase()}_Clean_${new Date()
              .toISOString()
              .slice(0, 19)
              .replace(/[:T]/g, '-')}.${ext}`;
            const sizeText = `${(blob.size / (1024 * 1024)).toFixed(2)} MB`;
            updateLastRecordedVideo({ url, blob, filename, sizeText, modeLabel: preset.label });
            try {
              const a = document.createElement('a');
              a.href = url;
              a.download = filename;
              a.style.display = 'none';
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
            } catch {
              // preview & download card remains visible inside workspace
            }
            showToast(`Recorded ${recordQualityMode.toUpperCase()} (${sizeText})`);
          } else {
            setRecordError(
              `No video frames were captured in ${recordQualityMode.toUpperCase()} Clean mode (0 bytes). Try 1080p Clean or open in a full browser tab.`
            );
          }
          recordChunksRef.current = [];
          recordStreamRef.current?.getTracks().forEach(t => t.stop());
          recordStreamRef.current = null;
          mediaRecorderRef.current = null;
          if (recordCanvasRef.current) {
            recordCanvasRef.current.remove();
            recordCanvasRef.current = null;
          }
          setIsRecording(false);
          setIsRecordingPaused(false);
          setRecordSecs(0);
          setRecordBytes(0);
        };

        let lastDrawEnd = performance.now() + 80;
        const pump = () => {
          recordRafRef.current = requestAnimationFrame(pump);
          const nowTs = performance.now();
          if (!isRecordingPausedRef.current && nowTs - lastDrawEnd >= frameIntervalMs) {
            drawFrame();
            lastDrawEnd = performance.now();
          }
        };
        recordRafRef.current = requestAnimationFrame(pump);

        // Heartbeat fallback so captureStream still receives periodic updates if rAF throttles
        recordIntervalRef.current = window.setInterval(() => {
          const nowTs = performance.now();
          if (!isRecordingPausedRef.current && nowTs - lastDrawEnd >= frameIntervalMs + 50) {
            drawFrame();
            lastDrawEnd = performance.now();
          }
        }, 110);

        if (startBreakSecs > 0) {
          setStartBreakSecs(0);
        }

        updateLastRecordedVideo(null);
        setRecordSecs(0);
        setRecordBytes(0);
        setIsRecordingPaused(false);
        recorder.start(250);
        drawFrame();
        setIsRecording(true);
        showToast(
          `Recording ${recordQualityMode.toUpperCase()} Clean (${preset.width}×${preset.height}) — controls excluded automatically`
        );
      } catch (err) {
        if (recordRafRef.current) {
          cancelAnimationFrame(recordRafRef.current);
          recordRafRef.current = 0;
        }
        if (recordIntervalRef.current) {
          window.clearInterval(recordIntervalRef.current);
          recordIntervalRef.current = 0;
        }
        if (recordCanvasRef.current) {
          recordCanvasRef.current.remove();
          recordCanvasRef.current = null;
        }
        setRecordError(
          `Clean recording failed to start (${err instanceof Error ? err.message : 'unknown error'}). Try 1080p Clean or Tab/Stage.`
        );
      }
      return;
    }

    // Mode B: Browser Tab / 2nd-Screen Stage Capture (with optional system/tab audio)
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setRecordError('Browser display recording is unavailable in this embedded view — open in a full browser tab or select 2K/1080p Clean.');
      return;
    }
    if (!stageConnected) {
      showToast("Tip: Click '2nd Screen Stage' first so 'CLEAN STAGE' appears in Chrome Tab picker");
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            displaySurface: 'browser',
            frameRate: 30,
            cursor: 'never'
          } as MediaTrackConstraints,
          audio: true
        });
      } catch {
        // Fallback if audio capture is declined or unsupported
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: 30 }
        });
      }

      recordStreamRef.current = stream;
      recordChunksRef.current = [];
      const mimeTypes = [
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=vp9,opus',
        'video/webm'
      ];
      const chosenMime = mimeTypes.find(m => MediaRecorder.isTypeSupported(m)) || '';
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime, videoBitsPerSecond: 14_000_000 })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = ev => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
          setRecordBytes(b => b + ev.data.size);
        }
      };

      recorder.onstop = () => {
        const chunks = recordChunksRef.current;
        const outMime = recorder.mimeType || chosenMime || 'video/webm';
        const blob = new Blob(chunks, { type: outMime });
        if (chunks.length > 0 && blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const filename = `Schola_Lojes_Stage_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.webm`;
          const sizeText = `${(blob.size / (1024 * 1024)).toFixed(2)} MB`;
          updateLastRecordedVideo({ url, blob, filename, sizeText, modeLabel: 'Tab / Stage Capture' });
          try {
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          } catch {
            // preview & download card remains visible inside workspace
          }
          showToast(`Recording ready (${sizeText})`);
        } else {
          setRecordError('No video was captured from the selected Stage tab/window.');
        }
        recordChunksRef.current = [];
        recordStreamRef.current?.getTracks().forEach(t => t.stop());
        recordStreamRef.current = null;
        mediaRecorderRef.current = null;
        setIsRecording(false);
        setIsRecordingPaused(false);
        setRecordSecs(0);
        setRecordBytes(0);
      };

      // Handle user stopping via browser's built-in "Stop sharing" bar
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopStageRecording();
      });

      if (startBreakSecs > 0) {
        setStartBreakSecs(0);
      }

      updateLastRecordedVideo(null);
      setRecordSecs(0);
      setRecordBytes(0);
      setIsRecordingPaused(false);
      recorder.start(250);
      setIsRecording(true);
      showToast('Recording started — select your Stage tab/window & click Stop when done');
    } catch {
      showToast('Recording cancelled');
    }
  }, [isCollaborator, isRecording, startBreakSecs, recordQualityMode, stageConnected, stopStageRecording, showToast, updateLastRecordedVideo]);

  // Dragging & Resizing Q-Card Strictly Inside the 4 Workspace Borders
  const startDragQCard = useCallback(
    (e: React.MouseEvent) => {
      if (isLocked || isPresenting) return;
      e.preventDefault();
      e.stopPropagation();
      const ws = workspaceRef.current;
      if (!ws) return;
      const wsW = Math.max(1, ws.clientWidth);
      const wsH = Math.max(1, ws.clientHeight);
      const startX = e.clientX;
      const startY = e.clientY;
      const orig = { ...qCardRect };

      const onMove = (mv: MouseEvent) => {
        const dx = (mv.clientX - startX) / wsW;
        const dy = (mv.clientY - startY) / wsH;
        const nx = Math.max(0.005, Math.min(0.995 - orig.w, orig.x + dx));
        const ny = Math.max(0.005, Math.min(0.995 - orig.h, orig.y + dy));
        setQCardRect({ ...orig, x: nx, y: ny });
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [isLocked, isPresenting, qCardRect]
  );

  const startResizeQCard = useCallback(
    (e: React.MouseEvent) => {
      if (isLocked || isPresenting) return;
      e.preventDefault();
      e.stopPropagation();
      const ws = workspaceRef.current;
      if (!ws) return;
      const wsW = Math.max(1, ws.clientWidth);
      const wsH = Math.max(1, ws.clientHeight);
      const startX = e.clientX;
      const startY = e.clientY;
      const orig = { ...qCardRect };

      const onMove = (mv: MouseEvent) => {
        const dw = (mv.clientX - startX) / wsW;
        const dh = (mv.clientY - startY) / wsH;
        const nw = Math.max(0.16, Math.min(0.995 - orig.x, orig.w + dw));
        const nh = Math.max(0.055, Math.min(0.995 - orig.y, orig.h + dh));
        setQCardRect({ ...orig, w: nw, h: nh });
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [isLocked, isPresenting, qCardRect]
  );

  // Handleless drag for Floating Callout Box
  const startDragCallout = useCallback(
    (e: React.MouseEvent) => {
      if (isLocked) return;
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const startY = e.clientY;
      const origX = calloutOffset.x;
      const origY = calloutOffset.y;

      const onMove = (mv: MouseEvent) => {
        setCalloutOffset({
          x: origX + (mv.clientX - startX),
          y: origY + (mv.clientY - startY)
        });
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [isLocked, calloutOffset]
  );

  // Dragging Floating Video PiP
  const startDragVideo = useCallback(
    (e: React.MouseEvent) => {
      if (isLocked) return;
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const startY = e.clientY;
      const origX = videoPos.x;
      const origY = videoPos.y;

      const onMove = (mv: MouseEvent) => {
        const ws = workspaceRef.current;
        const maxW = ws ? Math.max(20, ws.clientWidth - 264) : 600;
        const maxH = ws ? Math.max(20, ws.clientHeight - 190) : 400;
        setVideoPos({
          x: Math.max(4, Math.min(maxW, origX + (mv.clientX - startX))),
          y: Math.max(4, Math.min(maxH, origY + (mv.clientY - startY)))
        });
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    },
    [isLocked, videoPos]
  );

  // Commit Pending Point Label
  const commitPendingLabel = useCallback(() => {
    if (!pendingLabelCoord) return;
    const trimmed = pendingLabelText.trim();
    if (!trimmed) {
      setPendingLabelCoord(null);
      return;
    }
    const id = `lbl-${Date.now()}`;
    setTextLabels(prev => [
      ...prev,
      { id, x: pendingLabelCoord.x, y: pendingLabelCoord.y, text: trimmed, color: '#fde047' }
    ]);
    setPointSeqIdx(n => n + 1);
    setUndoStack(u => [...u, { type: 'label', id }]);
    setPendingLabelCoord(null);
  }, [pendingLabelCoord, pendingLabelText]);

  const formatClock = (secs: number) => {
    const s = Math.floor(Math.max(0, secs));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}s`;
  };

  const filteredVoices = useMemo(() => {
    if (voices.length === 0) return [];
    const prefix = speechLang.split('-')[0].toLowerCase();
    const matched = voices.filter(v => v.lang.toLowerCase().startsWith(prefix));
    return matched.length > 0 ? matched : voices;
  }, [voices, speechLang]);

  const pinnedSteps = useMemo(
    () =>
      stepFlowLayout.pinnedIndices
        .map(idx => ({ ...computedSteps[idx], globalIdx: idx }))
        .filter(s => Boolean(s && s.id)),
    [computedSteps, stepFlowLayout.pinnedIndices]
  );
  const col1Steps = useMemo(
    () =>
      computedSteps
        .map((s, idx) => ({ ...s, globalIdx: idx }))
        .filter(s => stepFlowLayout.assignments[s.globalIdx] === 'col1'),
    [computedSteps, stepFlowLayout.assignments]
  );
  const col2Steps = useMemo(
    () =>
      computedSteps
        .map((s, idx) => ({ ...s, globalIdx: idx }))
        .filter(s => stepFlowLayout.assignments[s.globalIdx] === 'col2'),
    [computedSteps, stepFlowLayout.assignments]
  );
  const col3Steps = useMemo(
    () =>
      computedSteps
        .map((s, idx) => ({ ...s, globalIdx: idx }))
        .filter(s => stepFlowLayout.assignments[s.globalIdx] === 'col3'),
    [computedSteps, stepFlowLayout.assignments]
  );

  const selectedRayGroup = useMemo(
    () => laserRays.find(g => g.id === selectedRayGroupId) || null,
    [laserRays, selectedRayGroupId]
  );

  const activeToolShortName = useMemo(() => {
    const map: Record<StudioToolId, string> = {
      none: 'Off',
      pointer: 'Pointer',
      point: 'Point Marker',
      laserBeam: 'Laser Beam',
      laserDotted: 'Dotted Ray',
      laserChain: 'Laser Chain',
      converge: 'Converge Rays',
      diverge: 'Diverge Rays',
      arrow1: arrowMode === 'single_short' ? 'Arrow (Short)' : 'Arrow (Drag)',
      arrow2: 'Double Arrow',
      magnifier: '2.5× Magnifier',
      ruler: 'Optical Ruler',
      sonar: 'Sonar Ping',
      spotlight: 'Spotlight',
      disappearing: 'Laser Ink (Fade)',
      pen: 'Permanent Pen',
      labelText: 'Text Label',
      shape_circle: 'Circle',
      shape_sector: 'Sector',
      shape_rectangle: 'Rectangle',
      shape_triangle: 'Triangle',
      shape_arc: 'Arc'
    };
    return map[activeTool] || activeTool;
  }, [activeTool, arrowMode]);

  const leftToolsList: Array<{
    id: StudioToolId;
    label: string;
    icon: React.ReactNode;
    groupEnd?: boolean;
  }> = [
    { id: 'pointer', label: 'Pointer / Drag Smart Ray Handles / Pan Diagram (Click again or Esc to switch off)', icon: <Crosshair className="w-4 h-4" /> },
    { id: 'point', label: 'Place Point Marker (O, A, B...)', icon: <CircleDot className="w-4 h-4" /> },
    { id: 'laserBeam', label: 'Laser Beam (Origin -> Targets, Right-Click/Esc finishes)', icon: <Zap className="w-4 h-4" /> },
    { id: 'laserDotted', label: 'Dotted Ray Line', icon: <MoreHorizontal className="w-4 h-4" /> },
    { id: 'laserChain', label: 'Sequential Laser Chain (A -> B -> C)', icon: <Link2 className="w-4 h-4" /> },
    { id: 'converge', label: 'Converging Laser Rays (to Focus)', icon: <Target className="w-4 h-4" /> },
    { id: 'diverge', label: 'Diverging Laser Rays (from Source)', icon: <GitFork className="w-4 h-4" />, groupEnd: true },
    {
      id: 'arrow1',
      label: `Single Arrow Ray (${arrowMode === 'single_short' ? 'Short Snap' : 'Drag Length'} — click again to switch)`,
      icon: <ArrowRight className="w-4 h-4" />
    },
    { id: 'arrow2', label: 'Double-Ended Arrow Ray (Drag)', icon: <ArrowLeftRight className="w-4 h-4" />, groupEnd: true },
    { id: 'magnifier', label: '2.5x Magnifier Loupe', icon: <Search className="w-4 h-4" /> },
    { id: 'ruler', label: 'Optical Ruler (cm & px, Drag)', icon: <Ruler className="w-4 h-4" /> },
    { id: 'sonar', label: 'Sonar Ripple Ping (Click)', icon: <Radio className="w-4 h-4" /> },
    { id: 'spotlight', label: 'Spotlight Focus (Wheel to resize)', icon: <Flashlight className="w-4 h-4" />, groupEnd: true },
    { id: 'disappearing', label: 'Disappearing Laser Ink (Fades 2.5s)', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'pen', label: 'Permanent Chalk/Ink Pen', icon: <Pencil className="w-4 h-4" /> },
    { id: 'labelText', label: 'Place Draggable Label', icon: <Tag className="w-4 h-4" />, groupEnd: true },
    { id: 'shape_circle', label: 'Circle Highlighter (Wheel resizes, R rotates)', icon: <Circle className="w-4 h-4" /> },
    { id: 'shape_sector', label: 'Sector Highlighter (Wheel resizes, R rotates)', icon: <PieChart className="w-4 h-4" /> },
    { id: 'shape_rectangle', label: 'Rectangle Highlighter (Wheel resizes, R rotates)', icon: <Square className="w-4 h-4" /> },
    { id: 'shape_triangle', label: 'Triangle Highlighter (Wheel resizes, R rotates)', icon: <Triangle className="w-4 h-4" /> },
    { id: 'shape_arc', label: 'Arc Highlight (Wheel resizes, R rotates)', icon: <Spline className="w-4 h-4" /> }
  ];

  const focusScale = textFocusZoom / 100;
  const isFocusMode = textFocusZoom > 102;

  const renderStepRow = (s: ComputedStep & { globalIdx: number }) => {
    const idx = s.globalIdx;
    const isCurrent = idx === activeStepIdx;
    const isRevealed = idx <= activeStepIdx && !(isCurrent && !effectiveActiveStepPhraseRevealed);
    const isEditing = editingStepIdx === idx && !isLocked;

    if (!isRevealed) return null;

    const boxKind = resolveStepNeonBox(s.text, s.boxStyle, showNeonBoxes);
    const isLight = themePalette.isLight;
    const stepBoxVis = resolveStepBoxVisuals(boxKind, isCurrent, isLight, boardAppearance);
    const textToneClass = stepBoxVis.hasBorder
      ? isLight
        ? 'text-slate-900'
        : 'text-slate-50'
      : isLight
        ? 'text-slate-900 hover:bg-slate-100/70'
        : 'text-slate-200 hover:bg-slate-800/35';

    const stepBaseFont =
      typeof s.customFontSize === 'number' && Number.isFinite(s.customFontSize) && s.customFontSize >= 10
        ? Math.min(48, Math.max(10, s.customFontSize))
        : stepFontSize;
    const cappedCurrentPx = stepFlowLayout.maxFocusFontByStep[idx] ?? stepBaseFont * focusScale;
    const activeFontPx = isCurrent ? cappedCurrentPx : stepBaseFont;

    return (
      <div
        key={`${s.id}-${idx}`}
        ref={el => {
          stepItemRefs.current[idx] = el;
        }}
        onClick={() => {
          if (didPanRef.current) return;
          if ((activeTool === 'none' || activeTool === 'pointer') && !isEditing) {
            jumpToStep(idx);
          }
        }}
        style={{
          opacity: isCurrent ? 1 : isFocusMode ? Math.max(0.38, 1 - (focusScale - 1) * 0.72) : 0.94,
          transformOrigin: 'top left',
          backgroundColor: stepBoxVis.fillCol,
          borderColor: stepBoxVis.strokeCol,
          boxShadow: stepBoxVis.boxShadow
        }}
        className={`group flex items-start gap-2 rounded-lg px-2.5 py-1.5 transition-[opacity,background-color,border-color,box-shadow] duration-300 ease-out origin-top-left cursor-pointer border ${
          isCurrent ? 'animate-step-emerge' : ''
        } ${textToneClass}`}
      >
        {showStepNumbers && (
          <span
            className={`font-mono tabular-nums text-[11px] font-bold mt-0.5 min-w-[18px] shrink-0 ${
              isLight ? 'text-sky-700' : 'text-cyan-400'
            }`}
          >
            {idx + 1}.
          </span>
        )}

        {showMarginTimers && (
          <span
            className={`font-mono tabular-nums text-[10px] border px-1 py-0.5 rounded shrink-0 mt-0.5 ${
              isLight
                ? 'text-emerald-800 bg-emerald-100/90 border-emerald-400/80'
                : 'text-emerald-300 bg-emerald-950/80 border-emerald-700/70'
            }`}
          >
            +{s.holdSecs}s
          </span>
        )}

        <div
          className="flex-1 min-w-0 leading-relaxed select-text transition-[font-size] duration-300 ease-out"
          style={{ fontSize: `${activeFontPx}px` }}
        >
          {isEditing ? (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                data-step-idx={idx}
                value={s.text}
                autoFocus
                onFocus={e => {
                  lastFocusedInputRef.current = e.currentTarget;
                }}
                onChange={e => {
                  const val = e.target.value;
                  setSteps(prev => prev.map((st, i) => (i === idx ? { ...st, text: val } : st)));
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter') setEditingStepIdx(null);
                }}
                onClick={e => e.stopPropagation()}
                className="w-full bg-slate-900 border border-sky-500 text-slate-100 text-xs px-2 py-1 rounded outline-none"
              />
              <button
                onClick={e => {
                  e.stopPropagation();
                  setEditingStepIdx(null);
                }}
                className="p-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white shrink-0"
                title="Save Step"
              >
                <Check className="w-3 h-3" />
              </button>
            </div>
          ) : (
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
          )}
        </div>

        {!isLocked && !isEditing && (
          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 shrink-0 transition">
            <button
              onClick={e => {
                e.stopPropagation();
                setSteps(prev => prev.map((st, i) => (i === idx ? { ...st, pinned: !st.pinned } : st)));
              }}
              className={`p-1 rounded hover:bg-slate-700 transition ${
                s.pinned ? 'text-amber-300' : 'text-slate-400 hover:text-amber-300'
              }`}
              title={s.pinned ? 'Unpin step' : 'Pin step at top of Column 1 till the end'}
            >
              <Pin className="w-3 h-3" />
            </button>
            <button
              onClick={e => {
                e.stopPropagation();
                setSteps(prev =>
                  prev.map((st, i) =>
                    i === idx ? { ...st, isSimplification: !st.isSimplification } : st
                  )
                );
              }}
              className={`p-1 rounded hover:bg-slate-700 transition ${
                s.isSimplification ? 'text-violet-300' : 'text-slate-400 hover:text-violet-300'
              }`}
              title={
                s.isSimplification
                  ? 'Remove Simplification Curtain'
                  : 'Place inside Simplification Curtain (lifts after final result)'
              }
            >
              <FoldVertical className="w-3 h-3" />
            </button>
            <button
              onClick={e => {
                e.stopPropagation();
                setEditingStepIdx(idx);
              }}
              className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-sky-300 transition"
              title="Edit step inline"
            >
              <Edit3 className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderColumnStepGroups = (colSteps: (ComputedStep & { globalIdx: number })[]) => {
    const nodes: React.ReactNode[] = [];
    let i = 0;
    while (i < colSteps.length) {
      const st = colSteps[i];
      if (stepFlowLayout.openSimplificationStepSet.has(st.globalIdx)) {
        const group: (ComputedStep & { globalIdx: number })[] = [];
        while (i < colSteps.length && stepFlowLayout.openSimplificationStepSet.has(colSteps[i].globalIdx)) {
          group.push(colSteps[i]);
          i++;
        }
        nodes.push(
          <div
            key={`curtain-${group[0].globalIdx}`}
            className={`rounded-lg border overflow-hidden flex flex-col gap-1 p-1.5 animate-step-emerge origin-top-left ${
              themePalette.isLight
                ? 'border-violet-400/60 bg-violet-100/70 shadow-[0_2px_10px_rgba(124,58,237,0.12)]'
                : 'border-violet-400/55 bg-violet-950/25 shadow-[0_0_14px_rgba(167,139,250,0.16)]'
            }`}
          >
            <div
              className={`flex items-center justify-between px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase border-b ${
                themePalette.isLight
                  ? 'text-violet-800 border-violet-300/80'
                  : 'text-violet-300 border-violet-400/30'
              }`}
            >
              <span className="flex items-center gap-1">
                <ChevronDown
                  className={`w-3 h-3 ${themePalette.isLight ? 'text-violet-700' : 'text-violet-300'}`}
                />
                <span>Simplification</span>
              </span>
              <span
                className={`text-[9px] font-mono ${
                  themePalette.isLight ? 'text-violet-700/80' : 'text-violet-300/75'
                }`}
              >
                curtain lifts after result
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              {group.map(renderStepRow)}
            </div>
          </div>
        );
      } else {
        nodes.push(renderStepRow(st));
        i++;
      }
    }
    return nodes;
  };

  if (studioMode === 'assessment') {
    return (
      <div className="h-screen max-h-screen w-screen max-w-full overflow-hidden flex flex-col bg-[#090d16] text-slate-200 select-none">
        <header className="w-full min-w-0 bg-[#111827] border-b border-[#1e293b] px-3 py-1.5 flex items-center justify-between gap-2 shrink-0 z-40">
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#090d16] border border-slate-700 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setStudioMode('lesson')}
                className="px-2.5 py-1 rounded-md text-[11px] font-bold text-slate-300 hover:text-white transition cursor-pointer"
              >
                Lesson Studio
              </button>
              <button
                type="button"
                onClick={() => setStudioMode('assessment')}
                className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-amber-600 text-white flex items-center gap-1 shadow cursor-pointer"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>Assessment</span>
              </button>
            </div>
            <span className="text-xs font-semibold text-slate-400 hidden sm:inline">
              Multimodal Assessment — Text, Image &amp; Live Animation (Question &amp; Options)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStudioMode('lesson')}
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            ← Back to Lesson Studio
          </button>
        </header>
        <div className="flex-1 min-h-0 overflow-hidden">
          <AssessmentStudio
            boardTheme={boardTheme}
            fontStyle={presetFontStyle}
            onChangeBoardTheme={setBoardTheme}
            onChangeFontStyle={setPresetFontStyle}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className="h-screen max-h-screen w-screen max-w-full overflow-hidden grid bg-[#090d16] text-slate-200 select-none"
      style={{
        gridTemplateRows: isPresenting ? '0px minmax(0, 1fr) auto' : 'auto minmax(0, 1fr) auto',
        gridTemplateColumns: isPresenting ? '0px minmax(0, 1fr) 0px' : '52px minmax(0, 1fr) 48px'
      }}
    >
      {/* ==========================================
          TOP BORDER BAR (Auto-wraps cleanly on laptop & desktop)
         ========================================== */}
      {!isPresenting && (
        <header className="col-span-full row-start-1 w-full min-w-0 bg-[#111827] border-b border-[#1e293b] px-2.5 py-1 min-h-[40px] flex flex-wrap items-center justify-between gap-x-2 gap-y-1 z-40">
          <div className="flex items-center bg-[#090d16] border border-slate-700 rounded-md p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setStudioMode('lesson')}
              className="px-2 py-0.5 rounded text-[10.5px] font-bold bg-sky-600 text-white cursor-pointer"
            >
              Lesson
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('assessment')}
              className="px-2 py-0.5 rounded text-[10.5px] font-bold text-amber-300 hover:text-white flex items-center gap-1 cursor-pointer"
              title="Open Multimodal Assessment Studio (Text, Image & Animation Questions/Options)"
            >
              <ClipboardCheck className="w-3 h-3" />
              <span>Assessment</span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-1 min-w-[90px]">
            <span className="text-[11px] font-bold tracking-wide text-cyan-300 shrink-0">
              Problem
            </span>
            <input
              type="text"
              data-role="title"
              value={title}
              readOnly={isLocked}
              onFocus={e => {
                if (!isLocked) lastFocusedInputRef.current = e.currentTarget;
              }}
              onChange={e => {
                if (!isLocked) setTitle(e.target.value);
              }}
              className={`flex-1 min-w-0 bg-[#0b1220] border rounded px-2.5 py-0.5 text-[13px] font-semibold text-slate-100 outline-none truncate select-text ${
                isLocked
                  ? 'border-slate-700/70 opacity-85 cursor-default'
                  : 'border-cyan-500/35 focus:border-cyan-400'
              }`}
              title={isLocked ? `${title} (Locked)` : title}
            />
          </div>

          {/* Math Quick-Insert Strip (Accessible across all screen widths) */}
          <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#0b101d] border border-[#1e293b] shrink-0">
            <span className="text-[10px] font-semibold text-slate-400 mr-0.5">Math:</span>
            {MATH_QUICK_INSERTS.map(item => (
              <button
                key={item.label}
                onClick={() => handleQuickInsertSymbol(item.value)}
                disabled={isLocked}
                className="px-1.5 py-0.5 rounded bg-[#1e293b] hover:bg-sky-600 disabled:opacity-40 border border-slate-700 text-slate-100 text-[11px] font-mono transition whitespace-nowrap shrink-0"
                title={`Insert ${item.value} into active field or step`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Primary Top Action Controls */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {isOwner && (
              <>
                <a
                  href="?view=stage"
                  target="_blank"
                  rel="opener"
                  onClick={() => {
                    showToast("Opening 'CLEAN STAGE' tab — come back here once 'Stage Synced' turns green");
                  }}
                  className={`px-2.5 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 transition whitespace-nowrap shrink-0 ${
                    stageConnected
                      ? 'bg-emerald-700/80 hover:bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-[#1e293b] hover:bg-sky-600 border-cyan-500/50 text-cyan-200 hover:text-white'
                  }`}
                  title="Open 2nd-Screen Clean Presentation Stage in a new tab/window for dual-monitor teaching & recording"
                >
                  <MonitorPlay className="w-3.5 h-3.5" />
                  <span>{stageConnected ? 'Stage Synced' : '2nd Screen Stage'}</span>
                </a>

                <div className="flex items-center rounded border border-rose-500/45 bg-[#1e293b] overflow-hidden shrink-0">
                  <select
                    value={recordQualityMode}
                    disabled={isRecording}
                    onChange={e => setRecordQualityMode(e.target.value as RecordQualityMode)}
                    className="bg-[#0f172a] text-[10px] font-semibold text-rose-200 px-1.5 py-1 border-r border-slate-700 outline-none disabled:opacity-60 cursor-pointer"
                    title="Recording Quality & Mode: 4K/2K/1080p Clean records ONLY text & animation columns directly at crisp vector resolution (no controls, no 2nd window)"
                  >
                    <option value="1080p">1080p Clean</option>
                    <option value="2k">2K Clean</option>
                    <option value="4k">4K Clean</option>
                    <option value="tab">Tab/Stage</option>
                  </select>
                  <button
                    onClick={handleToggleRecord}
                    className={`px-2 py-1 flex items-center justify-center transition-colors ${
                      isRecording
                        ? isRecordingPaused
                          ? 'bg-rose-700 hover:bg-rose-600 text-white'
                          : 'bg-rose-600 hover:bg-rose-500 text-white'
                        : 'hover:bg-rose-600 text-rose-300 hover:text-white'
                    }`}
                    title={
                      isRecording
                        ? `Stop & Save Recording (${formatClock(recordSecs).replace('s', '')})`
                        : recordQualityMode === 'tab'
                          ? 'Record 2nd-Screen Stage tab/window (.webm)'
                          : `Record ONLY Question, Text Columns & Diagram at ${recordQualityMode.toUpperCase()} (.webm)`
                    }
                  >
                    {isRecording ? (
                      <Square className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Video className="w-3.5 h-3.5 text-rose-400" />
                    )}
                  </button>
                  <button
                    onClick={handleTogglePauseRecording}
                    disabled={!isRecording}
                    className={`px-2 py-1 border-l border-slate-700 flex items-center justify-center transition-colors ${
                      !isRecording
                        ? 'text-slate-500 opacity-45 cursor-not-allowed'
                        : isRecordingPaused
                          ? 'bg-amber-600 hover:bg-amber-500 text-white'
                          : 'hover:bg-amber-600/80 text-amber-300 hover:text-white'
                    }`}
                    title={
                      !isRecording
                        ? 'Pause Recording (start recording first)'
                        : isRecordingPaused
                          ? `Resume Recording (${formatClock(recordSecs).replace('s', '')})`
                          : `Pause Recording (${formatClock(recordSecs).replace('s', '')})`
                    }
                  >
                    {isRecordingPaused ? (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Pause className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {isRecording && (
                    <span className="px-1.5 min-w-[74px] text-center text-[10px] font-mono tabular-nums text-rose-200 border-l border-slate-700 whitespace-nowrap">
                      {formatClock(recordSecs).replace('s', '')} · {Math.round(recordBytes / 1024)}KB
                    </span>
                  )}
                </div>
              </>
            )}

            <button
              onClick={() =>
                speakText(title, {
                  lang: speechLang,
                  voiceName: selectedVoiceName,
                  rate: speechRate,
                  silenceGapSec
                })
              }
              className="px-2.5 py-1 rounded bg-[#1e293b] hover:bg-sky-600 border border-slate-700 text-slate-100 text-[11px] font-semibold flex items-center gap-1 transition whitespace-nowrap shrink-0"
              title="Read Question Aloud"
            >
              <Volume2 className="w-3.5 h-3.5 text-sky-400" />
              <span>Speak</span>
            </button>

            <button
              onClick={() => {
                if (!isLocked || isCollaborator) setIsGraphicsModalOpen(true);
              }}
              disabled={isLocked && !isCollaborator}
              className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:border-slate-700 disabled:text-slate-500 disabled:opacity-55 disabled:cursor-not-allowed border border-indigo-500 text-white text-[11px] font-semibold flex items-center gap-1 transition whitespace-nowrap shrink-0"
              title={
                isLocked && !isCollaborator
                  ? 'Unlock with password to open Script Studio & Lessons'
                  : isCollaborator
                    ? 'Team Cloud Lessons & Script Studio'
                    : 'Cloud Lessons, Team, Presets & Canvas drawScript Studio'
              }
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isCollaborator ? 'Script Studio' : 'Graphics'}</span>
            </button>

            <button
              onClick={() => {
                if (!isLocked || isCollaborator) setIsStepsModalOpen(true);
              }}
              disabled={isLocked && !isCollaborator}
              className="px-2.5 py-1 rounded bg-[#1e293b] hover:bg-sky-600 disabled:hover:bg-[#1e293b] disabled:opacity-45 disabled:cursor-not-allowed border border-slate-700 text-slate-100 text-[11px] font-semibold flex items-center gap-1 transition whitespace-nowrap shrink-0"
              title={isLocked && !isCollaborator ? 'Unlock with password to edit Steps & Timers' : 'Manage Steps, Speeds, Timers & Neon Boxes'}
            >
              <Settings className="w-3.5 h-3.5 text-emerald-400" />
              <span className="tabular-nums">Steps ({steps.length})</span>
            </button>

            {isOwner && (
              <button
                onClick={() => {
                  setLockInputPass('');
                  setLockNewPass('');
                  setLockConfirmPass('');
                  setLockModalError(null);
                  setIsLockModalOpen(true);
                }}
                className={`px-2.5 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 transition whitespace-nowrap shrink-0 ${
                  isLocked
                    ? 'bg-amber-600 hover:bg-amber-500 border-amber-400 text-white'
                    : 'bg-[#1e293b] hover:bg-sky-600 border-slate-700 text-slate-100'
                }`}
                title={
                  isLocked
                    ? 'Controls & Design Locked — Click to enter password & permit modifications (L)'
                    : 'Unlocked — Click to Lock Everything or change password (L)'
                }
              >
                {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5 text-emerald-400" />}
                <span>{isLocked ? 'Locked' : 'Unlocked'}</span>
              </button>
            )}

            <button
              onClick={() => setIsGuideModalOpen(true)}
              className="px-2.5 py-1 rounded bg-[#1e293b] hover:bg-sky-600 border border-slate-700 text-slate-100 text-[11px] font-semibold flex items-center gap-1 transition whitespace-nowrap shrink-0"
              title="Teacher's Manual & Shortcuts"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-300" />
              <span>Guide</span>
            </button>

            {isOwner && (
              <button
                onClick={() => setIsPresenting(true)}
                className="px-2.5 py-1 rounded bg-[#1e293b] hover:bg-sky-600 border border-slate-700 text-slate-100 text-[11px] font-semibold flex items-center gap-1 transition whitespace-nowrap shrink-0"
                title="Present Clean Fullscreen Mode (P)"
              >
                <Eye className="w-3.5 h-3.5 text-cyan-300" />
                <span>Present Clean</span>
              </button>
            )}
          </div>
        </header>
      )}

      {/* ==========================================
          LEFT BORDER TOOLBAR (52px)
         ========================================== */}
      {!isPresenting && (
        <aside className="col-start-1 row-start-2 bg-[#0f172a] border-r border-[#1e293b] flex flex-col items-center py-1.5 gap-1 overflow-y-auto z-30">
          {leftToolsList.map(tool => {
            const isActive = activeTool === tool.id && !isLocked;
            return (
              <React.Fragment key={tool.id}>
                <button
                  onClick={() => selectTool(tool.id)}
                  disabled={isLocked}
                  className={`w-9 h-9 rounded-md border flex items-center justify-center shrink-0 transition ${
                    isActive
                      ? 'bg-sky-600 border-sky-400 text-white shadow-sm shadow-sky-500/30'
                      : 'bg-[#1e293b] border-slate-700 text-slate-300 hover:bg-sky-600/80 hover:border-sky-400 hover:text-white disabled:opacity-35 disabled:hover:bg-[#1e293b] disabled:hover:border-slate-700 disabled:hover:text-slate-300 disabled:cursor-not-allowed'
                  }`}
                  title={isLocked ? `Locked — unlock to use ${tool.label}` : tool.label}
                >
                  {tool.icon}
                </button>
                {tool.groupEnd && <div className="w-6 h-px bg-[#1e293b] my-0.5 shrink-0" />}
              </React.Fragment>
            );
          })}

          {/* Fire Continuous Rays Toggle */}
          <button
            onClick={() => {
              if (!isLocked) setFireContinuousRays(f => !f);
            }}
            disabled={isLocked}
            className={`w-9 h-9 rounded-md border flex items-center justify-center shrink-0 transition ${
              fireContinuousRays
                ? 'bg-orange-600 border-orange-400 text-white disabled:opacity-45'
                : 'bg-[#1e293b] border-slate-700 text-orange-300 hover:bg-orange-600/80 hover:text-white disabled:opacity-35 disabled:hover:bg-[#1e293b] disabled:cursor-not-allowed'
            }`}
            title={isLocked ? 'Locked — unlock to toggle continuous ray pulses' : 'Toggle Fire Continuous Ray Pulses'}
          >
            <Flame className="w-4 h-4" />
          </button>

          {/* Shape Fill: Hollow vs Solid */}
          <button
            onClick={() => {
              if (!isLocked) setShapeConfig(c => ({ ...c, isSolid: !c.isSolid }));
            }}
            disabled={isLocked}
            className={`w-9 h-9 rounded-md border text-xs font-bold flex items-center justify-center shrink-0 transition ${
              shapeConfig.isSolid
                ? 'bg-emerald-600 border-emerald-400 text-white disabled:opacity-45'
                : 'bg-[#1e293b] border-slate-700 text-slate-300 hover:border-sky-400 disabled:opacity-35 disabled:hover:border-slate-700 disabled:cursor-not-allowed'
            }`}
            title={isLocked ? 'Locked — unlock to change shape fill' : `Shape Fill: ${shapeConfig.isSolid ? 'Solid Fill' : 'Hollow Outline'}`}
          >
            {shapeConfig.isSolid ? '●' : '◐'}
          </button>

          {/* Blinking Laser Pointer Halo Toggle */}
          <button
            onClick={() => {
              if (!isLocked) setShowLaserDot(d => !d);
            }}
            disabled={isLocked}
            className={`w-9 h-9 rounded-md border flex items-center justify-center shrink-0 transition ${
              showLaserDot
                ? 'bg-rose-600 border-rose-400 text-white disabled:opacity-45'
                : 'bg-[#1e293b] border-slate-700 text-rose-400 hover:border-rose-400 disabled:opacity-35 disabled:hover:border-slate-700 disabled:cursor-not-allowed'
            }`}
            title={isLocked ? 'Locked — unlock to toggle laser pointer halo' : 'Toggle Pulsing Laser Pointer Halo'}
          >
            <span className={`w-2.5 h-2.5 rounded-full ${showLaserDot ? 'bg-white animate-pulse' : 'bg-rose-500'}`} />
          </button>
        </aside>
      )}

      {/* ==========================================
          CENTRAL WORKSPACE (4-SIDED FRAME + LEFT & TERMINAL SIDE DIVIDERS)
         ========================================== */}
      <div
        style={{
          backgroundColor: themePalette.frameBg,
          backgroundImage: themePalette.frameGradient,
          borderColor: themePalette.frameDark,
          boxShadow: `inset 0 1px 0 ${themePalette.frameLight}, inset 0 -2px 4px ${themePalette.frameDark}`
        }}
        className={`${
          isPresenting ? 'col-span-full row-start-2' : 'col-start-2 row-start-2'
        } w-full min-w-0 h-full border-[3px] p-[8px] flex flex-col overflow-hidden transition-colors duration-300`}
      >
        <main
          ref={workspaceRef}
          onMouseDown={handleWorkspaceMouseDown}
          onMouseMove={handleWorkspaceMouseMove}
          onMouseUp={handleWorkspaceMouseUp}
          onMouseLeave={() => {
            handleWorkspaceMouseUp();
            setMousePos({ x: -500, y: -500 });
            setHoveredRayHandle(null);
            setSnapTarget(null);
          }}
          onWheel={handleWorkspaceWheel}
          onContextMenu={e => {
            if (activeChainOrigin) {
              e.preventDefault();
              finalizeActiveSession(activeTool);
            }
          }}
          onDoubleClick={() => {
            if (activeChainOrigin) {
              finalizeActiveSession(activeTool);
            }
          }}
          style={{
            backgroundColor: themePalette.wsBg,
            backgroundImage: themePalette.wsRadial,
            borderColor: themePalette.frameInnerLip,
            boxShadow: 'inset 0 2px 10px rgba(0, 0, 0, 0.45)'
          }}
          className={`relative flex-1 flex flex-col w-full min-w-0 h-full overflow-hidden border-2 rounded-[3px] transition-colors duration-300 ${
            themePalette.isLight ? 'board-light' : ''
          }`}
        >
          <div
            className="relative flex-1 flex w-full min-w-0 overflow-hidden"
            style={{ fontFamily: activeTextFontFamily }}
          >
            {/* Floating Draggable & Resizable Neon Question Card (Synced 1:1 with 2nd-Screen Stage; auto-hides after opening steps when enabled) */}
            {effectiveShowQuestionBox && (() => {
              const hlPhrase = (steps[activeStepIdx]?.questionHighlight || '').trim();
              let qNodes: React.ReactNode = title;
              if (hlPhrase) {
                const escaped = hlPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const parts = title.split(new RegExp(`(${escaped})`, 'gi'));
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
                  onMouseDown={startDragQCard}
                  style={{
                    left: `${qCardRect.x * 100}%`,
                    top: `${qCardRect.y * 100}%`,
                    width: `${qCardRect.w * 100}%`,
                    height: `${qCardRect.h * 100}%`,
                    backgroundColor: themePalette.qCardBg,
                    borderColor: themePalette.qCardBorder
                  }}
                  className={`no-canvas-capture group absolute z-[25] rounded-lg border backdrop-blur-sm px-3 py-1.5 shadow-[0_0_18px_rgba(34,211,238,0.18)] flex items-start overflow-hidden transition-opacity duration-300 ${
                    !isLocked && !isPresenting ? 'cursor-move hover:border-cyan-400' : ''
                  }`}
                  title={!isLocked && !isPresenting ? 'Drag to move Q-Card · Drag bottom-right corner to resize' : undefined}
                >
                  <span
                    style={{ fontSize: `${qCardFontSize}px` }}
                    className={`flex-1 min-w-0 font-semibold leading-snug whitespace-normal break-words overflow-y-auto h-full pr-2 ${
                      themePalette.isLight ? 'text-slate-900' : 'text-slate-50'
                    }`}
                  >
                    {qNodes}
                  </span>

                  {/* Bottom-Right Resize Corner Grip (Hover-only so Q-Card has zero visible buttons) */}
                  {!isLocked && !isPresenting && (
                    <div
                      onMouseDown={startResizeQCard}
                      className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 text-cyan-300/80 hover:text-cyan-200"
                      title="Drag corner to resize Q-Card width & height"
                    >
                      <span className="block w-2 h-2 border-r-2 border-b-2 border-current rounded-br-[1px]" />
                    </div>
                  )}
                </div>
              );
            })()}
            {/* Coordinate Grid Overlay */}
            <canvas
              ref={gridCanvasRef}
              className="absolute inset-0 pointer-events-none z-10 w-full h-full"
            />

            {/* Boundary-Guarded Multi-Column Solution Text Region (Col 1 -> Col 2 -> Col 3) */}
            <div className="flex h-full min-w-0 shrink-0 relative z-20">
              {/* Column 1 */}
              {col1Width > 0 && (
                <section
                  style={{ width: col1Width, backgroundColor: themePalette.colBg }}
                  className="flex flex-col h-full min-w-0 shrink-0 overflow-hidden transition-colors duration-300"
                >
                  <div
                    style={{
                      paddingTop: stepFlowLayout.colTopPads.col1,
                      paddingBottom: 8
                    }}
                    className="flex-1 overflow-y-auto px-3 flex flex-col gap-2"
                  >
                    {pinnedSteps.length > 0 && (() => {
                      const pinnedBoxVis = resolveStepBoxVisuals('amber', false, themePalette.isLight, boardAppearance);
                      return (
                        <div
                          style={{
                            backgroundColor: pinnedBoxVis.fillCol,
                            borderColor: pinnedBoxVis.strokeCol,
                            boxShadow: pinnedBoxVis.boxShadow
                          }}
                          className="rounded-lg border px-2 py-1.5 flex flex-col gap-1 shrink-0"
                        >
                          {pinnedSteps.map(ps => (
                            <div
                              key={`pin-${ps.id}-${ps.globalIdx}`}
                              className={`group flex items-start gap-1.5 leading-snug ${
                                themePalette.isLight ? 'text-amber-950 font-medium' : 'text-amber-50'
                              }`}
                              style={{
                                fontSize: `${
                                  typeof ps.customFontSize === 'number' &&
                                  Number.isFinite(ps.customFontSize) &&
                                  ps.customFontSize >= 10
                                    ? Math.min(48, Math.max(10, ps.customFontSize))
                                    : Math.max(11, Math.round(stepFontSize * 0.92))
                                }px`
                              }}
                            >
                              {showStepNumbers && (
                                <span
                                  className={`font-mono text-[10px] font-bold mt-0.5 shrink-0 ${
                                    themePalette.isLight ? 'text-amber-700' : 'text-amber-300'
                                  }`}
                                >
                                  {ps.globalIdx + 1}.
                                </span>
                              )}
                              <div className="flex-1 min-w-0">
                                <FormattedMathText text={ps.text} highlightColor={ps.highlightColor} />
                              </div>
                              {!isLocked && (
                                <button
                                  onClick={e => {
                                    e.stopPropagation();
                                    setSteps(prev =>
                                      prev.map((st, idx) =>
                                        idx === ps.globalIdx ? { ...st, pinned: false } : st
                                      )
                                    );
                                  }}
                                  className={`opacity-0 group-hover:opacity-100 p-0.5 rounded shrink-0 ${
                                    themePalette.isLight
                                      ? 'hover:bg-amber-200/80 text-amber-800'
                                      : 'hover:bg-slate-800 text-amber-300'
                                  }`}
                                  title="Unpin step"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                    {renderColumnStepGroups(col1Steps)}
                  </div>
                </section>
              )}

              {/* Divider 1 (Between Col 1 & Col 2) */}
              {col1Width > 0 && col2Width > 0 && (
                <div
                  onMouseDown={!isLocked && !isPresenting ? startColResize : undefined}
                  onDoubleClick={!isLocked && !isPresenting ? resetColumnWidths : undefined}
                  style={{ backgroundColor: themePalette.dividerBg, borderColor: themePalette.dividerBorder }}
                  className={`col-resizer w-[6px] h-full border-x transition-colors shrink-0 z-30 ${
                    !isLocked && !isPresenting ? 'cursor-col-resize hover:bg-sky-500/40' : ''
                  }`}
                  title={
                    !isLocked && !isPresenting
                      ? 'Drag to balance Col 1 & Col 2 (Double-click to reset)'
                      : undefined
                  }
                />
              )}

              {/* Column 2 */}
              {col2Width > 0 && (
                <section
                  style={{ width: col2Width, backgroundColor: themePalette.colBg }}
                  className="flex flex-col h-full min-w-0 shrink-0 overflow-hidden transition-colors duration-300"
                >
                  <div
                    style={{
                      paddingTop: stepFlowLayout.colTopPads.col2,
                      paddingBottom: 8
                    }}
                    className="flex-1 overflow-y-auto px-3 flex flex-col gap-2"
                  >
                    {renderColumnStepGroups(col2Steps)}
                  </div>
                </section>
              )}

              {/* Divider 2 (Between Col 2 & Col 3 when Col 3 overflows) */}
              {(col1Width > 0 || col2Width > 0) && effectiveCol3Width > 0 && (
                <div
                  onMouseDown={!isLocked && !isPresenting ? startCol23Resize : undefined}
                  onDoubleClick={!isLocked && !isPresenting ? resetColumnWidths : undefined}
                  style={{ backgroundColor: themePalette.dividerBg, borderColor: themePalette.dividerBorder }}
                  className={`col-resizer w-[6px] h-full border-x transition-colors shrink-0 z-30 ${
                    !isLocked && !isPresenting ? 'cursor-col-resize hover:bg-sky-500/40' : ''
                  }`}
                  title={
                    !isLocked && !isPresenting
                      ? 'Drag to balance Col 2 & Col 3 (Double-click to reset)'
                      : undefined
                  }
                />
              )}

              {/* Column 3 (Automatically emerges when Col 2 reaches lower boundary) */}
              {effectiveCol3Width > 0 && (
                <section
                  style={{ width: effectiveCol3Width, backgroundColor: themePalette.colBg }}
                  className="flex flex-col h-full min-w-0 shrink-0 overflow-hidden transition-colors duration-300"
                >
                  <div
                    style={{
                      paddingTop: stepFlowLayout.colTopPads.col3,
                      paddingBottom: 8
                    }}
                    className="flex-1 overflow-y-auto px-3 flex flex-col gap-2"
                  >
                    {renderColumnStepGroups(col3Steps)}
                  </div>
                </section>
              )}

              {/* Left Side Divider of Animation Column (Divides Text Columns from Animation Column) */}
              {(!isPresenting || col1Width > 0 || col2Width > 0 || effectiveCol3Width > 0) && (
                <div
                  onMouseDown={!isLocked && !isPresenting ? startCornerResize : undefined}
                  onDoubleClick={!isLocked && !isPresenting ? resetColumnWidths : undefined}
                  style={{ backgroundColor: themePalette.dividerBg, borderColor: themePalette.dividerBorder }}
                  className={`corner-drag-handle w-[8px] h-full border-x flex items-center justify-center shrink-0 z-30 group ${
                    !isLocked && !isPresenting ? 'cursor-ew-resize hover:bg-sky-950/70 hover:border-sky-400/70' : ''
                  }`}
                  title={
                    !isLocked && !isPresenting
                      ? 'Drag Leftward to expand Animation · Drag Rightward to expand Text Columns · Double-click resets'
                      : undefined
                  }
                >
                  <div
                    className={`w-[3px] h-14 rounded-full bg-slate-500 transition-all ${
                      !isLocked && !isPresenting ? 'group-hover:bg-sky-400 group-hover:h-20' : ''
                    }`}
                  />
                </div>
              )}
            </div>

            {/* RHS Animation / Diagram Column Slot (Handleless drag & mouse-wheel zoom enabled anywhere on top layer) */}
            <div
              ref={canvasBoxRef}
              className={`flex-1 min-w-0 h-full relative ${
                isLocked || activeTool === 'none' || activeTool === 'pointer'
                  ? 'cursor-grab active:cursor-grabbing'
                  : 'cursor-crosshair'
              }`}
            >

              {/* Optional Corner HUD (Inline Editable Hold + Q-Card Top Clearance; hidden while presenting or recording) */}
              {showFigHud && !isPresenting && !isRecording && (
                <div
                  style={{
                    top:
                      showQuestionBox && qCardRect.y < 0.14
                        ? Math.max(10, Math.round((qCardRect.y + qCardRect.h + 0.015) * (workspaceRef.current?.clientHeight || 600)))
                        : 10
                  }}
                  className="no-canvas-capture absolute right-2.5 z-20 bg-slate-900/90 border border-sky-500/60 rounded-md px-2.5 py-1 text-[11px] font-mono tabular-nums text-slate-200 flex items-center gap-1.5 backdrop-blur-sm"
                >
                  <span className="text-sky-300 font-bold">
                    Step {activeStepIdx + 1}/{steps.length}
                  </span>
                  <span className="text-slate-500">|</span>
                  <span className="text-slate-400">Hold:</span>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    disabled={isLocked}
                    value={activeStep?.holdSecs ?? 5}
                    onChange={e => {
                      const val = Math.max(1, Math.min(120, parseInt(e.target.value, 10) || 1));
                      setSteps(prev =>
                        prev.map((st, i) => (i === activeStepIdx ? { ...st, holdSecs: val } : st))
                      );
                    }}
                    className="w-10 bg-slate-950 border border-slate-700 focus:border-emerald-400 text-emerald-300 font-bold text-center rounded px-1 py-0.5 outline-none disabled:opacity-60"
                    title="Edit hold duration (seconds) for current step"
                  />
                  <span className="text-emerald-300">s</span>
                  {figZoom !== 1 && (
                    <>
                      <span className="text-slate-500">·</span>
                      <span className="text-amber-300">{Math.round(figZoom * 100)}%</span>
                    </>
                  )}
                </div>
              )}

              {/* Subtle Breathing Schola Lojes Watermark */}
              <img
                src={SCHOLA_LOJES_LOGO_DATA_URI}
                alt="Schola Lojes"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute bottom-3 right-3 h-11 w-auto opacity-65 animate-neon-breathing select-none"
                style={
                  themePalette.isLight
                    ? { mixBlendMode: 'multiply', filter: 'invert(1) hue-rotate(180deg)' }
                    : { mixBlendMode: 'screen' }
                }
              />
            </div>

            {/* Terminal Side Divider of Animation Column (Fixed visible right boundary inside screen; Left Divider locks flush against this) */}
            <div
              style={{ backgroundColor: themePalette.dividerBg, borderColor: themePalette.dividerBorder }}
              className="terminal-divider w-[8px] h-full border-x flex items-center justify-center shrink-0 z-20"
              title="Terminal Side Divider — Visible Screen Boundary"
            >
              <div className="w-[3px] h-14 rounded-full bg-slate-600/90" />
            </div>

            {/* Floating Ephemeral Callout Box (overlays next column beside previous pinned step; handleless drag & wheel zoom) */}
            {stepFlowLayout.activeCalloutIndices.length > 0 &&
              stepFlowLayout.calloutAnchor &&
              (() => {
                const wsW = wsDimensions.w || 1200;
                const wsH = wsDimensions.h || 680;
                const anchor = stepFlowLayout.calloutAnchor;
                const maxCalloutW = Math.min(460, Math.max(230, Math.round(wsW * 0.42)));
                const hasCol2Active =
                  col2Width > 16 && stepFlowLayout.assignments.some(a => a === 'col2');
                let baseX =
                  anchor.col === 'col3'
                    ? Math.max(16, wsW - maxCalloutW - 24)
                    : anchor.col === 'col2' || hasCol2Active
                      ? col1Width + (col1Width > 0 ? 6 : 0) + col2Width + 16
                      : col1Width > 16
                        ? col1Width + 16
                        : Math.max(16, wsW - maxCalloutW - 24);
                baseX = Math.max(12, Math.min(wsW - Math.min(maxCalloutW, 240) - 14, baseX));
                const baseY = Math.max(12, Math.min(wsH - 210, anchor.topY));
                const leftPx = Math.max(8, Math.min(wsW - 140, baseX + calloutOffset.x));
                const topPx = Math.max(8, Math.min(wsH - 120, baseY + calloutOffset.y));
                const calloutFontPx = Math.round(stepFontSize * (isKalamPreset ? 1.12 : 1.04));
                const floatVis = resolveFloatBoxVisuals(themePalette, boardAppearance);

                return (
                  <div
                    key={`callout-grp-${stepFlowLayout.activeCalloutIndices[0]}`}
                    onMouseDown={startDragCallout}
                    onDoubleClick={e => {
                      e.stopPropagation();
                      if (!isLocked) {
                        setCalloutOffset({ x: 0, y: 0 });
                        setCalloutScale(1);
                      }
                    }}
                    onWheel={e => {
                      if (isLocked) return;
                      e.stopPropagation();
                      const delta = e.deltaY < 0 ? 0.08 : -0.08;
                      setCalloutScale(s => Math.min(2.2, Math.max(0.65, Number((s + delta).toFixed(2)))));
                    }}
                    style={{
                      left: leftPx,
                      top: topPx,
                      maxWidth: maxCalloutW,
                      transform: `scale(${calloutScale})`,
                      transformOrigin: 'top left',
                      fontFamily: activeTextFontFamily,
                      backgroundColor: floatVis.backgroundColor,
                      borderColor: floatVis.borderColor,
                      boxShadow: floatVis.boxShadow
                    }}
                    className={`absolute z-[32] rounded-xl ${
                      floatVis.backdropBlur ? 'backdrop-blur-md' : ''
                    } ${
                      floatVis.hasBorder ? 'border' : ''
                    } px-4 py-2.5 flex flex-col gap-1.5 animate-step-emerge origin-top-left ${
                      !isLocked ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
                    }`}
                    title={
                      !isLocked
                        ? 'Drag to move floating callout · Scroll wheel to zoom · Double-click to reset'
                        : undefined
                    }
                  >
                    {stepFlowLayout.activeCalloutIndices.map(cIdx => {
                      const cStep = steps[cIdx];
                      if (!cStep) return null;
                      const isCur = cIdx === activeStepIdx;
                      const lineFontPx =
                        typeof cStep.customFontSize === 'number' &&
                        Number.isFinite(cStep.customFontSize) &&
                        cStep.customFontSize >= 10
                          ? Math.min(48, Math.max(10, cStep.customFontSize))
                          : calloutFontPx;
                      return (
                        <div
                          key={`callout-step-${cStep.id}-${cIdx}`}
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
                              className={`font-mono text-[11px] font-bold mt-1 shrink-0 ${
                                themePalette.isLight ? 'text-sky-700' : 'text-cyan-400'
                              }`}
                            >
                              {cIdx + 1}.
                            </span>
                          )}
                          {showMarginTimers && (
                            <span
                              className={`font-mono tabular-nums text-[10px] border px-1 py-0.5 rounded shrink-0 mt-1 ${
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

            {/* Workspace-Clipped Interactive Optics Annotation Canvas */}
            <canvas
              ref={annCanvasRef}
              className="absolute inset-0 pointer-events-none z-30 w-full h-full"
            />

          {/* Draggable Point Labels (Bounded Strictly Inside Workspace with Subtle Border) */}
          {textLabels.map(lbl => (
            <div
              key={lbl.id}
              onMouseDown={e => startDragTextLabel(lbl.id, e)}
              style={{
                left: lbl.x,
                top: lbl.y,
                color: lbl.color || '#fde047',
                transform: 'translate(-50%, -50%)',
                textShadow: '0 0 6px #000'
              }}
              className={`screen-label absolute z-40 font-bold text-lg px-2 py-0.5 rounded border border-slate-500/45 bg-slate-950/75 shadow-md group ${
                !isLocked ? 'cursor-move hover:border-sky-400' : 'cursor-default'
              }`}
              title={!isLocked ? 'Drag label anywhere inside 4 borders' : 'Label (locked)'}
            >
              <span>{lbl.text}</span>
              {!isLocked && (
                <button
                  onMouseDown={e => e.stopPropagation()}
                  onClick={e => {
                    e.stopPropagation();
                    setTextLabels(prev => prev.filter(item => item.id !== lbl.id));
                  }}
                  className="ml-1 opacity-0 group-hover:opacity-100 text-[10px] text-rose-400 align-top"
                  title="Remove label"
                >
                  ×
                </button>
              )}
            </div>
          ))}

          {/* Smart Ray Group Inspector Floating Bar (Step-Link, Mode Flip, Delete) */}
          {selectedRayGroup && !isLocked && !isPresenting && activeTool === 'pointer' && (
            <div className="no-canvas-capture absolute top-3 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 border border-cyan-500/60 rounded-lg px-2.5 py-1.5 shadow-2xl flex items-center gap-2 text-[11px]">
              <span className="text-cyan-300 font-semibold whitespace-nowrap">
                Smart Ray ({selectedRayGroup.mode})
              </span>
              <button
                onClick={() => {
                  const targetStep =
                    selectedRayGroup.linkedStepIdx === activeStepIdx ? null : activeStepIdx;
                  setLaserRays(prev =>
                    prev.map(g => (g.id === selectedRayGroup.id ? { ...g, linkedStepIdx: targetStep } : g))
                  );
                }}
                className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${
                  selectedRayGroup.linkedStepIdx === activeStepIdx
                    ? 'bg-sky-600 border-sky-400 text-white'
                    : 'bg-slate-800 border-slate-600 text-slate-200 hover:border-sky-400'
                }`}
              >
                {selectedRayGroup.linkedStepIdx === activeStepIdx
                  ? `Linked: Step ${activeStepIdx + 1}`
                  : `Link to Step ${activeStepIdx + 1}`}
              </button>
              {(selectedRayGroup.mode === 'converge' || selectedRayGroup.mode === 'diverge') && (
                <button
                  onClick={() => {
                    setLaserRays(prev =>
                      prev.map(g =>
                        g.id === selectedRayGroup.id
                          ? { ...g, mode: g.mode === 'converge' ? 'diverge' : 'converge' }
                          : g
                      )
                    );
                  }}
                  className="px-2 py-0.5 rounded border border-slate-600 bg-slate-800 hover:bg-sky-600 text-slate-200 text-[10px] font-semibold whitespace-nowrap"
                >
                  Flip {selectedRayGroup.mode === 'converge' ? '→ Diverge' : '→ Converge'}
                </button>
              )}
              <button
                onClick={() => {
                  setLaserRays(prev => prev.filter(g => g.id !== selectedRayGroup.id));
                  setSelectedRayGroupId(null);
                }}
                className="px-2 py-0.5 rounded border border-rose-500/60 bg-rose-950/60 hover:bg-rose-600 text-rose-200 text-[10px] font-semibold whitespace-nowrap"
              >
                Delete
              </button>
              <button
                onClick={() => setSelectedRayGroupId(null)}
                className="text-slate-400 hover:text-white p-0.5"
                title="Close Ray Inspector"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Inline Label Creator Popover */}
          {pendingLabelCoord && (
            <div
              className="no-canvas-capture absolute z-50 bg-slate-900 border border-sky-500 rounded-lg p-2 shadow-2xl flex items-center gap-1.5"
              style={{
                left: Math.min(
                  (workspaceRef.current?.clientWidth || 500) - 220,
                  Math.max(12, pendingLabelCoord.x)
                ),
                top: Math.min(
                  (workspaceRef.current?.clientHeight || 400) - 56,
                  Math.max(12, pendingLabelCoord.y)
                )
              }}
            >
              <input
                type="text"
                value={pendingLabelText}
                autoFocus
                onChange={e => setPendingLabelText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') commitPendingLabel();
                  if (e.key === 'Escape') setPendingLabelCoord(null);
                }}
                placeholder="Label (O, A, B...)"
                className="w-24 bg-slate-800 border border-slate-600 focus:border-sky-400 text-amber-300 font-bold text-xs px-2 py-1 rounded outline-none"
              />
              <button
                onClick={commitPendingLabel}
                className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
              >
                Add
              </button>
              <button
                onClick={() => setPendingLabelCoord(null)}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Draggable Floating Video PiP */}
          {videoSrc && (
            <div
              className="floating-video no-canvas-capture absolute w-64 bg-[#111827] border-2 border-sky-600 rounded-md z-40 shadow-2xl overflow-hidden"
              style={{ left: videoPos.x, top: videoPos.y }}
            >
              <div
                onMouseDown={startDragVideo}
                className={`bg-slate-800 px-2 py-1 flex items-center justify-between text-[11px] text-slate-300 font-semibold ${
                  !isLocked ? 'cursor-move' : 'cursor-default'
                }`}
              >
                <span>Teacher Video PiP</span>
                {!isLocked && (
                  <button
                    onClick={() => setVideoSrc(null)}
                    className="text-rose-400 hover:text-rose-300 p-0.5"
                    title="Close Video"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <video src={videoSrc} controls className="w-full max-h-44 bg-black block" />
            </div>
          )}

          {/* Exit Present Clean Floating Button */}
          {isPresenting && (
            <button
              onClick={() => setIsPresenting(false)}
              className="no-canvas-capture absolute top-3 right-3 z-50 px-2.5 py-1 rounded bg-slate-900/75 hover:bg-sky-600 border border-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1 opacity-40 hover:opacity-100 transition"
              title="Exit Present Clean Mode (P / Esc)"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Exit Clean (P)</span>
            </button>
          )}

          {/* Active Chain Finish Hint */}
          {activeChainOrigin && (
            <div className="no-canvas-capture pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-40 bg-slate-900/90 border border-sky-500/60 text-sky-200 text-[11px] px-3 py-1 rounded-md shadow-lg">
              Click targets ({activeChainPoints.length} added) · Right-click, Double-click, or Esc to seal Ray Group
            </div>
          )}

          {/* Live Zero-Space Column Width Overlay (appears only while dragging column dividers) */}
          {isResizingCols && !isPresenting && (
            <div className="no-canvas-capture pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 border border-sky-400/70 text-slate-100 text-[11px] font-mono tabular-nums px-3 py-1 rounded-md shadow-xl flex items-center gap-2.5">
              <span className="text-sky-300 font-bold">C1: {Math.round(col1Width)}px</span>
              <span className="text-slate-600">·</span>
              <span className="text-sky-300 font-bold">C2: {Math.round(col2Width)}px</span>
              {effectiveCol3Width > 0 && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-emerald-300 font-bold">C3: {Math.round(effectiveCol3Width)}px</span>
                </>
              )}
              <span className="text-slate-600">·</span>
              <span className="text-teal-300">
                Anim: {Math.max(0, Math.round(wsDimensions.w - col1Width - col2Width - effectiveCol3Width - 24))}px
              </span>
            </div>
          )}

          {/* Toast Feedback Banner */}
          {toastMsg && (
            <div className="no-canvas-capture pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 border border-emerald-500/60 text-emerald-300 text-xs font-medium px-3 py-1 rounded-md shadow-xl">
              {toastMsg}
            </div>
          )}

          {/* Persistent Recording Diagnostic Banner (if encoder failed or captured 0 bytes) */}
          {recordError && !isRecording && (
            <div
              onMouseDown={e => e.stopPropagation()}
              onMouseUp={e => e.stopPropagation()}
              onClick={e => e.stopPropagation()}
              className="no-canvas-capture absolute top-12 left-1/2 -translate-x-1/2 z-[60] max-w-md bg-rose-950/95 border border-rose-500 text-rose-100 text-xs px-3.5 py-2.5 rounded-lg shadow-2xl flex flex-col gap-2"
            >
              <div className="flex items-start gap-2.5">
                <span className="flex-1 leading-snug">{recordError}</span>
                <button
                  type="button"
                  onClick={() => setRecordError(null)}
                  className="text-rose-300 hover:text-white p-0.5 shrink-0"
                  title="Dismiss"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {recordQualityMode !== '1080p' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRecordQualityMode('1080p');
                      setRecordError(null);
                      showToast('Switched to 1080p Clean — click the Video icon to record');
                    }}
                    className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold transition"
                  >
                    Switch to 1080p Clean
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Recorded Video Preview & Save Card (Owner only) */}
          {isOwner && lastRecordedVideo && !isRecording && (
            <div
              onMouseDown={e => e.stopPropagation()}
              onMouseUp={e => e.stopPropagation()}
              onClick={e => e.stopPropagation()}
              className="no-canvas-capture absolute bottom-3 right-3 z-[60] w-[360px] max-w-[94%] bg-[#0b1220]/98 border-2 border-emerald-500/85 rounded-xl shadow-2xl overflow-hidden"
            >
              <div className="bg-emerald-950/85 border-b border-emerald-700/50 px-3 py-1.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-emerald-300 truncate">
                    Clean Video Ready ({lastRecordedVideo.sizeText})
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {lastRecordedVideo.modeLabel}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateLastRecordedVideo(null)}
                  className="p-1 rounded hover:bg-emerald-800/70 text-emerald-200 hover:text-white shrink-0"
                  title="Close video preview"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <video
                ref={recordedPreviewVideoRef}
                src={lastRecordedVideo.url}
                controls
                autoPlay
                muted
                loop
                playsInline
                className="w-full max-h-48 bg-black block"
              />
              <div className="p-2.5 flex flex-col gap-1.5 bg-[#0b1220]">
                <div className="flex items-center gap-1.5">
                  <a
                    href={lastRecordedVideo.url}
                    download={lastRecordedVideo.filename}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save ({lastRecordedVideo.sizeText})</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const vid = recordedPreviewVideoRef.current;
                      if (!vid) return;
                      if (vid.requestFullscreen) {
                        vid.requestFullscreen().catch(() => {});
                      } else {
                        const webkitVid = vid as HTMLVideoElement & {
                          webkitEnterFullscreen?: () => void;
                        };
                        webkitVid.webkitEnterFullscreen?.();
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-semibold flex items-center gap-1 transition whitespace-nowrap"
                    title="Watch edge-to-edge in Fullscreen (fills entire 16:9 monitor)"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Fullscreen</span>
                  </button>
                  <a
                    href={lastRecordedVideo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[11px] font-semibold transition whitespace-nowrap"
                    title="Open recorded video in a new tab, then click ⋮ -> Download or Fullscreen"
                  >
                    Open Tab
                  </a>
                </div>
                {typeof window !== 'undefined' && window.top !== window.self && (
                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 leading-tight pt-0.5">
                    <span>Preview frame may block Save — use Open Tab or Fullscreen:</span>
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-300 hover:text-sky-200 font-semibold underline shrink-0"
                    >
                      Open Studio Tab
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Always-mounted Live REC Monitor Host (100% opacity while recording so GPU Chrome never culls compositor frames) */}
          <div
            className={`no-canvas-capture pointer-events-none absolute z-[55] ${
              isRecording && recordQualityMode !== 'tab'
                ? 'bottom-3 left-3 w-32 bg-[#0b1220]/95 border border-rose-500/80 rounded-lg p-1 shadow-xl opacity-100'
                : 'bottom-2 left-2 w-[2px] h-[2px] overflow-hidden opacity-0'
            }`}
          >
            {isRecording && recordQualityMode !== 'tab' && (
              <div className="flex items-center justify-between text-[9px] font-mono text-rose-300 px-1 pb-0.5">
                <span className="flex items-center gap-1 font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                  {isRecordingPaused ? 'PAUSED' : 'REC'}
                </span>
                <span>{Math.round(recordBytes / 1024)}KB</span>
              </div>
            )}
            <div ref={recordPreviewHostRef} className="w-full aspect-video rounded overflow-hidden bg-black" />
          </div>
        </div>
        </main>
      </div>

      {/* ==========================================
          RIGHT BORDER TOOLBAR (48px)
         ========================================== */}
      {!isPresenting && (
        <aside className="col-start-3 row-start-2 bg-[#0f172a] border-l border-[#1e293b] flex flex-col items-center py-1.5 gap-1 overflow-y-auto z-30">
          <button
            onClick={() => {
              if (!isLocked) handleUndo();
            }}
            disabled={isLocked || (undoStack.length === 0 && !activeChainOrigin)}
            className="w-9 h-9 rounded-md border bg-[#1e293b] border-slate-700 text-slate-200 hover:bg-sky-600 hover:border-sky-400 disabled:opacity-35 disabled:hover:bg-[#1e293b] disabled:hover:border-slate-700 disabled:cursor-not-allowed flex items-center justify-center shrink-0 transition"
            title={isLocked ? 'Locked — unlock to Undo' : 'Undo Last Annotation (Ctrl+Z)'}
          >
            <Undo2 className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              if (!isLocked) handleClearOptics();
            }}
            disabled={isLocked}
            className="w-9 h-9 rounded-md border bg-[#1e293b] border-slate-700 text-rose-300 hover:bg-rose-600 hover:border-rose-400 hover:text-white disabled:opacity-35 disabled:hover:bg-[#1e293b] disabled:hover:border-slate-700 disabled:hover:text-rose-300 disabled:cursor-not-allowed flex items-center justify-center shrink-0 transition"
            title={isLocked ? 'Locked — unlock to clear optics' : 'Clear All Optics & Annotations'}
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <div className="w-6 h-px bg-[#1e293b] my-0.5 shrink-0" />

          <button
            onClick={handleTogglePlay}
            className={`w-9 h-9 rounded-md border flex items-center justify-center shrink-0 transition ${
              isPlaying
                ? 'bg-sky-600 border-sky-400 text-white'
                : 'bg-[#1e293b] border-slate-700 text-slate-200 hover:bg-sky-600'
            }`}
            title="Play / Pause Lesson Sequence (Space)"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <button
            onClick={handleResetTimeline}
            className="w-9 h-9 rounded-md border bg-[#1e293b] border-slate-700 text-slate-200 hover:bg-sky-600 hover:border-sky-400 flex items-center justify-center shrink-0 transition"
            title="Reset Lesson Animation to Step 1"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={handleResetZoom}
            className="w-9 h-9 rounded-md border bg-[#1e293b] border-slate-700 text-slate-200 hover:bg-sky-600 hover:border-sky-400 flex items-center justify-center shrink-0 transition"
            title="Reset Diagram Size & Position"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              if (!isLocked) setShowGrid(g => !g);
            }}
            disabled={isLocked}
            className={`w-9 h-9 rounded-md border flex items-center justify-center shrink-0 transition ${
              showGrid
                ? 'bg-sky-600 border-sky-400 text-white disabled:opacity-45'
                : 'bg-[#1e293b] border-slate-700 text-slate-200 hover:bg-sky-600 disabled:opacity-35 disabled:hover:bg-[#1e293b] disabled:cursor-not-allowed'
            }`}
            title={isLocked ? 'Locked — unlock to toggle grid' : 'Toggle Coordinate Grid Overlay'}
          >
            <Grid3X3 className="w-4 h-4" />
          </button>

          <div className="w-6 h-px bg-[#1e293b] my-0.5 shrink-0" />

          <button
            onClick={() => {
              if (!isLocked) videoInputRef.current?.click();
            }}
            disabled={isLocked}
            className={`w-9 h-9 rounded-md border flex items-center justify-center shrink-0 transition ${
              videoSrc
                ? 'bg-indigo-600 border-indigo-400 text-white disabled:opacity-45'
                : 'bg-[#1e293b] border-slate-700 text-slate-200 hover:bg-indigo-600 disabled:opacity-35 disabled:hover:bg-[#1e293b] disabled:cursor-not-allowed'
            }`}
            title={isLocked ? 'Locked — unlock to import teacher video' : 'Import Floating Teacher Video (PiP)'}
          >
            <Video className="w-4 h-4" />
          </button>
          <input
            ref={videoInputRef}
            type="file"
            accept="video/*"
            disabled={isLocked}
            className="hidden"
            onChange={e => {
              const file = e.target.files?.[0];
              if (file) {
                setVideoSrc(URL.createObjectURL(file));
                e.target.value = '';
              }
            }}
          />

          {isOwner && (
            <button
              onClick={() => {
                if (!isLocked) handleExportHtml();
              }}
              disabled={isLocked}
              className="w-9 h-9 rounded-md border bg-[#1e293b] border-slate-700 text-emerald-300 hover:bg-emerald-600 hover:border-emerald-400 hover:text-white disabled:opacity-35 disabled:hover:bg-[#1e293b] disabled:hover:border-slate-700 disabled:hover:text-emerald-300 disabled:cursor-not-allowed flex items-center justify-center shrink-0 transition"
              title={isLocked ? 'Locked — unlock to export HTML' : 'Export Standalone Interactive HTML'}
            >
              <Download className="w-4 h-4" />
            </button>
          )}

          <div className="w-6 h-px bg-[#1e293b] my-0.5 shrink-0" />

          <button
            type="button"
            onClick={() => setIsStylePopoverOpen(o => !o)}
            className={`w-9 h-9 rounded-md border flex items-center justify-center shrink-0 transition ${
              isStylePopoverOpen
                ? 'bg-cyan-600 border-cyan-400 text-white'
                : 'bg-[#1e293b] border-slate-700 text-cyan-300 hover:bg-cyan-600 hover:border-cyan-400 hover:text-white'
            }`}
            title="Box & Float Style: Transparency, Border & Color Options"
          >
            <Palette className="w-4 h-4" />
          </button>

          {isStylePopoverOpen && (
            <div
              onClick={e => e.stopPropagation()}
              className="fixed right-14 bottom-16 z-[75] w-72 rounded-xl border border-cyan-500/45 bg-[#0f172a]/95 backdrop-blur-md shadow-[0_18px_45px_rgba(0,0,0,0.7)] p-3 text-[11px] text-slate-200 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex items-center gap-1.5 font-bold text-cyan-300">
                  <Palette className="w-3.5 h-3.5" />
                  <span>Box & Float Style</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setBoardAppearance(DEFAULT_BOARD_APPEARANCE);
                      showToast('Reset Box & Float styles to clean transparent defaults');
                    }}
                    className="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-800 hover:border-cyan-400 text-[10px] text-slate-300 hover:text-white transition"
                    title="Reset to transparent Box (0%) & semi-transparent bordered Float (45%)"
                  >
                    Default
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsStylePopoverOpen(false)}
                    className="p-0.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition"
                    title="Close"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Step Boxes (Given, Formula, Answer, Active) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200">Step Boxes</span>
                  <span className="font-mono text-[10px] text-cyan-300">
                    {boardAppearance.boxFillOpacity === 0
                      ? '0% Outline Only'
                      : `${boardAppearance.boxFillOpacity}% Fill`}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { label: '0% Outline', val: 0 },
                    { label: '25% Soft', val: 25 },
                    { label: '55% Solid', val: 55 }
                  ].map(preset => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setBoardAppearance(prev => ({ ...prev, boxFillOpacity: preset.val }))
                      }
                      className={`py-1 rounded border text-[10px] font-semibold transition ${
                        boardAppearance.boxFillOpacity === preset.val
                          ? 'bg-cyan-600/80 border-cyan-400 text-white'
                          : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-cyan-500/60'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={boardAppearance.boxFillOpacity}
                  onChange={e =>
                    setBoardAppearance(prev => ({
                      ...prev,
                      boxFillOpacity: Number(e.target.value)
                    }))
                  }
                  className="w-full accent-cyan-400 cursor-pointer h-1.5"
                />
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {(
                    [
                      { id: 'auto', label: 'Auto', swatch: 'bg-gradient-to-r from-cyan-400 via-amber-400 to-emerald-400' },
                      { id: 'cyan', label: 'Cyan', swatch: 'bg-cyan-400' },
                      { id: 'amber', label: 'Amber', swatch: 'bg-amber-400' },
                      { id: 'emerald', label: 'Green', swatch: 'bg-emerald-400' },
                      { id: 'violet', label: 'Violet', swatch: 'bg-violet-400' },
                      { id: 'rose', label: 'Rose', swatch: 'bg-rose-400' },
                      { id: 'chalk', label: 'Chalk', swatch: 'bg-slate-200' }
                    ] as { id: BoxColorPreset; label: string; swatch: string }[]
                  ).map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBoardAppearance(prev => ({ ...prev, boxColor: opt.id }))}
                      className={`px-1.5 py-0.5 rounded border text-[10px] flex items-center gap-1 transition ${
                        boardAppearance.boxColor === opt.id
                          ? 'bg-slate-700 border-cyan-400 text-white font-semibold'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${opt.swatch}`} />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-px bg-slate-800" />

              {/* Float Callout Card */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200">Float Card</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-amber-300">
                      {boardAppearance.floatOpacity === 0
                        ? '0% Clear'
                        : `${boardAppearance.floatOpacity}% Bg`}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setBoardAppearance(prev => ({ ...prev, floatBorder: !prev.floatBorder }))
                      }
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold transition ${
                        boardAppearance.floatBorder
                          ? 'bg-emerald-700/80 border-emerald-400 text-white'
                          : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                      }`}
                      title="Toggle border around Floating Callout Card"
                    >
                      {boardAppearance.floatBorder ? 'Border ON' : 'Border OFF'}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { label: '0% Clear', val: 0 },
                    { label: '45% Glass', val: 45 },
                    { label: '85% Solid', val: 85 }
                  ].map(preset => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setBoardAppearance(prev => ({ ...prev, floatOpacity: preset.val }))
                      }
                      className={`py-1 rounded border text-[10px] font-semibold transition ${
                        boardAppearance.floatOpacity === preset.val
                          ? 'bg-amber-600/80 border-amber-400 text-white'
                          : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-amber-500/60'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={0}
                  max={95}
                  step={5}
                  value={boardAppearance.floatOpacity}
                  onChange={e =>
                    setBoardAppearance(prev => ({
                      ...prev,
                      floatOpacity: Number(e.target.value)
                    }))
                  }
                  className="w-full accent-amber-400 cursor-pointer h-1.5"
                />
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {(
                    [
                      { id: 'board', label: 'Board', swatch: 'bg-slate-500' },
                      { id: 'cyan', label: 'Cyan', swatch: 'bg-cyan-400' },
                      { id: 'amber', label: 'Amber', swatch: 'bg-amber-400' },
                      { id: 'emerald', label: 'Green', swatch: 'bg-emerald-400' },
                      { id: 'violet', label: 'Violet', swatch: 'bg-violet-400' },
                      { id: 'rose', label: 'Rose', swatch: 'bg-rose-400' }
                    ] as { id: FloatColorPreset; label: string; swatch: string }[]
                  ).map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBoardAppearance(prev => ({ ...prev, floatColor: opt.id }))}
                      className={`px-1.5 py-0.5 rounded border text-[10px] flex items-center gap-1 transition ${
                        boardAppearance.floatColor === opt.id
                          ? 'bg-slate-700 border-amber-400 text-white font-semibold'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${opt.swatch}`} />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>
      )}

      {/* ==========================================
          BOTTOM CONTROL & SLIDERS DOCK (Auto-wrapping so zero controls hide off-screen)
         ========================================== */}
      <footer
        className={`col-span-full row-start-3 w-full min-w-0 bg-[#111827] border-t border-[#1e293b] px-2.5 py-1 flex flex-col justify-center gap-1 text-[11px] text-slate-300 z-40 transition-opacity ${
          isPresenting ? 'opacity-20 hover:opacity-100' : 'opacity-100'
        }`}
      >
        {/* Row 1: Precision Live Sliders Deck (Collapsible via Sliders toggle so the board keeps maximum room) */}
        {showSlidersBar && (
        <div className="w-full min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-[#1e293b]/80 pb-1">
          {/* 1. Global Animation Speed */}
          <label className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="text-slate-400 font-medium">Anim:</span>
            <input
              type="range"
              min={0.25}
              max={3}
              step={0.05}
              value={globalAnimSpeed}
              onChange={e => setGlobalAnimSpeed(parseFloat(e.target.value))}
              className="studio-slider w-20 accent-sky-400"
              title="Adjust overall animation speed"
            />
            <span className="font-mono tabular-nums text-sky-300 font-bold w-9 text-right">
              {globalAnimSpeed.toFixed(2)}×
            </span>
          </label>

          {/* 2. Per-Step Live Presentation Speed (Active Step) */}
          <label className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="text-cyan-300 font-medium">
              Step {activeStepIdx + 1}:
            </span>
            <input
              type="range"
              min={0.25}
              max={3}
              step={0.05}
              disabled={isLocked}
              value={activeStep?.stepSpeed ?? 1}
              onChange={e => {
                const val = parseFloat(e.target.value);
                setSteps(prev =>
                  prev.map((st, i) => (i === activeStepIdx ? { ...st, stepSpeed: val } : st))
                );
              }}
              className="studio-slider w-20 accent-cyan-400"
              title={`Adjust live speed for Step ${activeStepIdx + 1} without rewinding`}
            />
            <span className="font-mono tabular-nums text-cyan-300 font-bold w-9 text-right">
              {(activeStep?.stepSpeed ?? 1).toFixed(2)}×
            </span>
          </label>

          {/* 3. Compact Step Duration Hold Slider */}
          <label className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="text-slate-400 font-medium">Hold:</span>
            <input
              type="range"
              min={1}
              max={60}
              step={1}
              disabled={isLocked}
              value={activeStep?.holdSecs ?? 5}
              onChange={e => {
                const val = parseInt(e.target.value, 10) || 1;
                setSteps(prev =>
                  prev.map((st, i) => (i === activeStepIdx ? { ...st, holdSecs: val } : st))
                );
              }}
              className="studio-slider w-20 accent-emerald-400"
              title={`Hold duration for Step ${activeStepIdx + 1}`}
            />
            <span className="font-mono tabular-nums text-emerald-300 font-bold w-6 text-right">
              {activeStep?.holdSecs ?? 5}s
            </span>
          </label>

          {/* 3b. Single-Step Font Size (Current Playing Step OR Any Chosen Step in Advance) */}
          <div
            className="flex items-center gap-1 whitespace-nowrap shrink-0 bg-[#0b0f19] border border-slate-700/80 rounded px-1.5 py-0.5"
            title="Choose Current (playing) or any Step # in advance, then set its font size without changing playback"
          >
            <span className="text-amber-300/90 font-medium">Step Size:</span>
            <select
              value={fontTargetStepIdx === null ? 'active' : String(resolvedFontTargetIdx)}
              onChange={e => {
                const v = e.target.value;
                setFontTargetStepIdx(v === 'active' ? null : Math.max(0, parseInt(v, 10) || 0));
              }}
              className="bg-[#0f172a] border border-slate-700 text-cyan-200 text-[10px] font-semibold rounded px-1 py-0.5 outline-none cursor-pointer"
              title="Pick Current (playing step) or select a specific step in advance"
            >
              <option value="active">Playing (S{activeStepIdx + 1})</option>
              {steps.map((st, idx) => (
                <option key={`font-target-${st.id}-${idx}`} value={String(idx)}>
                  Step {idx + 1}
                  {typeof st.customFontSize === 'number' && st.customFontSize >= 10
                    ? ` (${st.customFontSize}px)`
                    : ''}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                setSpecificStepFontSize(
                  resolvedFontTargetIdx,
                  Math.max(10, targetStepEffectiveFontSize - 1)
                )
              }
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-200 font-bold text-[10px] leading-none cursor-pointer"
              title={`Decrease Step ${resolvedFontTargetIdx + 1} font size (-1px)`}
            >
              A-
            </button>
            <select
              value={
                typeof targetFontStep?.customFontSize === 'number' && targetFontStep.customFontSize >= 10
                  ? String(targetFontStep.customFontSize)
                  : ''
              }
              onChange={e => {
                const rawVal = e.target.value;
                setSpecificStepFontSize(
                  resolvedFontTargetIdx,
                  rawVal ? parseInt(rawVal, 10) || 16 : null
                );
              }}
              className={`bg-[#0f172a] border text-[10px] font-semibold rounded px-1 py-0.5 outline-none cursor-pointer ${
                typeof targetFontStep?.customFontSize === 'number' && targetFontStep.customFontSize >= 10
                  ? 'border-amber-400/70 text-amber-200'
                  : 'border-slate-700 text-slate-200'
              }`}
              title={`Font size for Step ${resolvedFontTargetIdx + 1} (Auto follows global Text Size)`}
            >
              <option value="">Auto ({stepFontSize}px)</option>
              {[10, 12, 14, 15, 16, 17, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48].map(sz => (
                <option key={sz} value={String(sz)}>
                  {sz}px
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                setSpecificStepFontSize(
                  resolvedFontTargetIdx,
                  Math.min(48, targetStepEffectiveFontSize + 1)
                )
              }
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-200 font-bold text-[10px] leading-none cursor-pointer"
              title={`Increase Step ${resolvedFontTargetIdx + 1} font size (+1px)`}
            >
              A+
            </button>
            {typeof targetFontStep?.customFontSize === 'number' &&
              targetFontStep.customFontSize >= 10 && (
                <button
                  type="button"
                  onClick={() => setSpecificStepFontSize(resolvedFontTargetIdx, null)}
                  className="px-1 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[10px] leading-none cursor-pointer"
                  title={`Reset Step ${resolvedFontTargetIdx + 1} back to Auto (${stepFontSize}px)`}
                >
                  ↺
                </button>
              )}
          </div>

          {/* 4. Diagram Size Slider (Scales inside Animation Canvas without shifting Dividers) */}
          <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="text-teal-300 font-medium">Diagram:</span>
            <input
              type="range"
              min={45}
              max={300}
              step={5}
              value={Math.round(figZoom * 100)}
              onChange={e => setFigZoom(parseInt(e.target.value, 10) / 100)}
              className="studio-slider w-20 accent-teal-400"
              title="Scale diagram size inside animation column without moving dividers"
            />
            <button
              type="button"
              onClick={handleResetZoom}
              className="font-mono tabular-nums text-teal-300 hover:text-white font-bold w-9 text-right cursor-pointer"
              title="Click to reset diagram size & pan to 100%"
            >
              {Math.round(figZoom * 100)}%
            </button>
          </div>

          {/* 5. Global Solution Step Text Size Slider + Quick A- / A+ + Fix All Stages */}
          <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
            <span className="text-amber-200 font-medium">Text Size:</span>
            <button
              type="button"
              onClick={() => handleNudgeGlobalFont(-1)}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-200 font-bold text-[10px] leading-none cursor-pointer"
              title="Decrease global text size (-1px)"
            >
              A-
            </button>
            <input
              type="range"
              min={10}
              max={36}
              step={0.5}
              value={stepFontSize}
              onChange={e => setStepFontSize(parseFloat(e.target.value) || 14)}
              className="studio-slider w-20 accent-amber-300 cursor-pointer"
              title="Adjust overall text size across solution steps (up to 36px for mobile)"
            />
            <button
              type="button"
              onClick={() => handleNudgeGlobalFont(1)}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-200 font-bold text-[10px] leading-none cursor-pointer"
              title="Increase global text size (+1px, max 36px)"
            >
              A+
            </button>
            <span className="font-mono tabular-nums text-amber-200 font-bold w-8 text-right">
              {stepFontSize}px
            </span>
            <button
              type="button"
              onClick={() => applyGlobalFontSizeToAllSteps(stepFontSize)}
              className={`px-1.5 py-0.5 rounded border text-[10px] font-bold leading-none cursor-pointer transition ${
                customFontStepCount > 0
                  ? 'bg-amber-600 hover:bg-amber-500 border-amber-400 text-white'
                  : 'bg-slate-800 hover:bg-amber-700/80 border-amber-500/40 text-amber-200'
              }`}
              title={`Fix ${stepFontSize}px uniformly across ALL steps & stages (Main Board, 2nd Screen & Recorder)`}
            >
              {customFontStepCount > 0 ? `Fix All (${customFontStepCount})` : 'Fix All Stages'}
            </button>
          </div>

          {/* 6. Floating Q-Card & Question Tag Font Size (A- / Slider / A+ / Reset — kept off Q-Card so recording stays 100% clean) */}
          <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
            <span className="text-cyan-300 font-medium">Q-Tag:</span>
            <button
              type="button"
              onClick={() =>
                setQCardFontSize(prev => {
                  const next = Math.max(10, prev - 1);
                  if (!showQuestionBox) showToast(`Q-Tag size: ${next}px (turn on Q-Card to preview)`);
                  return next;
                })
              }
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-200 font-bold text-[10px] leading-none cursor-pointer"
              title="Decrease Question tag & Q-Card font size (-1px)"
            >
              A-
            </button>
            <input
              type="range"
              min={10}
              max={38}
              step={1}
              value={qCardFontSize}
              onChange={e => setQCardFontSize(parseInt(e.target.value, 10) || 14)}
              className="studio-slider w-20 accent-cyan-400 cursor-pointer"
              title="Adjust Question tag & Q-Card font size (kept off Q-Card so recording stays clean)"
            />
            <button
              type="button"
              onClick={() =>
                setQCardFontSize(prev => {
                  const next = Math.min(38, prev + 1);
                  if (!showQuestionBox) showToast(`Q-Tag size: ${next}px (turn on Q-Card to preview)`);
                  return next;
                })
              }
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-200 font-bold text-[10px] leading-none cursor-pointer"
              title="Increase Question tag & Q-Card font size (+1px, max 38px)"
            >
              A+
            </button>
            <button
              type="button"
              onClick={() => {
                setQCardRect({ x: 0.015, y: 0.015, w: 0.96, h: 0.085 });
                setQCardFontSize(14);
                showToast('Q-Card size & position reset');
              }}
              className="font-mono tabular-nums text-cyan-300 hover:text-white font-bold px-1 rounded hover:bg-slate-800 cursor-pointer"
              title="Click to reset Question tag font, Q-Card position & size"
            >
              {qCardFontSize}px ↺
            </button>
          </div>

          {/* 7. Single-Step Cascading Text Focus Zoom */}
          <div className="flex items-center gap-1 whitespace-nowrap shrink-0">
            <span className="text-slate-300 font-medium">Text Focus:</span>
            <button
              type="button"
              onClick={() => setTextFocusZoom(prev => Math.max(100, prev - 10))}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-200 font-bold text-[10px] leading-none cursor-pointer"
              title="Decrease active-step focus zoom (-10%)"
            >
              -
            </button>
            <input
              type="range"
              min={100}
              max={185}
              step={5}
              value={textFocusZoom}
              onChange={e => setTextFocusZoom(parseInt(e.target.value, 10) || 100)}
              className="studio-slider w-20 accent-amber-400 cursor-pointer"
              title="Zoom active step text & cascade others down for prominence"
            />
            <button
              type="button"
              onClick={() => setTextFocusZoom(prev => Math.min(185, prev + 10))}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-200 font-bold text-[10px] leading-none cursor-pointer"
              title="Increase active-step focus zoom (+10%)"
            >
              +
            </button>
            <span className="font-mono tabular-nums text-amber-300 font-bold w-9 text-right">
              {textFocusZoom}%
            </span>
          </div>

          {/* 8. Voiceover Silence Gap Between Utterances */}
          <label className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 ${isLocked ? 'opacity-45' : ''}`}>
            <span className="text-slate-400 font-medium">Voice Gap:</span>
            <input
              type="range"
              min={0}
              max={5}
              step={0.2}
              disabled={isLocked}
              value={silenceGapSec}
              onChange={e => setSilenceGapSec(parseFloat(e.target.value))}
              className="studio-slider w-20 accent-violet-400 disabled:cursor-not-allowed"
              title="Silence pause between voiceover utterances (preserves natural voice)"
            />
            <span className="font-mono tabular-nums text-violet-300 font-bold w-8 text-right">
              {silenceGapSec.toFixed(1)}s
            </span>
          </label>

          {/* 9. Board Template / Background Design (Blackboard Green/Navy/Slate & Whiteboard) */}
          <button
            onClick={() => {
              setBoardTheme(prev => {
                const next: BoardTheme =
                  prev === 'green'
                    ? 'navy'
                    : prev === 'navy'
                      ? 'slate'
                      : prev === 'slate'
                        ? 'white'
                        : 'green';
                showToast(
                  next === 'green'
                    ? 'Board: Blackboard Green (#122620)'
                    : next === 'navy'
                      ? 'Board: Blackboard Navy (#06152d)'
                      : next === 'slate'
                        ? 'Board: Blackboard Slate (#070a12)'
                        : 'Board: Whiteboard (#ffffff)'
                );
                return next;
              });
            }}
            className={`px-2 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition ${
              boardTheme === 'green'
                ? 'bg-[#122620] border-emerald-400/70 text-emerald-200 hover:border-emerald-300'
                : boardTheme === 'navy'
                  ? 'bg-[#06152d] border-sky-400/70 text-sky-200 hover:border-sky-300'
                  : boardTheme === 'white'
                    ? 'bg-white border-slate-300 text-slate-900 hover:border-sky-500'
                    : 'bg-[#1e293b] border-slate-600 text-slate-200 hover:border-slate-400'
            }`}
            title="Cycle Board Design: Blackboard (Green / Navy / Slate) or Whiteboard"
          >
            <span
              className={`w-2.5 h-2.5 rounded-full border shrink-0 ${
                boardTheme === 'white' ? 'border-slate-400' : 'border-white/40'
              }`}
              style={{ backgroundColor: themePalette.wsBg }}
            />
            <span>Board: {themePalette.label}</span>
          </button>
        </div>
        )}

        {/* Row 2: Audio, Voice Speed, Optics Style, Playback, Active Tool & Border/Box Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 min-h-[30px]">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1 whitespace-nowrap">
              <span className="text-slate-400">Lang:</span>
              <select
                value={speechLang}
                onChange={e => {
                  setSpeechLang(e.target.value);
                  setSelectedVoiceName('');
                }}
                className="bg-[#0f172a] border border-slate-700 text-slate-200 text-[10px] rounded px-1.5 py-0.5 outline-none"
              >
                {LANGUAGES.map(l => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1 whitespace-nowrap">
              <span className="text-slate-400">Voice:</span>
              <select
                value={selectedVoiceName}
                onChange={e => setSelectedVoiceName(e.target.value)}
                className="bg-[#0f172a] border border-slate-700 text-slate-200 text-[10px] rounded px-1.5 py-0.5 max-w-[90px] outline-none"
              >
                <option value="">Auto</option>
                {filteredVoices.map(v => (
                  <option key={v.name} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5 whitespace-nowrap" title="Voiceover speaking speed">
              <span className="text-slate-400">Spd:</span>
              <input
                type="range"
                min={0.5}
                max={1.5}
                step={0.05}
                value={speechRate}
                onChange={e => setSpeechRate(parseFloat(e.target.value) || 0.95)}
                className="studio-slider w-20 accent-emerald-400"
              />
              <span className="font-mono tabular-nums text-emerald-300 text-[10px] font-bold w-8 text-right">
                {speechRate.toFixed(2)}×
              </span>
            </label>

            <label className={`flex items-center gap-1 whitespace-nowrap ${isLocked ? 'opacity-45' : ''}`}>
              <span className="text-slate-400">Style:</span>
              <select
                value={laserStyle}
                disabled={isLocked}
                onChange={e => setLaserStyle(e.target.value as LaserRenderStyle)}
                className="bg-[#0f172a] border border-slate-700 text-slate-200 text-[10px] rounded px-1.5 py-0.5 outline-none disabled:cursor-not-allowed"
              >
                <option value="arrow">Short Arrows</option>
                <option value="glow">Glow Line</option>
                <option value="dots">Dotted Pulses</option>
                <option value="double">Double Beam</option>
              </select>
            </label>

            <div className={`flex items-center gap-1 whitespace-nowrap ${isLocked ? 'opacity-45' : ''}`}>
              <input
                type="color"
                value={laserColor}
                disabled={isLocked}
                onChange={e => setLaserColor(e.target.value)}
                className="w-5 h-5 bg-transparent border-0 cursor-pointer disabled:cursor-not-allowed p-0"
                title={isLocked ? 'Locked — unlock to change laser color' : 'Custom Laser / Ink / Shape Color'}
              />
              <div className="hidden xl:flex items-center gap-0.5">
                {DEFAULT_COLORS.map(c => (
                  <button
                    key={c}
                    disabled={isLocked}
                    onClick={() => setLaserColor(c)}
                    className={`w-3 h-3 rounded-full border disabled:cursor-not-allowed ${
                      laserColor.toLowerCase() === c ? 'border-white scale-110' : 'border-slate-700'
                    }`}
                    style={{ backgroundColor: c }}
                    title={`Color ${c}`}
                  />
                ))}
              </div>
            </div>

            {/* Playback & Step Scrubber */}
            <div className="flex items-center gap-1 bg-[#0b0f19] border border-[#1e293b] px-1.5 py-0.5 rounded-md shrink-0">
              <button
                onClick={() => jumpToStep(activeStepIdx - 1)}
                className="p-1 rounded bg-[#1e293b] hover:bg-sky-600 border border-slate-700 text-slate-100"
                title="Previous Step (Left Arrow)"
              >
                <SkipBack className="w-3 h-3" />
              </button>
              <button
                onClick={handleTogglePlay}
                className="p-1 rounded bg-[#1e293b] hover:bg-sky-600 border border-slate-700 text-slate-100"
                title="Play / Pause (Space)"
              >
                {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
              <button
                onClick={() => jumpToStep(activeStepIdx + 1)}
                className="p-1 rounded bg-[#1e293b] hover:bg-sky-600 border border-slate-700 text-slate-100"
                title="Next Step (Right Arrow)"
              >
                <SkipForward className="w-3 h-3" />
              </button>

              {!isPlaying && startBreakSecs > 0 && (
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 font-mono tabular-nums text-[10px] font-bold whitespace-nowrap cursor-pointer transition"
                  title="1-minute break before video starts — click here or Play to start immediately, or click Record to start recording from Step 1"
                >
                  Wait {startBreakSecs}s · Start
                </button>
              )}

              <span className="text-sky-300 font-mono tabular-nums font-bold px-1.5 whitespace-nowrap">
                Step {activeStepIdx + 1}/{steps.length}
              </span>
            </div>

            {/* Always-Visible Quick Text Size & All-Stages Fixer + Quick Target Step Size */}
            <div className="flex items-center gap-1 bg-[#0b0f19] border border-[#1e293b] px-1.5 py-0.5 rounded-md shrink-0">
              <span className="text-amber-300/90 font-semibold">Text:</span>
              <button
                type="button"
                onClick={() => handleNudgeGlobalFont(-1)}
                className="px-1.5 py-0.5 rounded bg-[#1e293b] hover:bg-slate-700 border border-slate-700 text-amber-200 font-bold text-[10px] leading-none cursor-pointer"
                title="Decrease global text size (-1px)"
              >
                A-
              </button>
              <span className="font-mono tabular-nums text-amber-200 font-bold px-0.5 text-[10px]">
                {stepFontSize}px
              </span>
              <button
                type="button"
                onClick={() => handleNudgeGlobalFont(1)}
                className="px-1.5 py-0.5 rounded bg-[#1e293b] hover:bg-slate-700 border border-slate-700 text-amber-200 font-bold text-[10px] leading-none cursor-pointer"
                title="Increase global text size (+1px)"
              >
                A+
              </button>
              <button
                type="button"
                onClick={() => applyGlobalFontSizeToAllSteps(stepFontSize)}
                className={`px-1.5 py-0.5 rounded border text-[10px] font-bold leading-none cursor-pointer transition ${
                  customFontStepCount > 0
                    ? 'bg-amber-600 hover:bg-amber-500 border-amber-400 text-white'
                    : 'bg-slate-800 hover:bg-amber-700/80 border-amber-500/40 text-amber-200'
                }`}
                title={`Fix ${stepFontSize}px uniformly across ALL steps & stages (Main Board, 2nd Screen & Recorder)`}
              >
                {customFontStepCount > 0 ? `Fix All (${customFontStepCount})` : 'Fix All'}
              </button>
            </div>

            {/* Compact Active Tool Indicator (Click to switch off active tool) */}
            <button
              type="button"
              onClick={() => {
                if (!isLocked && activeTool !== 'none') selectTool('none');
              }}
              disabled={isLocked || activeTool === 'none'}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap shrink-0 transition ${
                !isLocked && activeTool !== 'none'
                  ? 'bg-sky-950/60 border-sky-500/60 text-sky-300 hover:bg-rose-950/70 hover:border-rose-400/70 hover:text-rose-200 cursor-pointer'
                  : 'bg-[#0b1220] border-slate-700/80 text-slate-400 cursor-default'
              }`}
              title={
                isLocked
                  ? 'Controls locked — Diagram size & handleless drag remain active'
                  : activeTool !== 'none'
                    ? 'Click or press Esc to switch off active tool · Shortcuts: [Space] Play/Pause · [P] Present Clean · [L] Lock · [Ctrl+Z] Undo'
                    : 'No active drawing/pointer tool · Shortcuts: [Space] Play/Pause · [P] Present Clean · [L] Lock · [Ctrl+Z] Undo'
              }
            >
              Tool: {isLocked ? 'Locked' : activeToolShortName}{!isLocked && activeTool !== 'none' ? ' ×' : ''}
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => {
                if (!isLocked) setShowNeonBoxes(b => !b);
              }}
              disabled={isLocked}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap transition ${
                showNeonBoxes
                  ? 'bg-cyan-700 border-cyan-400 text-white disabled:opacity-45'
                  : 'bg-[#1e293b] border-slate-700 text-slate-300 hover:border-cyan-400 disabled:opacity-35 disabled:hover:border-slate-700'
              } disabled:cursor-not-allowed`}
              title={isLocked ? 'Locked — unlock to toggle Neon Boxes' : 'Toggle Neon Rectangular Boxes on Given, Formula & Answer Steps'}
            >
              <BoxSelect className="w-3 h-3" />
              <span>Boxes</span>
            </button>

            <button
              onClick={() => {
                if (!isLocked) {
                  setShowQuestionBox(q => {
                    const next = !q;
                    showToast(next ? 'Q-Card Banner Shown' : 'Q-Card Banner Hidden');
                    return next;
                  });
                }
              }}
              disabled={isLocked}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap transition ${
                showQuestionBox
                  ? 'bg-teal-700 border-teal-400 text-white disabled:opacity-45'
                  : 'bg-[#1e293b] border-slate-700 text-slate-300 hover:border-teal-400 disabled:opacity-35 disabled:hover:border-slate-700'
              } disabled:cursor-not-allowed`}
              title={isLocked ? 'Locked — unlock to toggle Q-Card Banner' : 'Show/Hide Glowing Question Card Banner on Studio & 2nd-Screen Stage'}
            >
              <MessageSquareQuote className="w-3 h-3" />
              <span>Q-Card</span>
            </button>

            <button
              onClick={() => {
                if (!isLocked) {
                  setAutoHideQuestion(a => {
                    const next = !a;
                    showToast(
                      next
                        ? 'Question Auto-Hide ON (dissolves after reading to save space)'
                        : 'Question Pinned Open (stays visible throughout)'
                    );
                    return next;
                  });
                }
              }}
              disabled={isLocked}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap transition ${
                autoHideQuestion
                  ? 'bg-amber-600/90 border-amber-400 text-white disabled:opacity-45'
                  : 'bg-[#1e293b] border-slate-700 text-slate-300 hover:border-amber-400 disabled:opacity-35'
              } disabled:cursor-not-allowed`}
              title={
                isLocked
                  ? 'Locked — unlock to toggle Question Auto-Hide'
                  : 'Toggle Auto-Hide Question (dissolves after reading steps vs stays pinned open)'
              }
            >
              {autoHideQuestion ? 'Q: Auto' : 'Q: Open'}
            </button>

            <button
              onClick={() => {
                if (!isLocked) {
                  setAutoFlowColumns(prev => {
                    const next = !prev;
                    showToast(
                      next
                        ? 'Auto-Flow ON — fills Col 1 completely before flowing'
                        : 'Manual Columns ON — uses per-step Part 1 / Part 2 assignment'
                    );
                    return next;
                  });
                }
              }}
              disabled={isLocked}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap transition ${
                autoFlowColumns
                  ? 'bg-indigo-600 border-indigo-400 text-white disabled:opacity-45'
                  : 'bg-[#1e293b] border-slate-700 text-slate-300 hover:border-indigo-400 disabled:opacity-35 disabled:hover:border-slate-700'
              } disabled:cursor-not-allowed`}
              title={
                isLocked
                  ? 'Locked — unlock to toggle Auto-Flow Columns'
                  : 'Toggle Boundary-Guarded Auto-Flow Columns'
              }
            >
              <LayoutPanelLeft className="w-3 h-3" />
              <span>Auto-Flow</span>
            </button>

            <button
              onClick={() => {
                if (!isLocked) {
                  setOverflowMode(prev => {
                    const next: OverflowMode =
                      prev === 'conveyor' ? 'scroll' : prev === 'scroll' ? 'col3' : 'conveyor';
                    showToast(
                      next === 'conveyor'
                        ? 'Overflow: Shift Col 2 → Col 1 (keeps order & 2 text cols)'
                        : next === 'scroll'
                          ? 'Overflow: Auto-Scroll Col 2 only after full'
                          : 'Overflow: Open 3rd Column by reducing Animation'
                    );
                    return next;
                  });
                }
              }}
              disabled={isLocked}
              className="px-2 py-0.5 rounded border border-violet-500/50 bg-[#1e293b] hover:border-violet-400 text-violet-200 text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap transition disabled:opacity-45 disabled:cursor-not-allowed"
              title={
                isLocked
                  ? 'Locked — unlock to switch overflow behavior'
                  : 'Cycle how steps behave after Col 2 fills: Shift 2→1 / Auto-Scroll / 3rd Col'
              }
            >
              <span>
                {overflowMode === 'conveyor'
                  ? 'Shift 2→1'
                  : overflowMode === 'scroll'
                    ? 'Auto-Scroll'
                    : '3rd Col'}
              </span>
            </button>

            <button
              onClick={() => {
                if (!isLocked) {
                  const nextPreset: '38-38-24' | '35-35-30' | '40-40-20' =
                    colRatioPreset === '38-38-24'
                      ? '35-35-30'
                      : colRatioPreset === '35-35-30'
                        ? '40-40-20'
                        : '38-38-24';
                  setColRatioPreset(nextPreset);
                  hasManualColWidthsRef.current = false;
                  const wsW = workspaceRef.current?.clientWidth || 1000;
                  const avail = Math.max(240, wsW - 22);
                  const w = Math.floor(avail * getRatioFraction(nextPreset));
                  setCol1Width(w);
                  setCol2Width(w);
                  setIsDiagramFull(false);
                  showToast(`Column Ratio: ${nextPreset.replace(/-/g, '% / ')}%`);
                }
              }}
              disabled={isLocked}
              className="px-2 py-0.5 rounded border border-slate-700 bg-[#1e293b] hover:border-sky-400 text-slate-200 text-[10px] font-mono font-semibold whitespace-nowrap transition disabled:opacity-45 disabled:cursor-not-allowed"
              title={
                isLocked
                  ? 'Locked — unlock to switch column ratio preset'
                  : 'Cycle Column Ratio (38/38/24 · 35/35/30 · 40/40/20)'
              }
            >
              {colRatioPreset.replace(/-/g, '·')}
            </button>

            <span
              className="px-1.5 py-0.5 rounded bg-[#0b1220] border border-slate-700/80 text-[10px] font-mono tabular-nums text-sky-300 whitespace-nowrap shrink-0"
              title="Live column widths in pixels (zero workspace overhead; updates dynamically as you drag dividers)"
            >
              C1:{Math.round(col1Width)}·C2:{Math.round(col2Width)}
              {effectiveCol3Width > 0 ? `·C3:${Math.round(effectiveCol3Width)}` : ''}px
            </span>

            <button
              onClick={() => {
                if (!isLocked) setShowStepNumbers(n => !n);
              }}
              disabled={isLocked}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap transition ${
                showStepNumbers
                  ? 'bg-sky-600 border-sky-400 text-white disabled:opacity-45'
                  : 'bg-[#1e293b] border-slate-700 text-slate-300 hover:border-sky-400 disabled:opacity-35 disabled:hover:border-slate-700'
              } disabled:cursor-not-allowed`}
              title={isLocked ? 'Locked — unlock to toggle Step Numbers' : 'Show/Hide Step Numbers (hidden by default)'}
            >
              <Hash className="w-3 h-3" />
              <span>Steps</span>
            </button>

            <button
              onClick={() => {
                if (!isLocked) setShowMarginTimers(m => !m);
              }}
              disabled={isLocked}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap transition ${
                showMarginTimers
                  ? 'bg-sky-600 border-sky-400 text-white disabled:opacity-45'
                  : 'bg-[#1e293b] border-slate-700 text-slate-300 hover:border-sky-400 disabled:opacity-35 disabled:hover:border-slate-700'
              } disabled:cursor-not-allowed`}
              title={isLocked ? 'Locked — unlock to toggle Margin Timers' : 'Show/Hide Margin Step Durations'}
            >
              <Clock className="w-3 h-3" />
              <span>Margins</span>
            </button>

            <button
              onClick={() => {
                setIsVoiceoverEnabled(v => {
                  const next = !v;
                  if (!next) {
                    isSpeakingStepRef.current = false;
                    stopSpeaking();
                  } else lastSpokenStepIdxRef.current = -1;
                  return next;
                });
              }}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap transition ${
                isVoiceoverEnabled
                  ? 'bg-emerald-600 border-emerald-400 text-white'
                  : 'bg-[#1e293b] border-slate-700 text-slate-300 hover:border-sky-400'
              }`}
              title="Toggle Automatic Step-by-Step Voiceover"
            >
              {isVoiceoverEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
              <span>Voiceover</span>
            </button>

            <button
              onClick={() => {
                if (!isLocked) setShowFigHud(h => !h);
              }}
              disabled={isLocked}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap transition ${
                showFigHud
                  ? 'bg-sky-600 border-sky-400 text-white disabled:opacity-45'
                  : 'bg-[#1e293b] border-slate-700 text-slate-300 hover:border-sky-400 disabled:opacity-35 disabled:hover:border-slate-700'
              } disabled:cursor-not-allowed`}
              title={isLocked ? 'Locked — unlock to toggle Corner HUD' : 'Toggle Corner Step HUD on Diagram'}
            >
              HUD
            </button>

            <button
              onClick={() => {
                if (!isLocked) handleToggleDiagramFull();
              }}
              disabled={isLocked}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap transition ${
                isDiagramFull
                  ? 'bg-sky-600 border-sky-400 text-white disabled:opacity-45'
                  : 'bg-[#1e293b] border-slate-700 text-slate-300 hover:border-sky-400 disabled:opacity-35 disabled:hover:border-slate-700'
              } disabled:cursor-not-allowed`}
              title={isLocked ? 'Locked — unlock to switch Split / Full Diagram layout' : 'Toggle Full Diagram / Split Text View'}
            >
              <LayoutPanelLeft className="w-3 h-3" />
              <span>{isDiagramFull ? 'Split' : 'Diagram'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSlidersBar(s => !s)}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap transition ${
                showSlidersBar
                  ? 'bg-sky-700/80 border-sky-400 text-white'
                  : 'bg-[#1e293b] border-slate-700 text-sky-200 hover:border-sky-400'
              }`}
              title={showSlidersBar ? 'Hide sliders bar for a larger visualizer board' : 'Show size, speed, hold & board sliders'}
            >
              <span>{showSlidersBar ? 'Sliders ▾' : 'Sliders ▸'}</span>
            </button>

            <span className="font-mono tabular-nums text-[11px] font-bold text-emerald-400 min-w-[48px] text-right">
              {formatClock(currentTime)}
            </span>
          </div>
        </div>
      </footer>

      {/* ==========================================
          MODALS
         ========================================== */}
      <GraphicsLoaderModal
        isOpen={isGraphicsModalOpen}
        onClose={() => setIsGraphicsModalOpen(false)}
        presets={BUILT_IN_PRESETS}
        currentPresetId={currentPresetId}
        currentTitle={title}
        currentSteps={steps}
        currentBoardTheme={boardTheme}
        currentFontStyle={presetFontStyle}
        currentStepFontSize={stepFontSize}
        currentAutoHideQuestion={autoHideQuestion}
        drawScript={drawScript}
        onSelectPreset={handleSelectPreset}
        onApplyScript={script => {
          if (isCollaborator) return;
          setDrawScript(script);
          showToast('Updated diagram script (auto-saved)');
        }}
        userRole={isCollaborator ? 'collaborator' : 'owner'}
      />

      <StepsManagerModal
        isOpen={isStepsModalOpen}
        onClose={() => setIsStepsModalOpen(false)}
        steps={steps}
        onChangeSteps={next => setSteps(next)}
        globalFontSize={stepFontSize}
      />

      <GuideModal
        isOpen={isGuideModalOpen}
        onClose={() => setIsGuideModalOpen(false)}
        isCollaborator={isCollaborator}
      />

      {/* Password Permission & Studio Lock Modal */}
      {isLockModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsLockModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#0f172a] border border-slate-700 rounded-xl shadow-2xl overflow-hidden text-slate-200"
            onClick={e => e.stopPropagation()}
          >
            <div className="bg-[#111827] border-b border-slate-800 px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {isLocked ? (
                  <Lock className="w-4 h-4 text-amber-400" />
                ) : (
                  <Unlock className="w-4 h-4 text-emerald-400" />
                )}
                <h2 className="text-sm font-bold text-white">
                  {isLocked ? 'Unlock Studio Modifications' : 'Studio Lock & Password Settings'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsLockModalOpen(false)}
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isLocked ? (
              <form
                onSubmit={e => {
                  e.preventDefault();
                  if (lockInputPass === lockPassword) {
                    setIsLocked(false);
                    setIsLockModalOpen(false);
                    setLockInputPass('');
                    setLockModalError(null);
                    showToast('Studio unlocked — all designs & controls permitted');
                  } else {
                    setLockModalError('Incorrect password — modifications remain locked.');
                  }
                }}
                className="p-4 flex flex-col gap-3"
              >
                <p className="text-xs text-slate-300 leading-relaxed">
                  All layout, text wording, presets, styles, and drawing tools are currently locked. While locked, you can still freely adjust text size (global, Fix All stages, or individual steps), animation size (slider or mouse wheel), drag the animation figure without handles or borders, play steps, and record clean videos.
                </p>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold text-slate-300">Enter Password to Permit Modifications</span>
                  <input
                    type="password"
                    autoFocus
                    value={lockInputPass}
                    onChange={e => {
                      setLockInputPass(e.target.value);
                      if (lockModalError) setLockModalError(null);
                    }}
                    placeholder="Password"
                    className="w-full bg-[#0b1220] border border-slate-700 focus:border-amber-400 rounded-lg px-3 py-2 text-sm text-white outline-none"
                  />
                </label>
                {lockModalError && (
                  <div className="text-xs font-medium text-rose-300 bg-rose-950/60 border border-rose-500/50 rounded-md px-2.5 py-1.5">
                    {lockModalError}
                  </div>
                )}
                {!hasCustomLockPassword && (
                  <div className="text-[11px] text-amber-200/90 bg-amber-950/40 border border-amber-500/40 rounded-md px-2.5 py-1.5">
                    Starter password: <span className="font-mono font-bold text-amber-300">1234</span> (you can set your own password right after unlocking)
                  </div>
                )}
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsLockModalOpen(false)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
                  >
                    Keep Locked
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white flex items-center gap-1.5"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Unlock Editing</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-4 flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Lock all editing, design sliders, layout dividers, and drawing tools before presenting or recording. Animation resizing &amp; handleless dragging stay enabled.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      finalizeActiveSession(activeTool);
                      setActiveTool('none');
                      setSelectedRayGroupId(null);
                      setHoveredRayHandle(null);
                      setSnapTarget(null);
                      setIsLocked(true);
                      setIsLockModalOpen(false);
                      showToast('Everything locked — password required to modify');
                    }}
                    className="w-full px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Lock Everything Now</span>
                  </button>
                </div>

                <form
                  onSubmit={e => {
                    e.preventDefault();
                    const trimmed = lockNewPass.trim();
                    if (trimmed.length < 3) {
                      setLockModalError('Password must be at least 3 characters.');
                      return;
                    }
                    if (lockNewPass !== lockConfirmPass) {
                      setLockModalError('New password and confirmation do not match.');
                      return;
                    }
                    setLockPassword(lockNewPass);
                    setHasCustomLockPassword(true);
                    try {
                      localStorage.setItem(LOCK_PASSWORD_STORAGE_KEY, lockNewPass);
                    } catch {
                      // ignore storage restriction
                    }
                    setLockNewPass('');
                    setLockConfirmPass('');
                    setLockModalError(null);
                    finalizeActiveSession(activeTool);
                    setActiveTool('none');
                    setSelectedRayGroupId(null);
                    setHoveredRayHandle(null);
                    setSnapTarget(null);
                    setIsLocked(true);
                    setIsLockModalOpen(false);
                    showToast('Custom password saved & studio locked');
                  }}
                  className="border-t border-slate-800 pt-3 flex flex-col gap-2.5"
                >
                  <div className="text-xs font-bold text-slate-200">Set / Change Lock Password</div>
                  <input
                    type="password"
                    value={lockNewPass}
                    onChange={e => {
                      setLockNewPass(e.target.value);
                      if (lockModalError) setLockModalError(null);
                    }}
                    placeholder="New password (min 3 chars)"
                    className="w-full bg-[#0b1220] border border-slate-700 focus:border-sky-400 rounded-lg px-3 py-1.5 text-xs text-white outline-none"
                  />
                  <input
                    type="password"
                    value={lockConfirmPass}
                    onChange={e => {
                      setLockConfirmPass(e.target.value);
                      if (lockModalError) setLockModalError(null);
                    }}
                    placeholder="Confirm new password"
                    className="w-full bg-[#0b1220] border border-slate-700 focus:border-sky-400 rounded-lg px-3 py-1.5 text-xs text-white outline-none"
                  />
                  {lockModalError && (
                    <div className="text-xs font-medium text-rose-300 bg-rose-950/60 border border-rose-500/50 rounded-md px-2.5 py-1.5">
                      {lockModalError}
                    </div>
                  )}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsLockModalOpen(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white"
                    >
                      Save Password &amp; Lock Everything
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
