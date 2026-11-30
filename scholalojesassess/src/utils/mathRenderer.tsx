/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { StepBoxStyle } from '../types';

interface MathRendererProps {
  text: string;
  className?: string;
  highlightColor?: string;
}

export type ResolvedNeonBoxKind = 'none' | 'cyan' | 'amber' | 'emerald';

/**
 * Resolves whether a math step should display inside a neon-bordered rectangular callout box,
 * either via explicit step.boxStyle / [box]...[/box] tags or automatic semantic detection
 * for Given, To Find, Formula, and Final Answer / Q.E.D. / ∴ lines.
 */
export function resolveStepNeonBox(
  text: string,
  boxStyle: StepBoxStyle = 'auto',
  enabled = true
): ResolvedNeonBoxKind {
  if (!enabled || boxStyle === 'none') return 'none';
  if (boxStyle === 'cyan' || boxStyle === 'amber' || boxStyle === 'emerald') {
    return boxStyle;
  }

  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();

  if (/\[(?:box|neon)\]/i.test(trimmed)) {
    if (lower.includes('formula') || lower.includes('area of sector = θ') || lower.includes('πr')) {
      return 'amber';
    }
    if (lower.includes('∴') || lower.includes('q.e.d') || lower.includes('answer')) {
      return 'emerald';
    }
    return 'cyan';
  }

  if (
    lower.startsWith('∴') ||
    lower.includes('q.e.d.') ||
    lower.startsWith('answer:') ||
    lower.startsWith('final answer')
  ) {
    return 'emerald';
  }

  if (lower.startsWith('formula:') || lower.startsWith('part i:') || lower.startsWith('part ii:') || lower.startsWith('part iii:')) {
    return 'amber';
  }

  if (lower.startsWith('given:') || lower.startsWith('to find:') || lower.startsWith('to prove:')) {
    return 'cyan';
  }

  return 'none';
}

export function stripBoxTags(text: string): string {
  return text.replace(/\[\/?(box|neon)\]/gi, '').replace(/^(?:\r?\n)+|\s+$/g, '');
}

export function getLineIndentEm(line: string): number {
  const m = line.match(/^[ \t\u00A0\u2002\u2003\u2007\u2009]+/);
  if (!m) return 0;
  const cols = m[0].replace(/\t/g, '    ').length;
  return Math.min(20, Number((cols * 0.45).toFixed(2)));
}

/**
 * Parses and renders mathematical equations with:
 * - Real stacked vertical fractions (\frac{a}{b} or [a/b])
 * - Indian-style cancellation strikes (\cancel{x} or \cancel[new]{old})
 * - Superscripts (r^2, cm^2) and subscripts (x_1)
 * - Greek letters (θ, π, α, β, Δ) and operators (×, ÷, ≈, ∠, °)
 * - Highlighted phrases (==highlighted==)
 */
export const FormattedMathText: React.FC<MathRendererProps> = ({ text, className = '', highlightColor }) => {
  if (!text) return null;
  const displaySource = stripBoxTags(text);

  // Helper to render inline symbols, superscripts, and cancellations inside a string
  const renderInlineMath = (raw: string, keyPrefix: string): React.ReactNode => {
    const cancelRegex = /(\\cancelb?\[[^\]]+\]\{(?:[^{}]|\{[^{}]*\})+\}|\\cancel\{(?:[^{}]|\{[^{}]*\})+\})/g;
    const cancelParts = raw.split(cancelRegex);

    return cancelParts.map((cPart, cIdx) => {
      const belowReplMatch = cPart.match(/^\\cancelb\[([^\]]+)\]\{((?:[^{}]|\{[^{}]*\})+)\}$/);
      if (belowReplMatch) {
        const hasNested = /\\cancel/.test(belowReplMatch[2]);
        return (
          <span
            key={`${keyPrefix}-c-${cIdx}`}
            className="inline-flex flex-col items-center mx-0.5 align-middle select-text leading-none"
            style={{ verticalAlign: '-0.18em' }}
          >
            <span className="math-cancel-old text-slate-400 font-semibold font-mono">
              {hasNested ? renderInlineMath(belowReplMatch[2], `${keyPrefix}-cb-${cIdx}`) : belowReplMatch[2]}
            </span>
            <span className="math-repl text-[0.68em] font-bold text-emerald-400 font-mono leading-none mt-[2px]">
              {belowReplMatch[1]}
            </span>
          </span>
        );
      }

      const replMatch = cPart.match(/^\\cancel\[([^\]]+)\]\{((?:[^{}]|\{[^{}]*\})+)\}$/);
      if (replMatch) {
        const hasNested = /\\cancel/.test(replMatch[2]);
        return (
          <span
            key={`${keyPrefix}-c-${cIdx}`}
            className="inline-flex flex-col items-center mx-0.5 align-middle select-text leading-none"
            style={{ verticalAlign: '0.1em' }}
          >
            <span className="math-repl text-[0.68em] font-bold text-emerald-400 font-mono leading-none mb-[1px]">
              {replMatch[1]}
            </span>
            <span className="math-cancel-old text-slate-400 font-semibold font-mono">
              {hasNested ? renderInlineMath(replMatch[2], `${keyPrefix}-ca-${cIdx}`) : replMatch[2]}
            </span>
          </span>
        );
      }

      const simpleMatch = cPart.match(/^\\cancel\{((?:[^{}]|\{[^{}]*\})+)\}$/);
      if (simpleMatch) {
        return (
          <span
            key={`${keyPrefix}-c-${cIdx}`}
            className="math-cancel-simple text-rose-300 font-semibold font-mono select-text"
          >
            {simpleMatch[1]}
          </span>
        );
      }

      const formatted = cPart
        .replace(/\\theta/g, 'θ')
        .replace(/\\pi/g, 'π')
        .replace(/\\times/g, '×')
        .replace(/\\div/g, '÷')
        .replace(/\\approx/g, '≈')
        .replace(/\\angle/g, '∠')
        .replace(/\\Delta/g, '△')
        .replace(/\\le/g, '≤')
        .replace(/\\ge/g, '≥')
        .replace(/\^2/g, '²')
        .replace(/\^3/g, '³')
        .replace(/\^\circ/g, '°');

      const expParts = formatted.split(/(\^[a-zA-Z0-9°]+|\^\{[^{}]+\})/g);

      return (
        <span key={`${keyPrefix}-c-${cIdx}`}>
          {expParts.map((ep, eIdx) => {
            if (ep.startsWith('^{') && ep.endsWith('}')) {
              return <sup key={eIdx} className="text-[0.75em] font-bold">{ep.slice(2, -1)}</sup>;
            }
            if (ep.startsWith('^')) {
              return <sup key={eIdx} className="text-[0.75em] font-bold">{ep.slice(1)}</sup>;
            }
            return ep;
          })}
        </span>
      );
    });
  };

  const renderFormattedTokens = (raw: string) => {
    const hlParts = raw.split(/(==.*?==)/g);

    return hlParts.map((hlPart, hlIdx) => {
      let isHl = false;
      let content = hlPart;
      if (hlPart.startsWith('==') && hlPart.endsWith('==') && hlPart.length > 4) {
        isHl = true;
        content = hlPart.slice(2, -2);
      }

      const fractionRegex = /(\\frac\{[^{}]+\}\{[^{}]+\}|\[(?:\\cancelb?\[[^\]]*\]\{(?:[^{}]|\{[^{}]*\})*\}|[^\[\]])+\/(?:\\cancelb?\[[^\]]*\]\{(?:[^{}]|\{[^{}]*\})*\}|[^\[\]])+\]|(?<![\/\w])\d+(?:\.\d+)?(?:\s*(?:mm|cm|m|km|dm|kg|g|ml|l|s|min|hr|hrs|π|°))?\s*\/\s*\d+(?:\.\d+)?(?:\s*(?:mm|cm|m|km|dm|kg|g|ml|l|s|min|hr|hrs|π|°))?(?![\/\w]))/g;
      const subParts = content.split(fractionRegex);

      const parsedElements = subParts.map((part, pIdx) => {
        if (!part) return null;

        let numStr: string | null = null;
        let denStr: string | null = null;

        const fracMatch = part.match(/^\\frac\{([^{}]+)\}\{([^{}]+)\}$/);
        if (fracMatch) {
          numStr = fracMatch[1];
          denStr = fracMatch[2];
        }

        if (!numStr && part.startsWith('[') && part.endsWith(']')) {
          const inner = part.slice(1, -1);
          let slashIdx = -1;
          let braceDepth = 0;
          for (let i = 0; i < inner.length; i++) {
            if (inner[i] === '{') braceDepth++;
            else if (inner[i] === '}') braceDepth--;
            else if (inner[i] === '/' && braceDepth === 0) {
              slashIdx = i;
              break;
            }
          }
          if (slashIdx !== -1) {
            numStr = inner.slice(0, slashIdx).trim();
            denStr = inner.slice(slashIdx + 1).trim();
          }
        }

        if (!numStr) {
          const numFracMatch = part.match(/^(\d+(?:\.\d+)?(?:\s*(?:mm|cm|m|km|dm|kg|g|ml|l|s|min|hr|hrs|π|°))?)\s*\/\s*(\d+(?:\.\d+)?(?:\s*(?:mm|cm|m|km|dm|kg|g|ml|l|s|min|hr|hrs|π|°))?)$/);
          if (numFracMatch) {
            numStr = numFracMatch[1].trim();
            denStr = numFracMatch[2].trim();
          }
        }

        if (numStr !== null && denStr !== null) {
          return (
            <span
              key={`${hlIdx}-${pIdx}`}
              className="inline-flex flex-col text-center justify-center align-middle mx-1.5 my-1 text-[0.92em] select-text"
              style={{ verticalAlign: 'middle' }}
            >
              <span className="border-b-[1.5px] border-current px-1.5 pb-[2px] font-semibold text-center leading-none flex items-center justify-center">
                {renderInlineMath(numStr, `${hlIdx}-${pIdx}-n`)}
              </span>
              <span className="px-1.5 pt-[2px] font-semibold text-center leading-none flex items-center justify-center">
                {renderInlineMath(denStr, `${hlIdx}-${pIdx}-d`)}
              </span>
            </span>
          );
        }

        return (
          <span key={`${hlIdx}-${pIdx}`} className="inline-flex items-center align-middle mx-0.5">
            {renderInlineMath(part, `${hlIdx}-${pIdx}`)}
          </span>
        );
      });

      if (isHl) {
        return (
          <mark
            key={hlIdx}
            className="px-1.5 py-0.5 rounded font-medium select-text inline-flex items-center flex-wrap"
            style={{
              backgroundColor: highlightColor || 'rgba(250, 204, 21, 0.35)',
              color: 'inherit'
            }}
          >
            {parsedElements}
          </mark>
        );
      }

      return <span key={hlIdx} className="inline-flex items-center flex-wrap">{parsedElements}</span>;
    });
  };

  const lines = displaySource.split(/\r?\n/);
  if (lines.length <= 1) {
    const indentEm = getLineIndentEm(displaySource);
    return (
      <div
        className={`select-text inline-flex flex-wrap items-center gap-y-1 ${className}`}
        style={indentEm > 0 ? { paddingLeft: `${indentEm}em` } : undefined}
      >
        {renderFormattedTokens(displaySource.trimStart())}
      </div>
    );
  }

  const anchorEqRe = /^([^\n=≈]+?)([ \t\u00A0\u2002\u2003\u2007\u2009]+)([=≈][\s\S]*)$/;
  const wideSpaceRe = /(?:[ \t\u00A0\u2002\u2003\u2007\u2009]{2,}|\t)/;
  const contEqRe = /^[ \t\u00A0\u2002\u2003\u2007\u2009]+([=≈][\s\S]*)$/;

  type AlignedRow = { lhs: string; rhs: string; gapPx: number; idx: number; isSpacer?: boolean };
  type LineSegment =
    | { kind: 'single'; line: string; idx: number }
    | { kind: 'aligned'; rows: AlignedRow[]; idx: number };

  const segments: LineSegment[] = [];
  for (let i = 0; i < lines.length; i++) {
    const anchorMatch = lines[i].match(anchorEqRe);
    const lhsCandidate = anchorMatch ? anchorMatch[1].trim() : '';
    const hasWideGap = Boolean(anchorMatch && wideSpaceRe.test(anchorMatch[2]));
    const nextAnchorMatch = i + 1 < lines.length ? lines[i + 1].match(anchorEqRe) : null;
    const nextLhs = nextAnchorMatch ? nextAnchorMatch[1].trim() : '';
    const nextIsWideAnchor = Boolean(
      hasWideGap &&
      nextAnchorMatch &&
      wideSpaceRe.test(nextAnchorMatch[2]) &&
      nextLhs.length > 0 &&
      nextLhs.length <= 30
    );
    const nextIsCont = i + 1 < lines.length && contEqRe.test(lines[i + 1]);

    if (anchorMatch && lhsCandidate.length > 0 && lhsCandidate.length <= 30 && (nextIsCont || nextIsWideAnchor)) {
      const baseGapPx = Math.min(36, Math.max(8, anchorMatch[2].replace(/\t/g, '    ').length * 4));
      const alignedRows: AlignedRow[] = [
        {
          lhs: lhsCandidate,
          rhs: anchorMatch[3].trimStart(),
          gapPx: baseGapPx,
          idx: i
        }
      ];
      while (i + 1 < lines.length) {
        const nextCont = lines[i + 1].match(contEqRe);
        if (nextCont) {
          i++;
          alignedRows.push({
            lhs: '',
            rhs: nextCont[1].trimStart(),
            gapPx: baseGapPx,
            idx: i
          });
          continue;
        }
        const subAnchor = lines[i + 1].match(anchorEqRe);
        const subLhs = subAnchor ? subAnchor[1].trim() : '';
        const subCont = i + 2 < lines.length && contEqRe.test(lines[i + 2]);
        if (subAnchor && subLhs.length > 0 && subLhs.length <= 30 && (wideSpaceRe.test(subAnchor[2]) || subCont)) {
          i++;
          alignedRows.push({
            lhs: subLhs,
            rhs: subAnchor[3].trimStart(),
            gapPx: Math.max(baseGapPx, Math.min(36, Math.max(8, subAnchor[2].replace(/\t/g, '    ').length * 4))),
            idx: i
          });
          continue;
        }
        if (!lines[i + 1].trim() && i + 2 < lines.length) {
          const afterCont = contEqRe.test(lines[i + 2]);
          const afterAnchor = lines[i + 2].match(anchorEqRe);
          const afterLhs = afterAnchor ? afterAnchor[1].trim() : '';
          const afterSubCont = i + 3 < lines.length && contEqRe.test(lines[i + 3]);
          if (
            afterCont ||
            (afterAnchor && afterLhs.length > 0 && afterLhs.length <= 30 && (wideSpaceRe.test(afterAnchor[2]) || afterSubCont))
          ) {
            i++;
            alignedRows.push({ lhs: '', rhs: '', gapPx: baseGapPx, idx: i, isSpacer: true });
            continue;
          }
        }
        break;
      }
      segments.push({ kind: 'aligned', rows: alignedRows, idx: alignedRows[0].idx });
    } else {
      segments.push({ kind: 'single', line: lines[i], idx: i });
    }
  }

  return (
    <div className={`select-text flex flex-col gap-0.5 ${className}`}>
      {segments.map(seg => {
        if (seg.kind === 'aligned') {
          const gapPx = seg.rows.reduce((mx, r) => Math.max(mx, r.gapPx), 8);
          return (
            <div
              key={`al-${seg.idx}`}
              className="grid items-start gap-y-0.5"
              style={{ gridTemplateColumns: 'minmax(0, auto) minmax(90px, 1fr)', columnGap: `${gapPx}px` }}
            >
              {seg.rows.map(r =>
                r.isSpacer ? (
                  <div key={r.idx} className="col-span-2 min-h-[1.15em]" />
                ) : (
                  <React.Fragment key={r.idx}>
                    <div className="inline-flex flex-wrap items-center gap-y-1 min-h-[1.35em]">
                      {r.lhs ? renderFormattedTokens(r.lhs) : null}
                    </div>
                    <div className="inline-flex flex-wrap items-center gap-y-1 min-h-[1.35em]">
                      {renderFormattedTokens(r.rhs)}
                    </div>
                  </React.Fragment>
                )
              )}
            </div>
          );
        }

        const line = seg.line;
        const indentEm = getLineIndentEm(line);
        return (
          <div
            key={seg.idx}
            className="inline-flex flex-wrap items-center gap-y-1 min-h-[1.35em]"
            style={indentEm > 0 && line.trim() ? { paddingLeft: `${indentEm}em` } : undefined}
          >
            {line.trim() ? renderFormattedTokens(line.trimStart()) : '\u00A0'}
          </div>
        );
      })}
    </div>
  );
};
