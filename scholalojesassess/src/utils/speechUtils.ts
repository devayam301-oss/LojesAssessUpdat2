/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export function cleanSpeechText(txt: string): string {
  if (!txt) return '';
  let s = txt;
  let safety = 0;

  // Strip explicit [box]...[/box] or [neon]...[/neon] wrappers cleanly
  s = s.replace(/\[\/?(box|neon)\]/gi, ' ');

  // Convert \frac{num}{den}
  while (s.includes('\\frac{') && safety++ < 30) {
    const fIdx = s.indexOf('\\frac{');
    const startNum = fIdx + 6;
    const endNum = s.indexOf('}', startNum);
    if (endNum !== -1 && s[endNum + 1] === '{') {
      const startDen = endNum + 2;
      const endDen = s.indexOf('}', startDen);
      if (endDen !== -1) {
        const num = s.slice(startNum, endNum);
        const den = s.slice(startDen, endDen);
        s = `${s.slice(0, fIdx)} ${num} over ${den} ${s.slice(endDen + 1)}`;
        continue;
      }
    }
    break;
  }

  // Convert [num/den]
  safety = 0;
  while (s.includes('[') && safety++ < 30) {
    const oIdx = s.indexOf('[');
    const cIdx = s.indexOf(']', oIdx);
    if (cIdx === -1) break;
    const inner = s.substring(oIdx + 1, cIdx);
    const sIdx = inner.indexOf('/');
    if (sIdx !== -1) {
      const num = inner.substring(0, sIdx).trim();
      const den = inner.substring(sIdx + 1).trim();
      s = `${s.substring(0, oIdx)} ${num} over ${den} ${s.substring(cIdx + 1)}`;
    } else {
      s = `${s.substring(0, oIdx)} ${inner} ${s.substring(cIdx + 1)}`;
    }
  }

  return s
    .replace(/\\cancel\[([^\]]+)\]\{([^{}]+)\}/g, '$1')
    .replace(/\\cancel\{([^{}]+)\}/g, '')
    .replace(/==/g, '')
    .replace(/\\theta|θ/g, ' theta ')
    .replace(/\\pi|π/g, ' pi ')
    .replace(/\\times|×/g, ' times ')
    .replace(/\\div|÷/g, ' divided by ')
    .replace(/\\approx|≈/g, ' approximately ')
    .replace(/\\Delta|△/g, ' triangle ')
    .replace(/\\angle|∠/g, ' angle ')
    .replace(/°/g, ' degrees ')
    .replace(/²/g, ' squared ')
    .replace(/³/g, ' cubed ')
    .replace(/cm²/gi, ' square centimeters ')
    .replace(/\\/g, ' ')
    .replace(/[{}]/g, ' ')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SpeakOptions {
  lang?: string;
  voiceName?: string;
  rate?: number;
  silenceGapSec?: number;
  revealAfterPhrase?: string;
  onRevealPhraseReached?: () => void;
  onComplete?: () => void;
}

export function isSecondsRevealTrigger(trigger: string | undefined): number | null {
  const t = (trigger || '').trim();
  if (!t) return null;
  const m = t.match(/^(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?$/i);
  if (!m) return null;
  const val = Number(m[1]);
  return Number.isFinite(val) && val >= 0 ? val : null;
}

function normalizeForPhraseMatch(str: string): string {
  return cleanSpeechText(str)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findPhraseEndCharOffset(spokenCleanedText: string, phrase: string): number | null {
  const cleanTarget = cleanSpeechText(phrase).trim();
  if (!cleanTarget || !spokenCleanedText) return null;

  const lowerFull = spokenCleanedText.toLowerCase();
  const lowerTarget = cleanTarget.toLowerCase();
  const directIdx = lowerFull.indexOf(lowerTarget);
  if (directIdx !== -1) {
    return directIdx + lowerTarget.length;
  }

  // Fallback: match normalized alphanumeric words back to approximate char index
  const normFull = normalizeForPhraseMatch(spokenCleanedText);
  const normTarget = normalizeForPhraseMatch(cleanTarget);
  if (!normFull || !normTarget) return null;
  const normIdx = normFull.indexOf(normTarget);
  if (normIdx !== -1) {
    const ratio = (normIdx + normTarget.length) / Math.max(1, normFull.length);
    return Math.min(spokenCleanedText.length, Math.max(1, Math.round(ratio * spokenCleanedText.length)));
  }

  const words = normTarget.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const anchor = words.slice(0, Math.min(3, words.length)).join(' ');
    const aIdx = normFull.indexOf(anchor);
    if (aIdx !== -1) {
      const approxEnd = Math.min(normFull.length, aIdx + normTarget.length);
      const ratio = approxEnd / Math.max(1, normFull.length);
      return Math.min(spokenCleanedText.length, Math.max(1, Math.round(ratio * spokenCleanedText.length)));
    }
  }
  return null;
}

export function computePhraseRevealFraction(
  narration: string | undefined,
  revealAfterPhrase: string | undefined,
  holdSecs = 5
): number {
  const trig = (revealAfterPhrase || '').trim();
  if (!trig) return 0;
  const secVal = isSecondsRevealTrigger(trig);
  if (secVal !== null) {
    const dur = Math.max(1, Number(holdSecs) || 5);
    return Math.min(0.96, Math.max(0.02, secVal / dur));
  }
  const cleanedNarr = cleanSpeechText(narration || '');
  if (!cleanedNarr) return 0.5;
  const endPos = findPhraseEndCharOffset(cleanedNarr, trig);
  if (endPos !== null) {
    return Math.min(0.96, Math.max(0.04, endPos / Math.max(1, cleanedNarr.length)));
  }
  return 0.5;
}

let activeSpeechToken = 0;
let activeGapTimer: number | null = null;
let activeRevealTimer: number | null = null;

interface UtteranceChunkMeta {
  text: string;
  startChar: number;
  endChar: number;
}

function splitUtteranceChunksWithOffsets(cleaned: string): UtteranceChunkMeta[] {
  const rawParts = cleaned
    .split(/(?<=[.?!;:])\s+|\s+⇒\s+/g)
    .map(p => p.trim())
    .filter(Boolean);
  const parts = rawParts.length > 0 ? rawParts : [cleaned];
  const metas: UtteranceChunkMeta[] = [];
  let cursor = 0;
  for (const part of parts) {
    const foundAt = cleaned.indexOf(part, cursor);
    const startChar = foundAt !== -1 ? foundAt : cursor;
    const endChar = startChar + part.length;
    metas.push({ text: part, startChar, endChar });
    cursor = endChar;
  }
  return metas;
}

export function speakText(text: string, opts: SpeakOptions = {}): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const cleaned = cleanSpeechText(text);
  if (!cleaned) {
    opts.onRevealPhraseReached?.();
    opts.onComplete?.();
    return;
  }

  stopSpeaking();
  const token = ++activeSpeechToken;
  const chunks = splitUtteranceChunksWithOffsets(cleaned);
  const gapMs = Math.max(0, Math.round((opts.silenceGapSec ?? 0) * 1000));
  const rate = Math.max(0.25, opts.rate ?? 0.95);

  const revealPhrase = (opts.revealAfterPhrase || '').trim();
  const targetEndChar = revealPhrase ? findPhraseEndCharOffset(cleaned, revealPhrase) : null;
  let hasTriggeredReveal = !revealPhrase;

  const fireRevealOnce = () => {
    if (hasTriggeredReveal || token !== activeSpeechToken) return;
    hasTriggeredReveal = true;
    if (activeRevealTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(activeRevealTimer);
      activeRevealTimer = null;
    }
    opts.onRevealPhraseReached?.();
  };

  if (revealPhrase && targetEndChar === null) {
    // Phrase not present verbatim in narration — fallback cleanly halfway through spoken text
    const fallbackMs = Math.max(400, Math.round((cleaned.length / (13 * rate)) * 500));
    activeRevealTimer = window.setTimeout(fireRevealOnce, fallbackMs);
  }

  const pickVoice = () => {
    if (!opts.voiceName) return null;
    return window.speechSynthesis.getVoices().find(v => v.name === opts.voiceName) || null;
  };

  const speakChunkAt = (idx: number) => {
    if (token !== activeSpeechToken) return;
    if (idx >= chunks.length) {
      fireRevealOnce();
      opts.onComplete?.();
      return;
    }

    const chunk = chunks[idx];
    const utt = new SpeechSynthesisUtterance(chunk.text);
    if (opts.lang) utt.lang = opts.lang;
    utt.rate = rate;
    const matchedVoice = pickVoice();
    if (matchedVoice) utt.voice = matchedVoice;

    // Fallback intra-chunk estimation timer in case voice omits word boundary events
    if (!hasTriggeredReveal && targetEndChar !== null && targetEndChar >= chunk.startChar && targetEndChar <= chunk.endChar) {
      const localCharTarget = Math.max(0, targetEndChar - chunk.startChar);
      const estCharsPerSec = 13.5 * rate;
      const estMs = Math.max(250, Math.round((localCharTarget / estCharsPerSec) * 1000));
      if (activeRevealTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(activeRevealTimer);
      }
      activeRevealTimer = window.setTimeout(fireRevealOnce, estMs);
    }

    utt.onboundary = ev => {
      if (token !== activeSpeechToken || hasTriggeredReveal || targetEndChar === null) return;
      const spokenGlobalPos = chunk.startChar + (ev.charIndex || 0) + (ev.charLength || 0);
      if (spokenGlobalPos >= targetEndChar - 1) {
        fireRevealOnce();
      }
    };

    const scheduleNext = () => {
      if (token !== activeSpeechToken) return;
      if (!hasTriggeredReveal && targetEndChar !== null && chunk.endChar >= targetEndChar - 1) {
        fireRevealOnce();
      }
      if (idx + 1 >= chunks.length) {
        fireRevealOnce();
        if (gapMs > 0) {
          activeGapTimer = window.setTimeout(() => {
            if (token === activeSpeechToken) opts.onComplete?.();
          }, gapMs);
        } else {
          opts.onComplete?.();
        }
        return;
      }

      if (gapMs > 0) {
        activeGapTimer = window.setTimeout(() => {
          speakChunkAt(idx + 1);
        }, gapMs);
      } else {
        speakChunkAt(idx + 1);
      }
    };

    utt.onend = scheduleNext;
    utt.onerror = () => {
      if (token === activeSpeechToken) {
        fireRevealOnce();
        opts.onComplete?.();
      }
    };

    window.speechSynthesis.speak(utt);
  };

  speakChunkAt(0);
}

export function stopSpeaking(): void {
  activeSpeechToken++;
  if (activeGapTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeGapTimer);
    activeGapTimer = null;
  }
  if (activeRevealTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeRevealTimer);
    activeRevealTimer = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
