"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { stagger, useAnimate, useReducedMotion } from "motion/react";

interface AIMarkdownTextProps {
  text: string;
  animate?: boolean;
  filter?: boolean;
  duration?: number;
  onDone?: () => void;
}

function normalizeDisplayText(raw: string): string {
  return raw
    .replace(/\bMutu\s+GRADE_A\b/gi, "Mutu A")
    .replace(/\bMutu\s+GRADE_B\b/gi, "Mutu B")
    .replace(/\bMutu\s+GRADE_CURAH\b/gi, "Curah")
    .replace(/\bGRADE_A\b/g, "Mutu A")
    .replace(/\bGRADE_B\b/g, "Mutu B")
    .replace(/\bGRADE_CURAH\b/g, "Curah");
}

function renderWordSpans(
  rawText: string,
  keyPrefix: string,
  animateWords: boolean,
  filter: boolean
): React.ReactNode {
  if (!animateWords) return rawText;
  const parts = rawText.split(/(\s+)/);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (/^\s+$/.test(part)) {
      return <React.Fragment key={`${keyPrefix}-sp-${idx}`}>{part}</React.Fragment>;
    }
    return (
      <span
        key={`${keyPrefix}-w-${idx}`}
        data-tge-word=""
        className="opacity-0 will-change-[opacity,filter]"
        style={{
          filter: filter ? "blur(10px)" : "none",
        }}
      >
        {part}
      </span>
    );
  });
}

function renderInline(
  line: string,
  keyPrefix: string,
  animateWords = false,
  filter = true
): React.ReactNode[] {
  const normalizedLine = normalizeDisplayText(line);
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = pattern.exec(normalizedLine)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(
        <React.Fragment key={`${keyPrefix}-t-${tokenIdx++}`}>
          {renderWordSpans(
            normalizedLine.slice(lastIdx, match.index),
            `${keyPrefix}-p-${tokenIdx}`,
            animateWords,
            filter
          )}
        </React.Fragment>
      );
    }
    const raw = match[0];
    const key = `${keyPrefix}-${tokenIdx++}`;
    if (raw.startsWith("**") && raw.endsWith("**")) {
      nodes.push(
        <strong
          key={key}
          className="font-bold"
          style={{ color: "var(--md-sys-color-on-surface)" }}
        >
          {renderWordSpans(raw.slice(2, -2), `${key}-b`, animateWords, filter)}
        </strong>
      );
    } else if (raw.startsWith("*") && raw.endsWith("*")) {
      nodes.push(
        <em key={key} className="italic opacity-95">
          {renderWordSpans(raw.slice(1, -1), `${key}-i`, animateWords, filter)}
        </em>
      );
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      nodes.push(
        <code
          key={key}
          className="font-mono text-[11.5px] px-1.5 py-0.5 rounded-md"
          style={{
            backgroundColor: "var(--md-sys-color-surface-container-high)",
            color: "var(--md-sys-color-on-surface)",
          }}
        >
          {renderWordSpans(raw.slice(1, -1), `${key}-c`, animateWords, filter)}
        </code>
      );
    }
    lastIdx = pattern.lastIndex;
  }

  if (lastIdx < normalizedLine.length) {
    nodes.push(
      <React.Fragment key={`${keyPrefix}-tail-${tokenIdx++}`}>
        {renderWordSpans(
          normalizedLine.slice(lastIdx),
          `${keyPrefix}-end`,
          animateWords,
          filter
        )}
      </React.Fragment>
    );
  }

  return nodes;
}

type TableAlign = "left" | "center" | "right";

type Block =
  | { type: "p"; lines: string[] }
  | { type: "h"; level: number; text: string }
  | { type: "hr" }
  | { type: "quote"; lines: string[] }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | {
      type: "table";
      headers: string[];
      alignments: TableAlign[];
      rows: string[][];
    };

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("-") || !trimmed.includes("|")) return false;
  const cells = splitTableRow(trimmed);
  if (cells.length < 2) return false;
  return cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseTableAlignments(line: string): TableAlign[] {
  return splitTableRow(line).map((c) => {
    const left = c.startsWith(":");
    const right = c.endsWith(":");
    if (left && right) return "center";
    if (right) return "right";
    return "left";
  });
}

function isLikelyTableRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || !trimmed.includes("|")) return false;
  // Require either leading/trailing pipe or at least 2 cells
  if (trimmed.startsWith("|") || trimmed.endsWith("|")) return true;
  return splitTableRow(trimmed).length >= 2;
}

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      if (blocks.length > 0 && blocks[blocks.length - 1].type === "p") {
        // Blank line closes paragraph; next line opens new block
        blocks.push({ type: "p", lines: [] });
      }
      continue;
    }

    // Markdown pipe table (header row + separator row + 0..N body rows)
    if (
      isLikelyTableRow(line) &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      const alignments = parseTableAlignments(lines[i + 1]);
      const rows: string[][] = [];
      let j = i + 2;
      while (j < lines.length) {
        const nextLine = lines[j].trim();
        if (!nextLine || !isLikelyTableRow(nextLine) || isTableSeparator(nextLine)) {
          break;
        }
        const cells = splitTableRow(nextLine);
        // Normalize column count to header count
        const normalized = headers.map((_, colIdx) => cells[colIdx] ?? "");
        rows.push(normalized);
        j++;
      }
      blocks.push({ type: "table", headers, alignments, rows });
      i = j - 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      blocks.push({ type: "hr" });
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        type: "h",
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      continue;
    }

    // Blockquote (> ...)
    const quoteMatch = line.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === "quote") {
        prev.lines.push(quoteMatch[1]);
      } else {
        blocks.push({ type: "quote", lines: [quoteMatch[1]] });
      }
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === "ul") {
        prev.items.push(bulletMatch[1]);
      } else {
        blocks.push({ type: "ul", items: [bulletMatch[1]] });
      }
      continue;
    }

    const numMatch = line.match(/^\d+\.\s+(.+)$/);
    if (numMatch) {
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === "ol") {
        prev.items.push(numMatch[1]);
      } else {
        blocks.push({ type: "ol", items: [numMatch[1]] });
      }
      continue;
    }

    const prev = blocks[blocks.length - 1];
    if (prev && prev.type === "p") {
      prev.lines.push(line);
    } else {
      blocks.push({ type: "p", lines: [line] });
    }
  }

  return blocks.filter((b) => {
    if (b.type === "p" || b.type === "quote") return b.lines.length > 0;
    if (b.type === "ul" || b.type === "ol") return b.items.length > 0;
    if (b.type === "table") return b.headers.length > 0;
    return true;
  });
}

export function AIMarkdownText({
  text,
  animate = false,
  filter = true,
  duration = 0.5,
  onDone,
}: AIMarkdownTextProps) {
  const [scope, animateScope] = useAnimate();
  const shouldReduceMotion = useReducedMotion();
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const animateWords = animate && !shouldReduceMotion;
  const blocks = useMemo(() => parseBlocks(text), [text]);

  useEffect(() => {
    if (!animate) return;
    if (shouldReduceMotion) {
      const t = window.setTimeout(() => {
        onDoneRef.current?.();
      }, 0);
      return () => window.clearTimeout(t);
    }
    if (!scope.current) return;

    const wordNodes = scope.current.querySelectorAll("[data-tge-word]");
    if (wordNodes.length === 0) {
      onDoneRef.current?.();
      return;
    }

    // Scale stagger smoothly so short replies feel deliberate (like Aceternity TextGenerateEffect)
    // while long multi-item tables finish crisply without making the user wait.
    const wordDelay = Math.min(0.055, Math.max(0.016, 2.2 / wordNodes.length));
    let cancelled = false;

    const controls = animateScope(
      "[data-tge-word]",
      {
        opacity: 1,
        filter: filter ? "blur(0px)" : "none",
      },
      {
        duration: duration || 0.5,
        delay: stagger(wordDelay),
      }
    );

    void controls.then(() => {
      if (!cancelled) {
        onDoneRef.current?.();
      }
    });

    return () => {
      cancelled = true;
      controls.stop();
    };
  }, [animate, animateScope, duration, filter, scope, shouldReduceMotion, text]);

  return (
    <div
      ref={scope}
      className="space-y-3 text-[13.5px] leading-[1.66]"
      style={{ color: "var(--md-sys-color-on-surface)" }}
    >
      {blocks.map((block, bIdx) => {
        if (block.type === "table") {
          return (
            <div
              key={bIdx}
              className="rounded-2xl overflow-x-auto my-1"
              style={{
                backgroundColor: "var(--md-sys-color-surface-container)",
                border:
                  "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 42%, transparent)",
              }}
            >
              <table className="w-full border-collapse text-[12px] leading-snug">
                <thead>
                  <tr
                    style={{
                      backgroundColor:
                        "var(--md-sys-color-surface-container-high)",
                      borderBottom:
                        "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 45%, transparent)",
                    }}
                  >
                    {block.headers.map((header, hIdx) => (
                      <th
                        key={hIdx}
                        className="font-display font-extrabold px-2.5 py-2 whitespace-nowrap"
                        style={{
                          textAlign: block.alignments[hIdx] || "left",
                          color: "var(--md-sys-color-on-surface-variant)",
                        }}
                      >
                        {renderInline(
                          header,
                          `th-${bIdx}-${hIdx}`,
                          animateWords,
                          filter
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      style={{
                        borderTop:
                          rIdx > 0
                            ? "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 28%, transparent)"
                            : undefined,
                      }}
                    >
                      {row.map((cell, cIdx) => {
                        const isNumeric = /^(\*\*)?(rp|[\d.,]+\s*(kg|%|km))/i.test(
                          cell.trim()
                        );
                        return (
                          <td
                            key={cIdx}
                            className={`px-2.5 py-2 align-top${
                              isNumeric ? " num whitespace-nowrap" : ""
                            }`}
                            style={{
                              textAlign: block.alignments[cIdx] || "left",
                              color: "var(--md-sys-color-on-surface)",
                            }}
                          >
                            {renderInline(
                              cell,
                              `td-${bIdx}-${rIdx}-${cIdx}`,
                              animateWords,
                              filter
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === "hr") {
          return (
            <hr
              key={bIdx}
              className="my-2 border-0 h-px"
              style={{
                backgroundColor:
                  "color-mix(in srgb, var(--md-sys-color-outline-variant) 40%, transparent)",
              }}
            />
          );
        }

        if (block.type === "h") {
          return (
            <div
              key={bIdx}
              className={`font-display font-extrabold m-0 ${
                block.level <= 2 ? "text-[14.5px]" : "text-[13.5px]"
              }`}
              style={{ color: "var(--md-sys-color-on-surface)" }}
            >
              {renderInline(block.text, `h-${bIdx}`, animateWords, filter)}
            </div>
          );
        }

        if (block.type === "quote") {
          return (
            <blockquote
              key={bIdx}
              className="m-0 pl-3 py-1.5 rounded-r-xl text-[12.5px]"
              style={{
                borderLeft: "2.5px solid var(--md-sys-color-primary)",
                backgroundColor: "var(--md-sys-color-surface-container-low)",
                color: "var(--md-sys-color-on-surface-variant)",
              }}
            >
              {block.lines.map((ln, i) => (
                <React.Fragment key={i}>
                  {i > 0 ? <br /> : null}
                  {renderInline(ln, `q-${bIdx}-${i}`, animateWords, filter)}
                </React.Fragment>
              ))}
            </blockquote>
          );
        }

        if (block.type === "ul") {
          return (
            <ul key={bIdx} className="my-1 pl-4 space-y-1.5 list-disc">
              {block.items.map((item, i) => (
                <li key={i} className="pl-0.5">
                  {renderInline(item, `ul-${bIdx}-${i}`, animateWords, filter)}
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === "ol") {
          return (
            <ol key={bIdx} className="my-1 pl-4 space-y-1.5 list-decimal">
              {block.items.map((item, i) => (
                <li key={i} className="pl-0.5">
                  {renderInline(item, `ol-${bIdx}-${i}`, animateWords, filter)}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={bIdx} className="m-0">
            {block.lines.map((ln, i) => (
              <React.Fragment key={i}>
                {i > 0 ? <br /> : null}
                {renderInline(ln, `p-${bIdx}-${i}`, animateWords, filter)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
