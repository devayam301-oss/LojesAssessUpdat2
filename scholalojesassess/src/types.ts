/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type StepBoxStyle = 'auto' | 'none' | 'cyan' | 'amber' | 'emerald';

export type OverflowMode = 'conveyor' | 'scroll' | 'col3';

export type PresetFontStyle = 'sans' | 'kalam';

export type BoardTheme = 'green' | 'navy' | 'slate' | 'white';

export type BoxColorPreset = 'auto' | 'cyan' | 'amber' | 'emerald' | 'violet' | 'rose' | 'chalk';
export type FloatColorPreset = 'board' | 'cyan' | 'amber' | 'emerald' | 'violet' | 'rose';

export interface BoardAppearanceConfig {
  boxFillOpacity: number; // 0..100 (0 = transparent inside, crisp border only)
  boxColor: BoxColorPreset;
  floatOpacity: number; // 0..100 (45 = semi-transparent showing board)
  floatBorder: boolean;
  floatColor: FloatColorPreset;
}

export const DEFAULT_BOARD_APPEARANCE: BoardAppearanceConfig = {
  boxFillOpacity: 0,
  boxColor: 'auto',
  floatOpacity: 45,
  floatBorder: true,
  floatColor: 'board'
};

export type StepAnimLayerMode = 'add' | 'fresh' | 'stepOnly';

export interface StepItem {
  id: string;
  holdSecs: number;
  stepSpeed?: number; // Per-step live presentation speed multiplier (0.25 - 3.0)
  text: string;
  narration?: string; // Conversational teacher speech (spoken aloud)
  col: 'col1' | 'col2' | 'col3';
  highlightColor?: string; // Yellow, green, cyan, pink, orange, or none
  boxStyle?: StepBoxStyle; // Neon rectangular callout box style
  customColor?: string; // Custom stage/step text color e.g. '#fbbf24', '#38bdf8'
  customFontSize?: number; // Custom stage/step font size in px e.g. 18, 20
  pinned?: boolean; // Pinned steps remain anchored at top of Col 1 even when older steps shift away
  isSimplification?: boolean; // Substitution/cancellation work shown in a dropdown curtain while active, then lifted once solved
  isCallout?: boolean; // Floating ephemeral callout box overlaid beside previous permanent step, disappears after its group completes
  calloutGroup?: string; // Empty = 1-step Solo Callout; shared group ID = steps accumulate cumulatively inside one Floating Callout box
  questionHighlight?: string; // Optional substring highlighted inside the Question statement while this step is active
  revealAfterPhrase?: string; // Optional spoken phrase in narration (or delay like '4s') after which this step's board text appears
  visualNote?: string; // Optional diagram/animation cue from Lesson Script Builder
  animJson?: string; // Standalone duration-independent per-step animation JSON (uses normalized 0..1 progress) or step JS
  animLayerMode?: StepAnimLayerMode; // 'add' layers on prior steps, 'fresh' resets canvas from this step, 'stepOnly' shows only while active
  animStepIndex?: number; // Preserved original step index for legacy drawScript mapping when steps are duplicated/deleted
}

export interface ComputedStep extends StepItem {
  startTime: number;
  endTime: number;
}

export interface ProblemPreset {
  id: string;
  title: string;
  fontStyle?: PresetFontStyle;
  boardTheme?: BoardTheme;
  stepFontSize?: number;
  autoHideQuestion?: boolean;
  steps: StepItem[];
  drawScript: string;
}

export interface PlacedShape {
  id: string;
  type: 'circle' | 'rectangle' | 'triangle' | 'sector' | 'arc' | 'cylinder';
  x: number;
  y: number;
  radius: number;
  width: number;
  height: number;
  angle: number; // for sector / arc in degrees
  rotation: number;
  flipH?: boolean;
  isSolid: boolean; // hollow outline vs filled solid
  color: string;
  fillOpacity: number;
}

export type LineStyle = 'solid' | 'dotted' | 'moving_dotted';

export type LaserRenderStyle = 'arrow' | 'glow' | 'dots' | 'double';

export type StudioToolId =
  | 'none'
  | 'pointer'
  | 'point'
  | 'laserBeam'
  | 'laserDotted'
  | 'laserChain'
  | 'converge'
  | 'diverge'
  | 'arrow1'
  | 'arrow2'
  | 'magnifier'
  | 'ruler'
  | 'sonar'
  | 'spotlight'
  | 'disappearing'
  | 'pen'
  | 'labelText'
  | 'shape_circle'
  | 'shape_sector'
  | 'shape_rectangle'
  | 'shape_triangle'
  | 'shape_arc';

export interface LaserRayGroup {
  id: string;
  mode: 'converge' | 'diverge' | 'beam' | 'dotted' | 'chain' | 'arrow';
  origin: { x: number; y: number }; // focal point or source
  points: { x: number; y: number }[];
  color: string;
  opacity?: number;
  lineStyle?: LineStyle;
  renderStyle?: LaserRenderStyle;
  linkedStepIdx?: number | null; // null/undefined = visible on all steps; number = visible only on that step
}

export interface DisappearingStroke {
  id?: string;
  points: { x: number; y: number; time: number }[];
  color: string;
  opacity?: number;
  isFade?: boolean;
}

export interface SonarPing {
  id: string;
  x: number;
  y: number;
  startTime: number;
  color: string;
}

export interface RulerMeasurement {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color?: string;
}

export interface PlacedPoint {
  id: string;
  x: number;
  y: number;
  label: string; // e.g. 'O', 'A', 'B', 'C', 'D'
  color?: string;
}

export interface LaserArrow {
  id: string;
  type: 'single_short' | 'single_long' | 'double' | 'segment';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color?: string;
  opacity?: number;
  lineStyle?: LineStyle;
  renderStyle?: LaserRenderStyle;
  label?: string;
}

export interface CanvasTextLabel {
  id: string;
  x: number;
  y: number;
  text: string;
  color?: string;
  fontSize?: number;
}

export interface SegmentCut {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color?: string;
  opacity?: number;
  lineStyle?: LineStyle;
  label?: string;
}

export type UndoAction =
  | { type: 'shape'; id: string }
  | { type: 'point'; id: string }
  | { type: 'arrow'; id: string }
  | { type: 'ray'; id: string }
  | { type: 'ruler'; id: string }
  | { type: 'sonar'; id: string }
  | { type: 'label'; id: string }
  | { type: 'stroke'; id: string }
  | { type: 'segment_cut'; id: string }
  | { type: 'delete_step'; step: StepItem; index: number };

export interface QCardRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StageSyncSnapshot {
  type: 'STATE_SYNC';
  timestamp: number;
  title: string;
  steps: StepItem[];
  drawScript: string;
  activeStepIdx: number;
  activeStepTextRevealed?: boolean;
  stepProgress: number;
  currentTime: number;
  isPlaying: boolean;
  isRecording?: boolean;
  globalAnimSpeed: number;
  textFocusZoom: number;
  stepFontSize?: number;
  srcWsWidth?: number;
  srcWsHeight?: number;
  col1Ratio: number;
  col2Ratio: number;
  col3Ratio?: number;
  autoFlowColumns?: boolean;
  overflowMode?: OverflowMode;
  resolvedStepCols?: ('col1' | 'col2' | 'col3' | 'pinned' | 'callout' | 'hidden')[];
  figZoom: number;
  figPanRatio: { x: number; y: number };
  showGrid: boolean;
  showMarginTimers: boolean;
  showStepNumbers?: boolean;
  showNeonBoxes: boolean;
  showQuestionBox: boolean;
  autoHideQuestion?: boolean;
  presetFontStyle?: PresetFontStyle;
  boardTheme?: BoardTheme;
  boardAppearance?: BoardAppearanceConfig;
  calloutPosRatio?: { x: number; y: number } | null;
  calloutScale?: number;
  qCardRect?: QCardRect;
  qCardFontSize?: number;
  showFigHud: boolean;
  activeTool: StudioToolId;
  laserColor: string;
  laserStyle: LaserRenderStyle;
  showLaserDot: boolean;
  fireContinuousRays: boolean;
  spotlightRadiusRatio: number;
  mousePosNorm: { x: number; y: number };
  shapeConfig: {
    radius: number;
    width: number;
    height: number;
    angle: number;
    rotation: number;
    flipH: boolean;
    isSolid: boolean;
  };
  // Normalized 0..1 coordinates relative to workspace width & height
  placedShapes: PlacedShape[];
  placedPoints: PlacedPoint[];
  laserRays: LaserRayGroup[];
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
  textLabels: CanvasTextLabel[];
}

export type AssessmentMediaMode = 'text' | 'image' | 'animation';

export type AssessmentOptionId = 'A' | 'B' | 'C' | 'D';

export interface AssessmentOption {
  id: AssessmentOptionId;
  mode: AssessmentMediaMode;
  text: string;
  imageDataUrl?: string;
  drawScript?: string;
}

export interface AssessmentQuestion {
  id: string;
  questionNumber?: string;
  questionMode: AssessmentMediaMode;
  questionText: string;
  questionImageUrl?: string;
  questionDrawScript?: string;
  options: AssessmentOption[];
  correctOption: AssessmentOptionId | '';
  explanation: string;
  explanationVoice?: string;
  explanationMode?: AssessmentMediaMode;
  explanationImageUrl?: string;
  explanationDrawScript?: string;
  narration?: string;
  thinkSecs: number;
  displayInstructions?: string;
  visualDirections?: string;
}

export interface AssessmentDeck {
  id: string;
  title: string;
  boardTheme: BoardTheme;
  fontStyle: PresetFontStyle;
  questions: AssessmentQuestion[];
  updatedAtMs: number;
}

