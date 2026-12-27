"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  HelpCircle,
  PenLine,
} from "lucide-react";
import type { AgentClarificationQuestionAPI } from "@/types/api";

interface ClarificationCardProps {
  questions: AgentClarificationQuestionAPI[];
  status?: "pending" | "answered" | "dismissed";
  summary?: string[];
  disabled?: boolean;
  onSubmit: (summaryItems: string[], composedPrompt: string) => void;
}

interface QuestionDraft {
  selectedValues: string[];
  manualSelected: boolean;
  manualText: string;
}

function getAnswerParts(draft?: QuestionDraft): string[] {
  if (!draft) return [];
  const parts = [...draft.selectedValues];
  if (draft.manualSelected && draft.manualText.trim()) {
    parts.push(draft.manualText.trim());
  }
  return parts;
}

function resolveOptionSubmitText(opt: { label: string; value?: string }): string {
  const lbl = (opt.label || "").trim();
  const rawVal = (opt.value || "").trim();
  if (!rawVal) return lbl;
  const hasWhitespace = /\s/.test(rawVal);
  const looksLikeMachineCode =
    !hasWhitespace &&
    (rawVal.includes("_") || (/^[a-z]+(?:-[a-z]+)+$/i.test(rawVal)));
  if (looksLikeMachineCode && lbl) {
    return lbl;
  }
  return rawVal;
}

export function ClarificationCard({
  questions,
  status = "pending",
  summary,
  disabled = false,
  onSubmit,
}: ClarificationCardProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, QuestionDraft>>({});
  const manualInputRef = useRef<HTMLInputElement | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current !== null) {
        window.clearTimeout(autoAdvanceTimerRef.current);
      }
    };
  }, []);

  if (!questions || questions.length === 0) return null;

  if (status === "answered") {
    return (
      <div
        className="rounded-xl px-3 py-2 flex flex-wrap items-center gap-1.5"
        style={{
          backgroundColor: "var(--md-sys-color-surface-container-low)",
        }}
      >
        <span
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold mr-0.5"
          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
        >
          <Check
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: "var(--md-sys-color-primary)" }}
            aria-hidden="true"
          />
          <span>Pilihan dikirim:</span>
        </span>
        {(summary || []).map((chip, idx) => (
          <span
            key={`${chip}-${idx}`}
            className="inline-flex items-center px-2 py-0.5 rounded-md font-display text-[11px] font-bold"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container-high)",
              color: "var(--md-sys-color-on-surface)",
            }}
          >
            {chip}
          </span>
        ))}
      </div>
    );
  }

  if (status === "dismissed") {
    return (
      <div
        className="rounded-[14px] px-3 py-2 text-[11px] font-medium"
        style={{
          backgroundColor: "var(--md-sys-color-surface-container-low)",
          color: "var(--md-sys-color-on-surface-variant)",
        }}
      >
        Dijawab langsung lewat kolom chat
      </div>
    );
  }

  const safeStepIdx = Math.min(stepIdx, questions.length - 1);
  const currentQ = questions[safeStepIdx];
  const currentDraft: QuestionDraft = drafts[currentQ.id] || {
    selectedValues: [],
    manualSelected: false,
    manualText: "",
  };

  const answeredCount = questions.filter(
    (q) => getAnswerParts(drafts[q.id]).length > 0
  ).length;
  const canSubmit = !disabled && answeredCount > 0;

  const scheduleAdvanceToNextUnanswered = (
    nextDrafts: Record<string, QuestionDraft>
  ) => {
    if (questions.length <= 1) return;
    const nextUnanswered = questions.findIndex(
      (q, idx) => idx > safeStepIdx && getAnswerParts(nextDrafts[q.id]).length === 0
    );
    if (nextUnanswered >= 0) {
      if (autoAdvanceTimerRef.current !== null) {
        window.clearTimeout(autoAdvanceTimerRef.current);
      }
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        setStepIdx(nextUnanswered);
        autoAdvanceTimerRef.current = null;
      }, 170);
    }
  };

  const handleToggleOption = (val: string) => {
    if (disabled) return;
    setDrafts((prev) => {
      const cur = prev[currentQ.id] || {
        selectedValues: [],
        manualSelected: false,
        manualText: "",
      };
      let nextSelected: string[];
      let nextManualSelected = cur.manualSelected;

      if (currentQ.allow_multi) {
        nextSelected = cur.selectedValues.includes(val)
          ? cur.selectedValues.filter((v) => v !== val)
          : [...cur.selectedValues, val];
      } else {
        nextSelected = [val];
        nextManualSelected = false;
      }

      const nextAll: Record<string, QuestionDraft> = {
        ...prev,
        [currentQ.id]: {
          ...cur,
          selectedValues: nextSelected,
          manualSelected: nextManualSelected,
        },
      };

      if (!currentQ.allow_multi) {
        scheduleAdvanceToNextUnanswered(nextAll);
      }
      return nextAll;
    });
  };

  const handleActivateManual = () => {
    if (disabled) return;
    setDrafts((prev) => {
      const cur = prev[currentQ.id] || {
        selectedValues: [],
        manualSelected: false,
        manualText: "",
      };
      return {
        ...prev,
        [currentQ.id]: {
          ...cur,
          selectedValues: currentQ.allow_multi ? cur.selectedValues : [],
          manualSelected: true,
        },
      };
    });
    window.setTimeout(() => {
      manualInputRef.current?.focus();
    }, 20);
  };

  const handleManualChange = (val: string) => {
    setDrafts((prev) => {
      const cur = prev[currentQ.id] || {
        selectedValues: [],
        manualSelected: true,
        manualText: "",
      };
      return {
        ...prev,
        [currentQ.id]: {
          ...cur,
          selectedValues: currentQ.allow_multi ? cur.selectedValues : [],
          manualSelected: true,
          manualText: val,
        },
      };
    });
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    const summaryItems: string[] = [];
    const promptSegments: string[] = [];

    for (const q of questions) {
      const parts = getAnswerParts(drafts[q.id]);
      if (parts.length === 0) continue;
      const joined = parts.join(", ");
      summaryItems.push(joined);
      promptSegments.push(joined);
    }

    if (promptSegments.length === 0) return;
    // Compose clean natural response so backend parser + LLM understand commodity + quantity immediately.
    const composed = promptSegments.join(", ");
    onSubmit(summaryItems, composed);
  };

  const handleManualKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (!currentDraft.manualText.trim()) return;
    const nextUnanswered = questions.findIndex(
      (q, idx) => idx > safeStepIdx && getAnswerParts(drafts[q.id]).length === 0
    );
    if (nextUnanswered >= 0) {
      setStepIdx(nextUnanswered);
    } else {
      handleSubmit();
    }
  };

  return (
    <div
      className="rounded-[18px] p-3.5 space-y-3"
      style={{
        backgroundColor: "var(--md-sys-color-surface-container-high)",
        border:
          "1.5px solid color-mix(in srgb, var(--md-sys-color-primary) 42%, transparent)",
      }}
    >
      {/* HEADER + QUESTION TABS */}
      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 font-display text-[11px] font-extrabold uppercase tracking-wide"
          style={{ color: "var(--md-sys-color-primary)" }}
        >
          <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Pilih Jawaban</span>
        </span>

        {questions.length > 1 ? (
          <div className="flex items-center gap-1">
            {questions.map((q, idx) => {
              const isDone = getAnswerParts(drafts[q.id]).length > 0;
              const isCurrent = idx === safeStepIdx;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  className="inline-flex items-center gap-1 h-6 px-2 rounded-full border-none cursor-pointer font-display text-[10.5px] font-extrabold transition-colors"
                  style={{
                    backgroundColor: isCurrent
                      ? "var(--md-sys-color-primary)"
                      : isDone
                      ? "var(--md-sys-color-primary-container)"
                      : "var(--md-sys-color-surface-container)",
                    color: isCurrent
                      ? "var(--md-sys-color-on-primary)"
                      : isDone
                      ? "var(--md-sys-color-on-primary-container)"
                      : "var(--md-sys-color-on-surface-variant)",
                  }}
                >
                  {isDone && !isCurrent ? (
                    <Check className="w-3 h-3" aria-hidden="true" />
                  ) : null}
                  <span>{idx + 1}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* QUESTION TITLE */}
      <div className="space-y-0.5">
        <div
          className="font-display text-[13px] font-extrabold leading-snug"
          style={{ color: "var(--md-sys-color-on-surface)" }}
        >
          {questions.length > 1 ? `${safeStepIdx + 1}. ` : ""}
          {currentQ.question}
        </div>
        {currentQ.allow_multi ? (
          <div
            className="text-[11px]"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Bisa pilih lebih dari satu atau ketik manual
          </div>
        ) : null}
      </div>

      {/* CLICKABLE OPTION BOXES + ALWAYS-ON MANUAL INPUT BOX */}
      <div className="space-y-1.5" role="group" aria-label={currentQ.question}>
        {currentQ.options.map((opt, idx) => {
          const val = resolveOptionSubmitText(opt);
          const selected = currentDraft.selectedValues.includes(val);
          return (
            <button
              key={`${currentQ.id}-opt-${idx}`}
              type="button"
              disabled={disabled}
              onClick={() => handleToggleOption(val)}
              className="w-full flex items-start gap-2.5 px-3 py-2.5 rounded-[14px] text-left cursor-pointer transition-all duration-150"
              style={{
                backgroundColor: selected
                  ? "color-mix(in srgb, var(--md-sys-color-primary-container) 78%, var(--md-sys-color-surface-container))"
                  : "var(--md-sys-color-surface-container)",
                border: selected
                  ? "1.5px solid var(--md-sys-color-primary)"
                  : "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 38%, transparent)",
                color: "var(--md-sys-color-on-surface)",
              }}
            >
              <span
                className="w-5 h-5 rounded-md shrink-0 mt-0.5 inline-flex items-center justify-center font-display text-[10.5px] font-extrabold"
                style={{
                  backgroundColor: selected
                    ? "var(--md-sys-color-primary)"
                    : "var(--md-sys-color-surface-container-highest)",
                  color: selected
                    ? "var(--md-sys-color-on-primary)"
                    : "var(--md-sys-color-on-surface-variant)",
                }}
              >
                {selected ? (
                  <Check className="w-3 h-3" aria-hidden="true" />
                ) : (
                  idx + 1
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[12.5px] font-bold leading-snug">
                  {opt.label}
                </span>
                {opt.description ? (
                  <span
                    className="block text-[11px] leading-snug mt-0.5"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    {opt.description}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}

        {/* ALWAYS-PRESENT MANUAL TYPING OPTION BOX */}
        <div
          onClick={handleActivateManual}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              if (document.activeElement !== manualInputRef.current) {
                e.preventDefault();
                handleActivateManual();
              }
            }
          }}
          className="w-full flex items-start gap-2.5 px-3 py-2.5 rounded-[14px] text-left cursor-text transition-all duration-150"
          style={{
            backgroundColor: currentDraft.manualSelected
              ? "color-mix(in srgb, var(--md-sys-color-primary-container) 55%, var(--md-sys-color-surface-container))"
              : "var(--md-sys-color-surface-container)",
            border: currentDraft.manualSelected
              ? "1.5px solid var(--md-sys-color-primary)"
              : "1px dashed color-mix(in srgb, var(--md-sys-color-outline) 50%, transparent)",
            color: "var(--md-sys-color-on-surface)",
          }}
        >
          <span
            className="w-5 h-5 rounded-md shrink-0 mt-0.5 inline-flex items-center justify-center"
            style={{
              backgroundColor: currentDraft.manualSelected
                ? "var(--md-sys-color-primary)"
                : "var(--md-sys-color-surface-container-highest)",
              color: currentDraft.manualSelected
                ? "var(--md-sys-color-on-primary)"
                : "var(--md-sys-color-on-surface-variant)",
            }}
          >
            <PenLine className="w-3 h-3" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 space-y-1.5">
            <span className="block font-display text-[12.5px] font-bold leading-snug">
              Lainnya (ketik manual)
            </span>
            {currentDraft.manualSelected ? (
              <input
                ref={manualInputRef}
                type="text"
                disabled={disabled}
                value={currentDraft.manualText}
                onChange={(e) => handleManualChange(e.target.value)}
                onKeyDown={handleManualKeyDown}
                placeholder={
                  currentQ.manual_placeholder ||
                  "Tulis jawaban atau syarat khususmu di sini..."
                }
                className="w-full bg-transparent border-none outline-none text-[12.5px] py-0.5"
                style={{
                  color: "var(--md-sys-color-on-surface)",
                }}
              />
            ) : (
              <span
                className="block text-[11px] leading-snug"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                {currentQ.manual_placeholder ||
                  "Klik di sini untuk mengetik jawaban sendiri..."}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* FOOTER NAVIGATION + SUBMIT BUTTON */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        {questions.length > 1 ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safeStepIdx === 0}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              aria-label="Pertanyaan sebelumnya"
              className="m3-btn m3-btn-tonal m3-btn-sm"
              style={{
                minHeight: 32,
                padding: "0 8px",
                opacity: safeStepIdx === 0 ? 0.45 : 1,
              }}
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={safeStepIdx >= questions.length - 1}
              onClick={() =>
                setStepIdx((i) => Math.min(questions.length - 1, i + 1))
              }
              aria-label="Pertanyaan berikutnya"
              className="m3-btn m3-btn-tonal m3-btn-sm"
              style={{
                minHeight: 32,
                padding: "0 8px",
                opacity: safeStepIdx >= questions.length - 1 ? 0.45 : 1,
              }}
            >
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <span
            className="text-[11px]"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Klik pilihan atau ketik manual
          </span>
        )}

        <button
          type="button"
          disabled={!canSubmit}
          onClick={handleSubmit}
          className="m3-btn m3-btn-filled m3-btn-sm"
          style={{
            minHeight: 34,
            fontSize: 12,
            opacity: canSubmit ? 1 : 0.5,
          }}
        >
          <span>
            {questions.length > 1
              ? `Kirim Jawaban (${answeredCount}/${questions.length})`
              : "Kirim Jawaban"}
          </span>
          <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
