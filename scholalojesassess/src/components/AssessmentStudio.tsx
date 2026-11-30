/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileImage,
  FileText,
  FolderPlus,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  Presentation,
  Radio,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import {
  AssessmentDeck,
  AssessmentMediaMode,
  AssessmentOption,
  AssessmentOptionId,
  AssessmentQuestion,
  BoardTheme,
  PresetFontStyle
} from '../types';
import { ASSESSMENT_ANIMATION_TEMPLATES, DEFAULT_ASSESSMENT_DECKS } from '../assessmentPresets';
import { AssessmentMediaCanvas } from './AssessmentMediaCanvas';
import { FormattedMathText } from '../utils/mathRenderer';
import { diagnoseDrawScript } from '../utils/drawScriptUtils';
import { getBoardThemePalette } from '../utils/stepFlowLayout';
import { speakText, stopSpeaking } from '../utils/speechUtils';

const ASSESSMENT_STORAGE_KEY = 'devamath.assessmentDecks.v1';
const THINK_SOLVE_BRIDGE_KEY = 'devamath.thinkSolveBridge.v1';
const OPTION_IDS: AssessmentOptionId[] = ['A', 'B', 'C', 'D'];
type BroadcastPhase = 'question' | 'think' | 'reveal';

interface AssessmentStudioProps {
  boardTheme: BoardTheme;
  fontStyle: PresetFontStyle;
  onChangeBoardTheme?: (theme: BoardTheme) => void;
  onChangeFontStyle?: (style: PresetFontStyle) => void;
}

function createEmptyQuestion(index: number): AssessmentQuestion {
  return {
    id: `aq-${Date.now()}-${index}`,
    questionMode: 'text',
    questionText: '',
    questionImageUrl: '',
    questionDrawScript: '',
    options: OPTION_IDS.map(id => ({
      id,
      mode: 'text',
      text: '',
      imageDataUrl: '',
      drawScript: ''
    })),
    correctOption: 'A',
    explanation: '',
    explanationVoice: '',
    explanationMode: 'text',
    explanationImageUrl: '',
    explanationDrawScript: '',
    narration: '',
    thinkSecs: 15
  };
}

function loadSavedDecks(): AssessmentDeck[] {
  try {
    const raw = localStorage.getItem(ASSESSMENT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const sectorDeck = DEFAULT_ASSESSMENT_DECKS.find(d => d.id === '11-1-1-a-sector-concept');
        const hasSector = parsed.some((d: AssessmentDeck) => d && d.id === '11-1-1-a-sector-concept');
        return !hasSector && sectorDeck ? [sectorDeck, ...parsed] : parsed;
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  return DEFAULT_ASSESSMENT_DECKS;
}

function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function modeBadgeLabel(mode: AssessmentMediaMode): string {
  if (mode === 'image') return 'IMG';
  if (mode === 'animation') return 'ANIM';
  return 'TXT';
}

function normalizeImportedPayload(raw: Record<string, unknown>, fallbackTheme: BoardTheme, fallbackFont: PresetFontStyle, fallbackTitle: string): AssessmentDeck | null {
  if (raw && raw.deck && typeof raw.deck === 'object') {
    const d = raw.deck as AssessmentDeck;
    if (Array.isArray(d.questions) && d.questions.length > 0) {
      return {
        ...d,
        id: `deck-${Date.now()}`,
        updatedAtMs: Date.now()
      };
    }
  }

  if (raw && Array.isArray(raw.questions)) {
    const qs = (raw.questions as Array<Record<string, unknown>>).map((q, idx) => {
      const rawOpts = Array.isArray(q.options) ? (q.options as Array<Record<string, unknown>>) : null;
      const options: AssessmentOption[] = OPTION_IDS.map(id => {
        const matched = rawOpts?.find(o => o.id === id);
        if (matched) {
          return {
            id,
            mode: (['text', 'image', 'animation'].includes(String(matched.mode))
              ? String(matched.mode)
              : 'text') as AssessmentMediaMode,
            text: String(matched.text || ''),
            imageDataUrl: String(matched.imageDataUrl || ''),
            drawScript: String(matched.drawScript || '')
          };
        }
        return {
          id,
          mode: (['text', 'image', 'animation'].includes(String(q[`mode${id}`]))
            ? String(q[`mode${id}`])
            : 'text') as AssessmentMediaMode,
          text: String(q[id] || ''),
          imageDataUrl: String(q[`img${id}`] || ''),
          drawScript: String(q[`script${id}`] || '')
        };
      });
      return {
        id: String(q.id || `aq-${Date.now()}-${idx}`),
        ...(typeof q.questionNumber === 'string' && q.questionNumber.trim()
          ? { questionNumber: q.questionNumber.trim() }
          : {}),
        questionMode: (['text', 'image', 'animation'].includes(String(q.questionMode))
          ? String(q.questionMode)
          : 'text') as AssessmentMediaMode,
        questionText: String(q.questionText ?? q.question ?? ''),
        questionImageUrl: String(q.questionImageUrl || ''),
        questionDrawScript: String(q.questionDrawScript || ''),
        options,
        correctOption: (OPTION_IDS.includes((q.correctOption ?? q.correct) as AssessmentOptionId)
          ? (q.correctOption ?? q.correct)
          : '') as AssessmentOptionId | '',
        explanation: String(q.explanation || ''),
        explanationVoice: String(q.explanationVoice || ''),
        explanationMode: (['text', 'image', 'animation'].includes(String(q.explanationMode))
          ? String(q.explanationMode)
          : 'text') as AssessmentMediaMode,
        explanationImageUrl: String(q.explanationImageUrl || ''),
        explanationDrawScript: String(q.explanationDrawScript || ''),
        narration: String(q.narration ?? q.voice ?? ''),
        thinkSecs: Math.max(3, Math.min(300, Number(q.thinkSecs) || 15)),
        ...(String(q.displayInstructions ?? q.display ?? '').trim()
          ? { displayInstructions: String(q.displayInstructions ?? q.display).trim() }
          : {}),
        ...(String(q.visualDirections ?? q.visual ?? '').trim()
          ? { visualDirections: String(q.visualDirections ?? q.visual).trim() }
          : {})
      };
    });
    return {
      id: `deck-${Date.now()}`,
      title: String(raw.title || fallbackTitle || 'Imported Assessment'),
      boardTheme: fallbackTheme,
      fontStyle: fallbackFont,
      questions: qs.length > 0 ? qs : [createEmptyQuestion(1)],
      updatedAtMs: Date.now()
    };
  }

  if (raw && Array.isArray(raw.items)) {
    const qs = (raw.items as Array<Record<string, unknown>>).map((item, idx) => {
      const mmOpts = Array.isArray(item.multimodalOptions)
        ? (item.multimodalOptions as Array<Record<string, unknown>>)
        : null;
      const flatOpts = Array.isArray(item.options) ? item.options : [];
      const sf = (item.sourceFields || {}) as Record<string, unknown>;
      const rawNum = String(item.num || '').trim();
      const cleanedNum = rawNum.replace(/^QUESTION\s*0*/i, '').trim();
      return {
        id: `aq-${Date.now()}-${idx}`,
        ...(cleanedNum && cleanedNum !== String(idx + 1) ? { questionNumber: cleanedNum } : {}),
        questionMode: (['text', 'image', 'animation'].includes(String(item.questionMode))
          ? String(item.questionMode)
          : 'text') as AssessmentMediaMode,
        questionText: String(item.question || ''),
        questionImageUrl: String(item.questionImageUrl || ''),
        questionDrawScript: String(item.questionDrawScript || ''),
        options: OPTION_IDS.map((id, oIdx) => {
          const mm = mmOpts?.find(o => o.id === id);
          if (mm) {
            return {
              id,
              mode: (['text', 'image', 'animation'].includes(String(mm.mode))
                ? String(mm.mode)
                : 'text') as AssessmentMediaMode,
              text: String(mm.text || ''),
              imageDataUrl: String(mm.imageDataUrl || ''),
              drawScript: String(mm.drawScript || '')
            };
          }
          return {
            id,
            mode: 'text' as AssessmentMediaMode,
            text: String(flatOpts[oIdx] || '')
          };
        }),
        correctOption: (OPTION_IDS.includes(item.correctAnswer as AssessmentOptionId)
          ? item.correctAnswer
          : '') as AssessmentOptionId | '',
        explanation: String(item.explanation || ''),
        explanationVoice: String(item.explanationVoice ?? sf.explanationVoice ?? ''),
        explanationMode: (['text', 'image', 'animation'].includes(String(item.explanationMode ?? sf.explanationMode))
          ? String(item.explanationMode ?? sf.explanationMode)
          : 'text') as AssessmentMediaMode,
        explanationImageUrl: String(item.explanationImageUrl ?? sf.explanationImageUrl ?? ''),
        explanationDrawScript: String(item.explanationDrawScript ?? sf.explanationDrawScript ?? ''),
        narration: String(sf.voiceOver || ''),
        thinkSecs: Math.max(3, Math.min(300, Number(item.think) || 15)),
        ...(String(sf.displayInstructions || '').trim()
          ? { displayInstructions: String(sf.displayInstructions).trim() }
          : {}),
        ...(String(sf.visualDirections || '').trim()
          ? { visualDirections: String(sf.visualDirections).trim() }
          : {})
      };
    });
    return {
      id: `deck-${Date.now()}`,
      title: String(raw.title || fallbackTitle || 'Imported Assessment'),
      boardTheme: fallbackTheme,
      fontStyle: fallbackFont,
      questions: qs.length > 0 ? qs : [createEmptyQuestion(1)],
      updatedAtMs: Date.now()
    };
  }

  return null;
}

interface ParsedDisplayRules {
  optionsImmediate: boolean;
  hideOptions: boolean;
  staggerSecs: number;
  questionSecs: number;
  revealSecs: number;
  manualReveal: boolean;
  speakOptions: boolean;
  hideTimer: boolean;
}

function parseDisplayInstructions(raw?: string): ParsedDisplayRules {
  const s = (raw || '').trim();
  const qMatch = s.match(/(?:question|read)\s*(?:for\s*)?(\d+)\s*s/i);
  const rMatch = s.match(/(?:reveal|answer)\s*(?:for\s*)?(\d+)\s*s/i);
  const stagMatch = s.match(/stagger(?:\s*options)?\s*(?:every\s*)?(\d+(?:\.\d+)?)\s*s/i);
  const stagger = /stagger|one\s*by\s*one|sequential/i.test(s)
    ? Math.max(0.5, Math.min(5, stagMatch ? Number(stagMatch[1]) || 1 : 1))
    : 0;
  return {
    optionsImmediate: /options?\s*(?:immediately|at\s*once|with\s*question|from\s*start)|show\s*a\s*(?:to|[-–])\s*d\s*(?:immediately|together\s*from\s*start)/i.test(s),
    hideOptions: /hide\s*options|no\s*options|oral\s*only|without\s*options/i.test(s),
    staggerSecs: stagger,
    questionSecs: qMatch ? Math.max(2, Math.min(60, Number(qMatch[1]) || 4)) : 4,
    revealSecs: rMatch ? Math.max(3, Math.min(120, Number(rMatch[1]) || 7)) : 7,
    manualReveal: /manual|pause\s*(?:at|on)\s*(?:reveal|answer)|wait\s*for\s*next|do\s*not\s*auto[- ]?advance/i.test(s),
    speakOptions: /(?:speak|read)\s*options/i.test(s),
    hideTimer: /hide\s*timer|no\s*timer/i.test(s)
  };
}

function parseVisualDirections(raw?: string): { revealDiagramOnly: boolean } {
  const s = (raw || '').trim();
  return {
    revealDiagramOnly: /reveal\s*only|only\s*(?:on|at|during)\s*(?:reveal|answer)|solution\s*diagram/i.test(s)
  };
}

export const AssessmentStudio: React.FC<AssessmentStudioProps> = ({
  boardTheme,
  fontStyle,
  onChangeBoardTheme,
  onChangeFontStyle
}) => {
  const [decks, setDecks] = useState<AssessmentDeck[]>(() => loadSavedDecks());
  const [activeDeckId, setActiveDeckId] = useState<string>(() => loadSavedDecks()[0]?.id || 'multimodal-showcase-1');
  const [viewMode, setViewMode] = useState<'present' | 'edit'>('present');
  const [qIdx, setQIdx] = useState<number>(0);

  // Video / Streaming Broadcast Timeline States
  const [phase, setPhase] = useState<BroadcastPhase>('think');
  const [isBroadcasting, setIsBroadcasting] = useState<boolean>(false);
  const [cleanStreamMode, setCleanStreamMode] = useState<boolean>(false);
  const [animPlaying, setAnimPlaying] = useState<boolean>(true);
  const [phaseTimeLeft, setPhaseTimeLeft] = useState<number>(15);
  const [phaseTotalSecs, setPhaseTotalSecs] = useState<number>(15);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(false);
  const [withholdExplanation, setWithholdExplanation] = useState<boolean>(false);
  const [explanationShown, setExplanationShown] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [showScriptStudio, setShowScriptStudio] = useState<boolean>(false);
  const [showThinkSolveModal, setShowThinkSolveModal] = useState<boolean>(false);

  const stageRootRef = useRef<HTMLDivElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const scriptIframeRef = useRef<HTMLIFrameElement | null>(null);
  const thinkSolveIframeRef = useRef<HTMLIFrameElement | null>(null);
  const withholdExplanationRef = useRef<boolean>(false);
  withholdExplanationRef.current = withholdExplanation;

  const activeDeck = useMemo(
    () => decks.find(d => d.id === activeDeckId) || decks[0] || DEFAULT_ASSESSMENT_DECKS[0],
    [decks, activeDeckId]
  );

  const safeQIdx = Math.min(qIdx, Math.max(0, activeDeck.questions.length - 1));
  const activeQuestion: AssessmentQuestion | undefined = activeDeck.questions[safeQIdx];

  // Persist decks automatically to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(ASSESSMENT_STORAGE_KEY, JSON.stringify(decks));
    } catch {
      // ignore storage quota overflow
    }
  }, [decks]);

  const syncDeckToThinkSolveBridge = useCallback((deck: AssessmentDeck) => {
    try {
      localStorage.setItem(THINK_SOLVE_BRIDGE_KEY, JSON.stringify(deck));
    } catch {
      // ignore storage quota overflow
    }
    try {
      thinkSolveIframeRef.current?.contentWindow?.postMessage(
        { type: 'DEVAMATH_LOAD_THINK_SOLVE', payload: deck },
        '*'
      );
    } catch {
      // ignore postMessage errors when iframe is closed
    }
  }, []);

  useEffect(() => {
    syncDeckToThinkSolveBridge(activeDeck);
  }, [activeDeck, syncDeckToThinkSolveBridge]);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(null), 3200);
  }, []);

  // Receive Assessment Deck directly from unified Script Studio iframe
  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      if (ev.data && ev.data.type === 'DEVAMATH_IMPORT_ASSESSMENT' && ev.data.payload) {
        const imported = normalizeImportedPayload(
          ev.data.payload as Record<string, unknown>,
          boardTheme,
          fontStyle,
          'Script Studio Assessment'
        );
        if (imported) {
          setDecks(prev => [imported, ...prev]);
          setActiveDeckId(imported.id);
          setQIdx(0);
          setPhase('question');
          if (!ev.data.keepOpen) {
            setShowScriptStudio(false);
          }
          showNotice(`Loaded "${imported.title}" (${imported.questions.length} Q) from Script Studio`);
        }
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [boardTheme, fontStyle, showNotice]);

  const activeDisplayRules = useMemo(
    () => parseDisplayInstructions(activeQuestion?.displayInstructions),
    [activeQuestion?.displayInstructions]
  );

  const activeVisualRules = useMemo(
    () => parseVisualDirections(activeQuestion?.visualDirections),
    [activeQuestion?.visualDirections]
  );

  // Reset phase timers whenever question or manual phase changes
  const enterPhase = useCallback(
    (nextPhase: BroadcastPhase, question: AssessmentQuestion | undefined) => {
      const rules = parseDisplayInstructions(question?.displayInstructions);
      const think = question?.thinkSecs || 15;
      const secs = nextPhase === 'question' ? rules.questionSecs : nextPhase === 'think' ? think : rules.revealSecs;
      setExplanationShown(nextPhase === 'reveal' ? !withholdExplanationRef.current : true);
      setPhase(nextPhase);
      setPhaseTotalSecs(secs);
      setPhaseTimeLeft(secs);
    },
    []
  );

  useEffect(() => {
    if (!isBroadcasting) {
      const think = activeQuestion?.thinkSecs || 15;
      setPhaseTotalSecs(think);
      setPhaseTimeLeft(think);
    }
  }, [activeDeck.id, safeQIdx, activeQuestion?.thinkSecs, isBroadcasting]);

  // Automated Broadcast Timeline: Question -> Think Countdown -> Answer Reveal -> Next Question
  useEffect(() => {
    if (!isBroadcasting || viewMode !== 'present' || !activeQuestion) return;

    const id = window.setInterval(() => {
      setPhaseTimeLeft(prev => {
        if (prev > 1) return prev - 1;

        if (phase === 'question') {
          const think = activeQuestion.thinkSecs || 15;
          setPhase('think');
          setPhaseTotalSecs(think);
          return think;
        }
        if (phase === 'think') {
          const rSecs = activeDisplayRules.revealSecs;
          setExplanationShown(!withholdExplanationRef.current);
          setPhase('reveal');
          setPhaseTotalSecs(rSecs);
          return rSecs;
        }
        // End of reveal phase -> honor manual reveal pause if requested
        if (activeDisplayRules.manualReveal) {
          setIsBroadcasting(false);
          return 0;
        }
        if (safeQIdx < activeDeck.questions.length - 1) {
          const nextIdx = safeQIdx + 1;
          const nextQ = activeDeck.questions[nextIdx];
          const nextRules = parseDisplayInstructions(nextQ?.displayInstructions);
          setQIdx(nextIdx);
          setExplanationShown(true);
          setPhase('question');
          setPhaseTotalSecs(nextRules.questionSecs);
          return nextRules.questionSecs;
        }
        setIsBroadcasting(false);
        return 0;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [isBroadcasting, viewMode, activeQuestion, phase, safeQIdx, activeDeck.questions, activeDisplayRules]);

  // Optional Voice Narration synced to phase transitions
  useEffect(() => {
    if (viewMode !== 'present' || !voiceEnabled || !activeQuestion) return;
    if (phase === 'question') {
      const base = (activeQuestion.narration || activeQuestion.questionText || '').trim();
      const optsText = activeDisplayRules.speakOptions
        ? activeQuestion.options
            .filter(o => o.text.trim())
            .map(o => `Option ${o.id}: ${o.text.trim()}`)
            .join('. ')
        : '';
      const spoken = [base, optsText].filter(Boolean).join('. ');
      if (spoken) speakText(spoken, { lang: 'en-US', rate: 0.98 });
    } else if (phase === 'reveal') {
      const ansPart = activeQuestion.correctOption ? `The correct answer is ${activeQuestion.correctOption}. ` : '';
      const expPart = withholdExplanationRef.current
        ? ''
        : (activeQuestion.explanationVoice || activeQuestion.explanation || '').trim();
      if (ansPart || expPart) speakText(`${ansPart}${expPart}`, { lang: 'en-US', rate: 0.98 });
    }
    return () => stopSpeaking();
  }, [viewMode, voiceEnabled, activeQuestion, phase, activeDisplayRules.speakOptions]);

  const handleRevealWithheldExplanation = useCallback(() => {
    setExplanationShown(true);
    if (voiceEnabled && activeQuestion) {
      const expPart = (activeQuestion.explanationVoice || activeQuestion.explanation || '').trim();
      if (expPart) speakText(expPart, { lang: 'en-US', rate: 0.98 });
    }
  }, [voiceEnabled, activeQuestion]);

  const toggleWithholdExplanation = useCallback(() => {
    const next = !withholdExplanation;
    setWithholdExplanation(next);
    if (!next && phase === 'reveal' && !explanationShown) {
      setExplanationShown(true);
      if (voiceEnabled && activeQuestion) {
        const expPart = (activeQuestion.explanationVoice || activeQuestion.explanation || '').trim();
        if (expPart) speakText(expPart, { lang: 'en-US', rate: 0.98 });
      }
    }
  }, [withholdExplanation, phase, explanationShown, voiceEnabled, activeQuestion]);

  const startBroadcast = () => {
    if (!activeQuestion) return;
    enterPhase('question', activeQuestion);
    setIsBroadcasting(true);
  };

  const updateActiveDeck = useCallback(
    (updater: (deck: AssessmentDeck) => AssessmentDeck) => {
      setDecks(prev =>
        prev.map(d =>
          d.id === activeDeck.id
            ? { ...updater(d), updatedAtMs: Date.now() }
            : d
        )
      );
    },
    [activeDeck.id]
  );

  const updateActiveQuestion = useCallback(
    (updater: (q: AssessmentQuestion) => AssessmentQuestion) => {
      if (!activeQuestion) return;
      updateActiveDeck(deck => ({
        ...deck,
        questions: deck.questions.map((q, idx) => (idx === safeQIdx ? updater(q) : q))
      }));
    },
    [activeQuestion, safeQIdx, updateActiveDeck]
  );

  const updateOption = useCallback(
    (optId: AssessmentOptionId, updater: (opt: AssessmentOption) => AssessmentOption) => {
      updateActiveQuestion(q => ({
        ...q,
        options: q.options.map(o => (o.id === optId ? updater(o) : o))
      }));
    },
    [updateActiveQuestion]
  );

  const handleCreateDeck = () => {
    const newDeck: AssessmentDeck = {
      id: `deck-${Date.now()}`,
      title: `Assessment ${decks.length + 1}`,
      boardTheme,
      fontStyle,
      questions: [createEmptyQuestion(1)],
      updatedAtMs: Date.now()
    };
    setDecks(prev => [newDeck, ...prev]);
    setActiveDeckId(newDeck.id);
    setQIdx(0);
    setPhase('think');
    setIsBroadcasting(false);
    setViewMode('edit');
  };

  const handleDeleteDeck = () => {
    if (decks.length <= 1) {
      showNotice('At least one assessment deck is required.');
      return;
    }
    const remaining = decks.filter(d => d.id !== activeDeck.id);
    setDecks(remaining);
    setActiveDeckId(remaining[0].id);
    setQIdx(0);
  };

  const handleExportJson = () => {
    const payload = {
      type: 'multimodal-assessment',
      version: 1,
      deck: activeDeck
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeDeck.title.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'assessment'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Exported Assessment JSON');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const importedDeck = normalizeImportedPayload(
        parsed,
        boardTheme,
        fontStyle,
        file.name.replace(/\.json$/i, '')
      );
      if (!importedDeck) {
        showNotice('Unrecognized assessment JSON format.');
        return;
      }
      setDecks(prev => [importedDeck, ...prev]);
      setActiveDeckId(importedDeck.id);
      setQIdx(0);
      setPhase('question');
      setIsBroadcasting(false);
      showNotice(`Imported "${importedDeck.title}" (${importedDeck.questions.length} questions)`);
    } catch {
      showNotice('Invalid JSON file.');
    }
  };

  const toggleFullscreen = () => {
    const el = stageRootRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      void el.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      void document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const palette = getBoardThemePalette(boardTheme);
  const isLightBoard = boardTheme === 'white';
  const fontClass = fontStyle === 'sans' ? 'font-standard' : 'font-handwritten';

  const activeDiag = useMemo(
    () =>
      activeQuestion?.questionMode === 'animation'
        ? diagnoseDrawScript(activeQuestion.questionDrawScript || '')
        : null,
    [activeQuestion?.questionMode, activeQuestion?.questionDrawScript]
  );

  const showOptions =
    !activeDisplayRules.hideOptions &&
    (activeDisplayRules.optionsImmediate ? true : phase === 'think' || phase === 'reveal');
  const isRevealPhase = phase === 'reveal';
  const showQuestionVisual = !activeVisualRules.revealDiagramOnly || isRevealPhase;
  const elapsedInPhase = Math.max(0, phaseTotalSecs - phaseTimeLeft);
  const visibleOptionCount =
    !showOptions
      ? 0
      : isRevealPhase || activeDisplayRules.staggerSecs <= 0
        ? 4
        : Math.min(4, Math.floor(elapsedInPhase / activeDisplayRules.staggerSecs) + 1);
  const countdownPct =
    phaseTotalSecs > 0 ? Math.max(0, Math.min(100, (phaseTimeLeft / phaseTotalSecs) * 100)) : 0;

  return (
    <div
      ref={stageRootRef}
      className="flex flex-col w-full h-full min-h-0 overflow-hidden bg-[#090d16] text-slate-100 relative"
    >
      {/* Top Assessment Studio Control Bar (Hidden in Clean Stream mode) */}
      {!cleanStreamMode && (
        <div className="bg-[#0f172a] border-b border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <select
              value={activeDeck.id}
              onChange={e => {
                setActiveDeckId(e.target.value);
                setQIdx(0);
                setIsBroadcasting(false);
                setPhase('think');
              }}
              className="bg-[#090d16] border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-100 max-w-[220px] outline-none focus:border-sky-500"
              title="Switch Assessment Deck"
            >
              {decks.map(d => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.questions.length} Q)
                </option>
              ))}
            </select>

            <input
              type="text"
              value={activeDeck.title}
              onChange={e => updateActiveDeck(d => ({ ...d, title: e.target.value }))}
              className="bg-[#090d16] border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-semibold text-cyan-200 w-44 sm:w-56 outline-none focus:border-cyan-400 select-text"
              placeholder="Assessment Title"
            />

            <button
              type="button"
              onClick={handleCreateDeck}
              className="px-2.5 py-1 rounded-lg bg-emerald-700/90 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
              title="Create a new Assessment Deck"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>

            <button
              type="button"
              onClick={handleDeleteDeck}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-700 text-slate-300 hover:text-white border border-slate-700 transition cursor-pointer"
              title="Delete current Assessment Deck"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {statusNotice && (
              <span className="text-[11px] font-semibold text-emerald-300 bg-emerald-950/60 border border-emerald-700/60 rounded px-2 py-0.5">
                {statusNotice}
              </span>
            )}

            <button
              type="button"
              onClick={() => setShowScriptStudio(true)}
              className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              title="Open unified Script Studio on the Assessment Script tab"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Script Studio</span>
            </button>

            <button
              type="button"
              onClick={() => {
                syncDeckToThinkSolveBridge(activeDeck);
                setIsBroadcasting(false);
                setShowThinkSolveModal(true);
              }}
              className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-600 to-fuchsia-600 hover:from-amber-500 hover:to-fuchsia-500 text-white text-xs font-bold flex items-center gap-1.5 shadow transition cursor-pointer"
              title="Launch Think & Solve Presentation Studio (Part 2 Video Generator) synced with the current deck"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Think &amp; Solve Stage</span>
            </button>

            {/* Broadcast Stage vs Edit Questions */}
            <div className="flex items-center bg-[#090d16] border border-slate-700 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('present')}
                className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  viewMode === 'present'
                    ? 'bg-sky-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Presentation className="w-3.5 h-3.5" />
                <span>Broadcast Stage</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsBroadcasting(false);
                  setViewMode('edit');
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  viewMode === 'edit'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Questions</span>
              </button>
            </div>

            {onChangeBoardTheme && (
              <select
                value={boardTheme}
                onChange={e => onChangeBoardTheme(e.target.value as BoardTheme)}
                className="bg-[#090d16] border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200 outline-none"
                title="Board Theme"
              >
                <option value="slate">Slate Board</option>
                <option value="green">Chalk Green</option>
                <option value="navy">Deep Navy</option>
                <option value="white">Whiteboard</option>
              </select>
            )}

            {onChangeFontStyle && (
              <button
                type="button"
                onClick={() => onChangeFontStyle(fontStyle === 'kalam' ? 'sans' : 'kalam')}
                className="px-2 py-1 rounded-lg bg-[#090d16] border border-slate-700 text-xs text-slate-200 hover:border-sky-500 transition cursor-pointer"
                title="Toggle Handwritten (Kalam) vs Clean Sans font"
              >
                {fontStyle === 'kalam' ? 'Handwritten' : 'Clean Sans'}
              </button>
            )}

            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1 transition cursor-pointer"
              title="Import Assessment JSON"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import</span>
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1 transition cursor-pointer"
              title="Export Assessment JSON"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition cursor-pointer"
              title={isFullscreen ? 'Exit Fullscreen' : 'Present Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}

      {/* Floating subtle exit button when in Clean Broadcast Stream mode */}
      {cleanStreamMode && (
        <div className="absolute top-3 right-3 z-40 opacity-20 hover:opacity-100 transition-opacity flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => (isBroadcasting ? setIsBroadcasting(false) : startBroadcast())}
            className="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            {isBroadcasting ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isBroadcasting ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={() => setCleanStreamMode(false)}
            className="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>Show Controls</span>
          </button>
        </div>
      )}

      {/* Main Content Area */}
      {viewMode === 'present' ? (
        <div
          className={`flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex flex-col gap-4 ${fontClass} ${
            isLightBoard ? 'board-light text-slate-900' : 'text-slate-100'
          }`}
          style={{
            backgroundColor: palette.wsBg,
            backgroundImage: palette.wsRadial
          }}
        >
          {activeQuestion ? (
            <div className="max-w-6xl w-full mx-auto flex-1 flex flex-col gap-4 justify-center">
              {/* Broadcast Header & Phase Indicators */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-3 py-1 rounded-lg text-xs font-bold tracking-wide border ${
                      isLightBoard
                        ? 'bg-sky-100 border-sky-300 text-sky-900'
                        : 'bg-sky-950/75 border-sky-500/50 text-sky-200'
                    }`}
                  >
                    Question {activeQuestion.questionNumber ? `${activeQuestion.questionNumber} (${safeQIdx + 1}/${activeDeck.questions.length})` : `${safeQIdx + 1} / ${activeDeck.questions.length}`}
                  </span>

                  {!cleanStreamMode && (
                    <div className="flex items-center gap-1 bg-slate-950/60 border border-slate-700/70 rounded-lg p-0.5 text-[11px] font-bold">
                      {(['question', 'think', 'reveal'] as BroadcastPhase[]).map(ph => (
                        <button
                          key={ph}
                          type="button"
                          onClick={() => {
                            setIsBroadcasting(false);
                            enterPhase(ph, activeQuestion);
                          }}
                          className={`px-2 py-0.5 rounded capitalize cursor-pointer transition ${
                            phase === ph
                              ? ph === 'reveal'
                                ? 'bg-emerald-600 text-white'
                                : ph === 'think'
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-sky-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {ph === 'question' ? '1. Question' : ph === 'think' ? '2. Think' : '3. Answer'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Live Think Countdown Ring/Pill + Broadcast Playback Controls */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {!activeDisplayRules.hideTimer && (
                    <div
                      className={`flex items-center gap-2 px-3 py-1 rounded-lg border text-xs font-bold ${
                        phase === 'think'
                          ? isLightBoard
                            ? 'bg-amber-100 border-amber-400 text-amber-900'
                            : 'bg-amber-950/70 border-amber-400/70 text-amber-200'
                          : phase === 'reveal'
                            ? isLightBoard
                              ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                              : 'bg-emerald-950/70 border-emerald-400/70 text-emerald-200'
                            : isLightBoard
                              ? 'bg-white/85 border-slate-300 text-slate-800'
                              : 'bg-slate-900/80 border-slate-700 text-slate-200'
                      }`}
                    >
                      <span className="uppercase text-[10px] tracking-wider">
                        {phase === 'question' ? 'Read' : phase === 'think' ? 'Think' : 'Answer'}
                      </span>
                      <span className="font-mono text-sm tabular-nums">{phaseTimeLeft}s</span>
                      <div className="w-16 h-1.5 rounded-full bg-slate-800/70 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 ${
                            phase === 'reveal' ? 'bg-emerald-400' : phase === 'think' ? 'bg-amber-400' : 'bg-sky-400'
                          }`}
                          style={{ width: `${countdownPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {!cleanStreamMode && (
                    <>
                      <button
                        type="button"
                        onClick={() => (isBroadcasting ? setIsBroadcasting(false) : startBroadcast())}
                        className={`px-3 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                          isBroadcasting
                            ? 'bg-rose-600 border-rose-400 text-white'
                            : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400 text-white'
                        }`}
                        title="Auto-play timed Question → Think → Answer Reveal sequence for recording or streaming"
                      >
                        {isBroadcasting ? <Pause className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
                        <span>{isBroadcasting ? 'Pause Auto-Play' : 'Auto-Play Video'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAnimPlaying(p => !p)}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                          isLightBoard
                            ? 'bg-white/80 border-slate-300 text-slate-800'
                            : 'bg-slate-900/80 border-slate-700 text-slate-200 hover:border-sky-500'
                        }`}
                        title="Play/Pause canvas animations"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        <span>{animPlaying ? 'Anim Live' : 'Anim Paused'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (voiceEnabled) {
                            stopSpeaking();
                            setVoiceEnabled(false);
                          } else {
                            setVoiceEnabled(true);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                          voiceEnabled
                            ? 'bg-sky-600 border-sky-400 text-white'
                            : isLightBoard
                              ? 'bg-white/80 border-slate-300 text-slate-800'
                              : 'bg-slate-900/80 border-slate-700 text-slate-200'
                        }`}
                        title="Toggle Question & Answer Voice-over"
                      >
                        {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                        <span>Voice</span>
                      </button>

                      <button
                        type="button"
                        onClick={toggleWithholdExplanation}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                          withholdExplanation
                            ? 'bg-amber-600 border-amber-400 text-white'
                            : isLightBoard
                              ? 'bg-white/80 border-slate-300 text-slate-800'
                              : 'bg-slate-900/80 border-slate-700 text-slate-200 hover:border-amber-400'
                        }`}
                        title="Withhold Explanation: reveal the right option first so students deduce why, then show explanation on click"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>{withholdExplanation ? 'Explain Held' : 'Withhold Explain'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCleanStreamMode(true)}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                          isLightBoard
                            ? 'bg-white/80 border-slate-300 text-slate-800'
                            : 'bg-slate-900/80 border-slate-700 text-cyan-200 hover:border-cyan-400'
                        }`}
                        title="Hide all editing toolbars for clean OBS streaming / recording"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Clean Stream</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Question Stem Card (Text / Image / Animation) */}
              <div
                className={`rounded-2xl border p-4 sm:p-5 shadow-xl flex flex-col gap-4 ${
                  isLightBoard
                    ? 'bg-white/90 border-slate-300 shadow-slate-300/40'
                    : 'bg-[#0b1324]/80 border-cyan-500/35 backdrop-blur-sm'
                }`}
              >
                {activeQuestion.questionText.trim() && (
                  <div className="text-lg sm:text-2xl leading-relaxed font-semibold">
                    <FormattedMathText text={activeQuestion.questionText} />
                  </div>
                )}

                {showQuestionVisual && activeQuestion.questionMode === 'image' && activeQuestion.questionImageUrl && (
                  <div className="flex justify-center">
                    <img
                      src={activeQuestion.questionImageUrl}
                      alt="Assessment Question Visual"
                      className="max-h-64 rounded-xl border border-slate-700/60 object-contain bg-slate-950/40"
                    />
                  </div>
                )}

                {showQuestionVisual && activeQuestion.questionMode === 'animation' && (
                  <div
                    className={`w-full h-56 sm:h-64 rounded-xl border overflow-hidden ${
                      isLightBoard ? 'bg-slate-900 border-slate-300' : 'bg-[#070d1a]/90 border-slate-700/70'
                    }`}
                  >
                    <AssessmentMediaCanvas
                      drawScript={activeQuestion.questionDrawScript || ''}
                      boardTheme={boardTheme}
                      fontStyle={fontStyle}
                      isPlaying={animPlaying}
                    />
                  </div>
                )}

                {!cleanStreamMode && (activeQuestion.displayInstructions?.trim() || activeQuestion.visualDirections?.trim()) && (
                  <div className="text-[11px] px-2.5 py-1.5 rounded-lg border border-amber-500/35 bg-amber-950/35 text-amber-200/90 flex flex-wrap gap-x-4 gap-y-1">
                    {activeQuestion.displayInstructions?.trim() && (
                      <span><strong>Display Cue:</strong> {activeQuestion.displayInstructions}</span>
                    )}
                    {activeQuestion.visualDirections?.trim() && (
                      <span><strong>Visual Cue:</strong> {activeQuestion.visualDirections}</span>
                    )}
                  </div>
                )}
              </div>

              {/* 2x2 Multimodal Options Grid (Visible during Think & Answer Reveal phases) */}
              {showOptions && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {activeQuestion.options.map((opt, optIdx) => {
                    if (optIdx >= visibleOptionCount) return null;
                    const isCorrect = activeQuestion.correctOption === opt.id;

                    let cardStyle = isLightBoard
                      ? 'bg-white/90 border-slate-300 text-slate-900'
                      : 'bg-[#0f172a]/85 border-slate-700 text-slate-100';

                    if (isRevealPhase) {
                      if (isCorrect) {
                        cardStyle = isLightBoard
                          ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400/60 text-emerald-950 scale-[1.01]'
                          : 'bg-emerald-950/75 border-emerald-400 ring-2 ring-emerald-400/50 text-emerald-50 scale-[1.01]';
                      } else {
                        cardStyle = isLightBoard
                          ? 'bg-white/55 border-slate-200 opacity-50'
                          : 'bg-slate-900/45 border-slate-800 opacity-50';
                      }
                    }

                    return (
                      <div
                        key={opt.id}
                        className={`text-left rounded-2xl border p-3.5 transition-all duration-300 flex flex-col gap-2.5 shadow-lg ${cardStyle}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm font-extrabold border ${
                                isRevealPhase && isCorrect
                                  ? 'bg-emerald-500 border-emerald-300 text-white'
                                  : isLightBoard
                                    ? 'bg-slate-100 border-slate-300 text-slate-800'
                                    : 'bg-slate-800 border-slate-600 text-slate-200'
                              }`}
                            >
                              {opt.id}
                            </span>
                          </div>
                          {isRevealPhase && isCorrect && (
                            <span className="flex items-center gap-1 text-xs font-bold text-emerald-400">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Correct</span>
                            </span>
                          )}
                        </div>

                        {opt.mode === 'image' && opt.imageDataUrl && (
                          <div className="w-full h-36 rounded-xl overflow-hidden bg-slate-950/35 border border-slate-700/40 flex items-center justify-center p-1">
                            <img
                              src={opt.imageDataUrl}
                              alt={`Option ${opt.id}`}
                              className="max-h-full max-w-full object-contain rounded"
                            />
                          </div>
                        )}

                        {opt.mode === 'animation' && (
                          <div
                            className={`w-full h-40 rounded-xl overflow-hidden border ${
                              isLightBoard ? 'bg-slate-900 border-slate-300' : 'bg-[#060b16] border-slate-700/70'
                            }`}
                          >
                            <AssessmentMediaCanvas
                              drawScript={opt.drawScript || ''}
                              boardTheme={boardTheme}
                              fontStyle={fontStyle}
                              isPlaying={animPlaying}
                            />
                          </div>
                        )}

                        {opt.text.trim() && (
                          <div className="text-base sm:text-lg font-semibold leading-snug">
                            <FormattedMathText text={opt.text} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Answer & Explanation Banner (Shown during Answer Reveal phase) */}
              {isRevealPhase && (() => {
                const hasExpContent = Boolean(
                  activeQuestion.explanation.trim() ||
                  (activeQuestion.explanationVoice || '').trim() ||
                  (activeQuestion.explanationMode === 'image' && activeQuestion.explanationImageUrl) ||
                  (activeQuestion.explanationMode === 'animation' && (activeQuestion.explanationDrawScript || '').trim())
                );
                return (
                  <div
                    className={`rounded-2xl border p-4 text-sm sm:text-lg leading-relaxed flex flex-col gap-3 ${
                      isLightBoard
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                        : 'bg-emerald-950/60 border-emerald-500/50 text-emerald-100'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-emerald-400 text-xs uppercase tracking-wider">
                        Answer: {activeQuestion.correctOption || 'Not Set'}
                      </div>
                      {!explanationShown && hasExpContent && (
                        <button
                          type="button"
                          onClick={handleRevealWithheldExplanation}
                          className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow cursor-pointer"
                        >
                          Show Explanation
                        </button>
                      )}
                    </div>
                    {!explanationShown && hasExpContent ? (
                      <div className="text-xs sm:text-sm opacity-80 italic">
                        Explanation withheld so students can reason why Option {activeQuestion.correctOption || '—'} is right. Click &ldquo;Show Explanation&rdquo; when ready.
                      </div>
                    ) : hasExpContent ? (
                      <div className="flex flex-col gap-3">
                        {activeQuestion.explanation.trim() && (
                          <div>
                            <FormattedMathText text={activeQuestion.explanation} />
                          </div>
                        )}
                        {activeQuestion.explanationMode === 'image' && activeQuestion.explanationImageUrl && (
                          <div className="flex justify-center">
                            <img
                              src={activeQuestion.explanationImageUrl}
                              alt="Solution Explanation Visual"
                              className="max-h-56 rounded-xl border border-emerald-500/40 object-contain bg-slate-950/40"
                            />
                          </div>
                        )}
                        {activeQuestion.explanationMode === 'animation' && (activeQuestion.explanationDrawScript || '').trim() && (
                          <div
                            className={`w-full h-48 sm:h-56 rounded-xl border overflow-hidden ${
                              isLightBoard ? 'bg-slate-900 border-slate-300' : 'bg-[#070d1a]/90 border-emerald-500/40'
                            }`}
                          >
                            <AssessmentMediaCanvas
                              drawScript={activeQuestion.explanationDrawScript || ''}
                              boardTheme={boardTheme}
                              fontStyle={fontStyle}
                              isPlaying={animPlaying}
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="opacity-70 text-sm">No explanation added for this question.</span>
                    )}
                  </div>
                );
              })()}

              {/* Presenter Step Navigation Footer (Hidden in Clean Stream mode) */}
              {!cleanStreamMode && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeQIdx === 0}
                      onClick={() => {
                        setIsBroadcasting(false);
                        const nextI = Math.max(0, safeQIdx - 1);
                        setQIdx(nextI);
                        enterPhase('question', activeDeck.questions[nextI]);
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1 border border-slate-700 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Prev Question</span>
                    </button>
                    <button
                      type="button"
                      disabled={safeQIdx >= activeDeck.questions.length - 1}
                      onClick={() => {
                        setIsBroadcasting(false);
                        const nextI = Math.min(activeDeck.questions.length - 1, safeQIdx + 1);
                        setQIdx(nextI);
                        enterPhase('question', activeDeck.questions[nextI]);
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1 border border-slate-700 cursor-pointer"
                    >
                      <span>Next Question</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsBroadcasting(false);
                        enterPhase('question', activeQuestion);
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restart Question</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsBroadcasting(false);
                        const nextPh: BroadcastPhase =
                          phase === 'question' ? 'think' : phase === 'think' ? 'reveal' : 'question';
                        enterPhase(nextPh, activeQuestion);
                      }}
                      className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {phase === 'question'
                          ? 'Show Options & Think Timer'
                          : phase === 'think'
                            ? 'Reveal Answer & Explanation'
                            : 'Reset to Question Only'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="m-auto text-sm text-slate-400">
              No questions in this deck yet. Click Edit Questions or Script Studio to add one.
            </div>
          )}
        </div>
      ) : (
        /* EDIT QUESTIONS WORKSPACE */
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)] overflow-hidden">
          {/* Question List Sidebar */}
          <div className="bg-[#0b1120] border-r border-slate-800 p-3 flex flex-col gap-2.5 overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                const nextQ = createEmptyQuestion(activeDeck.questions.length + 1);
                updateActiveDeck(d => ({ ...d, questions: [...d.questions, nextQ] }));
                setQIdx(activeDeck.questions.length);
              }}
              className="w-full py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Question</span>
            </button>

            <div className="flex flex-col gap-1.5">
              {activeDeck.questions.map((q, idx) => {
                const isActive = idx === safeQIdx;
                return (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-2.5 transition flex flex-col gap-1.5 ${
                      isActive
                        ? 'bg-sky-950/60 border-sky-400 text-white'
                        : 'bg-slate-900/70 border-slate-800 hover:border-slate-600 text-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setQIdx(idx)}
                      className="text-left flex flex-col gap-1 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold">
                        <span className="text-sky-300">Q{idx + 1}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          Stem: {modeBadgeLabel(q.questionMode)}
                        </span>
                      </div>
                      <div className="text-xs line-clamp-2 opacity-90">
                        {q.questionText.trim() || '(No text prompt)'}
                      </div>
                      <div className="flex items-center gap-1 flex-wrap">
                        {q.options.map(o => (
                          <span
                            key={o.id}
                            className={`text-[9.5px] px-1.5 py-0.5 rounded font-semibold ${
                              q.correctOption === o.id
                                ? 'bg-emerald-900/80 text-emerald-200 border border-emerald-500/50'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {o.id}:{modeBadgeLabel(o.mode)}
                          </span>
                        ))}
                      </div>
                    </button>

                    <div className="flex items-center justify-end gap-1 pt-1 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          const clone: AssessmentQuestion = {
                            ...q,
                            id: `aq-${Date.now()}`,
                            options: q.options.map(o => ({ ...o }))
                          };
                          updateActiveDeck(d => ({
                            ...d,
                            questions: [
                              ...d.questions.slice(0, idx + 1),
                              clone,
                              ...d.questions.slice(idx + 1)
                            ]
                          }));
                          setQIdx(idx + 1);
                        }}
                        className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                        title="Duplicate question"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={activeDeck.questions.length <= 1}
                        onClick={() => {
                          if (activeDeck.questions.length <= 1) return;
                          updateActiveDeck(d => ({
                            ...d,
                            questions: d.questions.filter((_, i) => i !== idx)
                          }));
                          setQIdx(Math.max(0, idx - 1));
                        }}
                        className="p-1 rounded hover:bg-rose-700 disabled:opacity-30 text-slate-400 hover:text-white cursor-pointer"
                        title="Delete question"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Question + Multimodal Options Editor */}
          {activeQuestion && (
            <div className="overflow-y-auto p-4 sm:p-5 flex flex-col gap-5 bg-[#090d16]">
              {/* Question Stem Section */}
              <section className="rounded-2xl border border-slate-800 bg-[#0f172a]/85 p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-sky-300">
                    Question {safeQIdx + 1} — Stem Mode (Text / Image / Animation)
                  </h3>
                  <div className="flex items-center gap-1 bg-[#090d16] border border-slate-700 rounded-lg p-0.5">
                    {(['text', 'image', 'animation'] as AssessmentMediaMode[]).map(m => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updateActiveQuestion(q => ({ ...q, questionMode: m }))}
                        className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 capitalize transition cursor-pointer ${
                          activeQuestion.questionMode === m
                            ? 'bg-sky-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {m === 'text' && <Type className="w-3.5 h-3.5" />}
                        {m === 'image' && <ImageIcon className="w-3.5 h-3.5" />}
                        {m === 'animation' && <Sparkles className="w-3.5 h-3.5" />}
                        <span>{m}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Question Text / Prompt (supports fractions like [1/2], θ, π, r², √)
                  </label>
                  <textarea
                    rows={3}
                    value={activeQuestion.questionText}
                    onChange={e => updateActiveQuestion(q => ({ ...q, questionText: e.target.value }))}
                    placeholder="Enter question statement or prompt caption..."
                    className="w-full bg-[#090d16] border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500 select-text"
                  />
                </div>

                {activeQuestion.questionMode === 'image' && (
                  <div className="flex flex-col gap-2.5 bg-[#090d16] border border-slate-800 rounded-xl p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                        <FileImage className="w-3.5 h-3.5" />
                        <span>Upload Image</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async e => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            const dataUrl = await readImageFileAsDataUrl(f);
                            updateActiveQuestion(q => ({ ...q, questionImageUrl: dataUrl }));
                          }}
                        />
                      </label>
                      <input
                        type="text"
                        value={activeQuestion.questionImageUrl || ''}
                        onChange={e => updateActiveQuestion(q => ({ ...q, questionImageUrl: e.target.value }))}
                        placeholder="Or paste Image URL / data:image/..."
                        className="flex-1 min-w-[200px] bg-[#0f172a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-sky-500 select-text"
                      />
                    </div>
                    {activeQuestion.questionImageUrl && (
                      <div className="h-44 rounded-lg bg-slate-950/60 border border-slate-800 flex items-center justify-center p-2">
                        <img
                          src={activeQuestion.questionImageUrl}
                          alt="Question Preview"
                          className="max-h-full max-w-full object-contain rounded"
                        />
                      </div>
                    )}
                  </div>
                )}

                {activeQuestion.questionMode === 'animation' && (
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 bg-[#090d16] border border-slate-800 rounded-xl p-3">
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-bold text-amber-300">
                          Question Animation drawScript
                        </span>
                        <select
                          value=""
                          onChange={e => {
                            const tpl = ASSESSMENT_ANIMATION_TEMPLATES.find(t => t.id === e.target.value);
                            if (tpl) {
                              updateActiveQuestion(q => ({ ...q, questionDrawScript: tpl.script }));
                            }
                          }}
                          className="bg-[#0f172a] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200"
                        >
                          <option value="">Insert Sample Animation...</option>
                          {ASSESSMENT_ANIMATION_TEMPLATES.map(t => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <textarea
                        rows={7}
                        value={activeQuestion.questionDrawScript || ''}
                        onChange={e => updateActiveQuestion(q => ({ ...q, questionDrawScript: e.target.value }))}
                        placeholder="function draw(ctx, w, h, stepIdx, progress, elapsed) { ... }"
                        className="w-full bg-[#0f172a] border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-mono text-emerald-200 outline-none focus:border-sky-500 select-text"
                      />
                      {activeDiag?.error && (
                        <div className="text-[11px] text-rose-300">{activeDiag.error}</div>
                      )}
                    </div>
                    <div className="h-52 rounded-xl border border-slate-700 bg-[#060b16] overflow-hidden">
                      <AssessmentMediaCanvas
                        drawScript={activeQuestion.questionDrawScript || ''}
                        boardTheme={boardTheme}
                        fontStyle={fontStyle}
                        isPlaying={true}
                      />
                    </div>
                  </div>
                )}
              </section>

              {/* Options A, B, C, D Builder */}
              <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-indigo-300">
                    Options A–D (Each option can independently be Text, Image, or Animation)
                  </h3>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                  {activeQuestion.options.map(opt => {
                    const isCorrect = activeQuestion.correctOption === opt.id;
                    return (
                      <div
                        key={opt.id}
                        className={`rounded-2xl border p-3.5 flex flex-col gap-2.5 ${
                          isCorrect
                            ? 'bg-emerald-950/25 border-emerald-500/60'
                            : 'bg-[#0f172a]/85 border-slate-800'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-extrabold ${
                                isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200'
                              }`}
                            >
                              {opt.id}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateActiveQuestion(q => ({ ...q, correctOption: opt.id }))}
                              className={`px-2 py-0.5 rounded text-[10.5px] font-bold border cursor-pointer ${
                                isCorrect
                                  ? 'bg-emerald-600 border-emerald-400 text-white'
                                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                              }`}
                            >
                              {isCorrect ? '✓ Correct Answer' : 'Mark Correct'}
                            </button>
                          </div>

                          <div className="flex items-center gap-0.5 bg-[#090d16] border border-slate-700 rounded-lg p-0.5">
                            {(['text', 'image', 'animation'] as AssessmentMediaMode[]).map(m => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => updateOption(opt.id, o => ({ ...o, mode: m }))}
                                className={`px-2 py-0.5 rounded text-[11px] font-bold capitalize cursor-pointer ${
                                  opt.mode === m
                                    ? 'bg-indigo-600 text-white'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                {m === 'animation' ? 'Anim' : m}
                              </button>
                            ))}
                          </div>
                        </div>

                        <input
                          type="text"
                          value={opt.text}
                          onChange={e => updateOption(opt.id, o => ({ ...o, text: e.target.value }))}
                          placeholder={
                            opt.mode === 'text'
                              ? `Option ${opt.id} text or math (e.g. [1/2] πr²)`
                              : `Optional caption for Option ${opt.id}`
                          }
                          className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-indigo-400 select-text"
                        />

                        {opt.mode === 'image' && (
                          <div className="flex flex-col gap-2 bg-[#090d16] border border-slate-800 rounded-lg p-2.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <label className="px-2.5 py-1 rounded bg-indigo-700 hover:bg-indigo-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer">
                                <FileImage className="w-3 h-3" />
                                <span>Upload</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={async e => {
                                    const f = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!f) return;
                                    const dataUrl = await readImageFileAsDataUrl(f);
                                    updateOption(opt.id, o => ({ ...o, imageDataUrl: dataUrl }));
                                  }}
                                />
                              </label>
                              <input
                                type="text"
                                value={opt.imageDataUrl || ''}
                                onChange={e => updateOption(opt.id, o => ({ ...o, imageDataUrl: e.target.value }))}
                                placeholder="Or paste image URL..."
                                className="flex-1 min-w-[140px] bg-[#0f172a] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200 select-text"
                              />
                            </div>
                            {opt.imageDataUrl && (
                              <div className="h-28 rounded bg-slate-950/60 flex items-center justify-center p-1">
                                <img
                                  src={opt.imageDataUrl}
                                  alt={`Option ${opt.id} preview`}
                                  className="max-h-full max-w-full object-contain rounded"
                                />
                              </div>
                            )}
                          </div>
                        )}

                        {opt.mode === 'animation' && (
                          <div className="flex flex-col gap-2 bg-[#090d16] border border-slate-800 rounded-lg p-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10.5px] font-bold text-amber-300">Option {opt.id} Animation</span>
                              <select
                                value=""
                                onChange={e => {
                                  const tpl = ASSESSMENT_ANIMATION_TEMPLATES.find(t => t.id === e.target.value);
                                  if (tpl) {
                                    updateOption(opt.id, o => ({ ...o, drawScript: tpl.script }));
                                  }
                                }}
                                className="bg-[#0f172a] border border-slate-700 rounded px-2 py-0.5 text-[10.5px] text-slate-200"
                              >
                                <option value="">Insert Sample Animation...</option>
                                {ASSESSMENT_ANIMATION_TEMPLATES.map(t => (
                                  <option key={t.id} value={t.id}>
                                    {t.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <textarea
                                rows={4}
                                value={opt.drawScript || ''}
                                onChange={e => updateOption(opt.id, o => ({ ...o, drawScript: e.target.value }))}
                                placeholder="function draw(ctx, w, h, stepIdx, progress, elapsed) { ... }"
                                className="w-full bg-[#0f172a] border border-slate-700 rounded px-2 py-1.5 text-[11px] font-mono text-emerald-200 outline-none select-text"
                              />
                              <div className="h-28 rounded border border-slate-700 bg-[#060b16] overflow-hidden">
                                <AssessmentMediaCanvas
                                  drawScript={opt.drawScript || ''}
                                  boardTheme={boardTheme}
                                  fontStyle={fontStyle}
                                  isPlaying={true}
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Timing, Voice & Explanation */}
              <section className="rounded-2xl border border-slate-800 bg-[#0f172a]/85 p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Think Timer (seconds)
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={300}
                    value={activeQuestion.thinkSecs}
                    onChange={e =>
                      updateActiveQuestion(q => ({
                        ...q,
                        thinkSecs: Math.max(3, Math.min(300, Number(e.target.value) || 15))
                      }))
                    }
                    className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Question Voice-over (optional — reads Question text if blank)
                  </label>
                  <input
                    type="text"
                    value={activeQuestion.narration || ''}
                    onChange={e => updateActiveQuestion(q => ({ ...q, narration: e.target.value }))}
                    placeholder="Spoken narration when presenting this question..."
                    className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 select-text"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Answer Explanation (optional — shown &amp; spoken during Answer Reveal, unless withheld)
                  </label>
                  <textarea
                    rows={2}
                    value={activeQuestion.explanation}
                    onChange={e => updateActiveQuestion(q => ({ ...q, explanation: e.target.value }))}
                    placeholder="Optional worked explanation shown when revealing the answer..."
                    className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 select-text"
                  />
                </div>
                <details className="md:col-span-3 rounded-xl border border-slate-800 bg-[#090d16]/80 p-3">
                  <summary className="text-[11.5px] font-bold text-amber-300 cursor-pointer select-none">
                    Rich Explanation (Optional: Separate Explanation Voice-over, Image, or Solution Animation)
                  </summary>
                  <div className="mt-3 flex flex-col gap-3">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          Explanation Voice-over (optional — reads Explanation text if blank)
                        </label>
                        <input
                          type="text"
                          value={activeQuestion.explanationVoice || ''}
                          onChange={e => updateActiveQuestion(q => ({ ...q, explanationVoice: e.target.value }))}
                          placeholder="Spoken explanation cue when answer explanation is shown..."
                          className="w-full bg-[#0f172a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 select-text"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          Explanation Visual Mode
                        </label>
                        <select
                          value={activeQuestion.explanationMode || 'text'}
                          onChange={e =>
                            updateActiveQuestion(q => ({
                              ...q,
                              explanationMode: e.target.value as AssessmentMediaMode
                            }))
                          }
                          className="w-full bg-[#0f172a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                        >
                          <option value="text">Text Only</option>
                          <option value="image">Text + Image</option>
                          <option value="animation">Text + Solution Animation</option>
                        </select>
                      </div>
                    </div>

                    {(activeQuestion.explanationMode || 'text') === 'image' && (
                      <div className="flex flex-col gap-2 bg-[#0f172a]/70 border border-slate-800 rounded-lg p-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer">
                            <FileImage className="w-3 h-3" />
                            <span>Upload Image</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async e => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (!f) return;
                                const dataUrl = await readImageFileAsDataUrl(f);
                                updateActiveQuestion(q => ({ ...q, explanationImageUrl: dataUrl }));
                              }}
                            />
                          </label>
                          <input
                            type="text"
                            value={activeQuestion.explanationImageUrl || ''}
                            onChange={e => updateActiveQuestion(q => ({ ...q, explanationImageUrl: e.target.value }))}
                            placeholder="Or paste Explanation Image URL / data:image/..."
                            className="flex-1 min-w-[180px] bg-[#090d16] border border-slate-700 rounded px-2.5 py-1 text-xs text-slate-200 select-text"
                          />
                        </div>
                        {activeQuestion.explanationImageUrl && (
                          <div className="h-36 rounded bg-slate-950/60 flex items-center justify-center p-1">
                            <img
                              src={activeQuestion.explanationImageUrl}
                              alt="Explanation Preview"
                              className="max-h-full max-w-full object-contain rounded"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {(activeQuestion.explanationMode || 'text') === 'animation' && (
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 bg-[#0f172a]/70 border border-slate-800 rounded-lg p-2.5">
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[11px] font-bold text-emerald-300">
                              Explanation Animation drawScript
                            </span>
                            <select
                              value=""
                              onChange={e => {
                                const tpl = ASSESSMENT_ANIMATION_TEMPLATES.find(t => t.id === e.target.value);
                                if (tpl) {
                                  updateActiveQuestion(q => ({ ...q, explanationDrawScript: tpl.script }));
                                }
                              }}
                              className="bg-[#090d16] border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-200"
                            >
                              <option value="">Insert Sample Animation...</option>
                              {ASSESSMENT_ANIMATION_TEMPLATES.map(t => (
                                <option key={t.id} value={t.id}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <textarea
                            rows={5}
                            value={activeQuestion.explanationDrawScript || ''}
                            onChange={e => updateActiveQuestion(q => ({ ...q, explanationDrawScript: e.target.value }))}
                            placeholder="function draw(ctx, w, h, stepIdx, progress, elapsed) { ... }"
                            className="w-full bg-[#090d16] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-emerald-200 outline-none select-text"
                          />
                        </div>
                        <div className="h-44 rounded-xl border border-slate-700 bg-[#060b16] overflow-hidden">
                          <AssessmentMediaCanvas
                            drawScript={activeQuestion.explanationDrawScript || ''}
                            boardTheme={boardTheme}
                            fontStyle={fontStyle}
                            isPlaying={true}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </details>
              </section>
            </div>
          )}
        </div>
      )}

      {/* Unified Script Studio Modal (Opens directly on Assessment Script tab) */}
      {showScriptStudio && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-1.5">
          <div className="w-full max-w-[98vw] h-[96vh] bg-[#0b1915] border border-emerald-700/70 rounded-lg shadow-2xl flex flex-col overflow-hidden">
            <div className="bg-slate-900 px-3 py-1.5 flex items-center justify-between gap-2 border-b border-slate-700">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <FileText className="w-4 h-4" />
                <span>Unified Script Studio — Assessment Script (Text · Image · Animation)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowScriptStudio(false)}
                className="p-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <iframe
              ref={scriptIframeRef}
              src="./Lesson_Script_Studio.html"
              title="Unified Script Studio"
              allow="microphone"
              onLoad={() => {
                scriptIframeRef.current?.contentWindow?.postMessage(
                  { type: 'DEVAMATH_OPEN_ASSESSMENT', payload: activeDeck },
                  '*'
                );
              }}
              className="w-full flex-1 border-0 bg-[#0b1915]"
            />
          </div>
        </div>
      )}

      {/* Think & Solve Cinematic Presentation Studio (Part 2 Video Mode) */}
      {showThinkSolveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-1">
          <div className="w-full max-w-[99vw] h-[97vh] bg-[#05060b] border border-amber-500/50 rounded-lg shadow-2xl flex flex-col overflow-hidden">
            <div className="bg-slate-900 px-3 py-1.5 flex items-center justify-between gap-2 border-b border-slate-700">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300 truncate">
                <Sparkles className="w-4 h-4 shrink-0 text-amber-400" />
                <span className="truncate">
                  Think &amp; Solve | Part 2 Presentation Studio — {activeDeck.title} ({activeDeck.questions.length} Q)
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href="./Think_And_Solve_Studio.html?bridge=1"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => syncDeckToThinkSolveBridge(activeDeck)}
                  className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-semibold flex items-center gap-1 transition"
                  title="Open Think & Solve in a dedicated full browser tab for clean OBS / Screen recording"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in New Tab</span>
                </a>
                <button
                  type="button"
                  onClick={() => setShowThinkSolveModal(false)}
                  className="p-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 cursor-pointer"
                  title="Close Think & Solve Stage"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <iframe
              ref={thinkSolveIframeRef}
              src="./Think_And_Solve_Studio.html?bridge=1"
              title="Think & Solve Presentation Studio"
              allow="microphone; display-capture"
              onLoad={() => syncDeckToThinkSolveBridge(activeDeck)}
              className="w-full flex-1 border-0 bg-[#05060b]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
