"use client";

import React, { useEffect, useState } from "react";
import { Brain, Database, Zap } from "lucide-react";
import { ThoughtLine } from "@/components/ThoughtLine";

interface AgentThinkingStepperProps {
  loading: boolean;
  pendingSteps: string[];
  completedSteps?: string[];
  toolsUsed?: string[];
  provider?: string;
  model?: string;
  thinking?: string;
  isFallback?: boolean;
  cached?: boolean;
}

const TOOL_LABELS: Record<string, string> = {
  get_market_price: "Cek Harga Pasar DB",
  search_farmers_db: "Cari Petani DB",
  get_buyer_segments: "Analisis Segmen Pembeli",
};

function providerBadgeLabel(
  provider?: string,
  isFallback?: boolean,
  cached?: boolean
): string {
  if (isFallback) return "Mode Cepat SQL";
  const base =
    provider === "nvidia" ? "NVIDIA Nemotron 3.5" : "Gemma 4 26B Fast";
  return cached ? `${base} (Cache)` : base;
}

export function AgentThinkingStepper({
  loading,
  pendingSteps,
  completedSteps = [],
  toolsUsed = [],
  provider,
  model,
  thinking,
  isFallback = false,
  cached = false,
}: AgentThinkingStepperProps) {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (!loading) return;
    let idx = 0;
    const resetTimer = window.setTimeout(() => setActiveIdx(0), 0);
    const interval = window.setInterval(() => {
      idx = Math.min(idx + 1, Math.max(0, pendingSteps.length - 1));
      setActiveIdx(idx);
    }, 900);
    return () => {
      window.clearTimeout(resetTimer);
      window.clearInterval(interval);
    };
  }, [loading, pendingSteps.length]);

  const visibleSteps = loading
    ? pendingSteps.slice(0, activeIdx + 1)
    : completedSteps;

  if (!loading && visibleSteps.length === 0) return null;

  const activeEngineLabel =
    provider === "nvidia" ? "NVIDIA Nemotron 3.5" : "Gemma 4 26B Fast";

  return (
    <div
      className="rounded-[20px] p-4 space-y-3"
      style={{
        backgroundColor: "var(--md-sys-color-surface-container)",
      }}
      aria-live="polite"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <ThoughtLine
            working={loading}
            label={`${activeEngineLabel} sedang berpikir…`}
            doneLabel="Berpikir selama"
            steps={visibleSteps}
            collapsible={true}
            collapseOnSettle={false}
            fontSize={13.5}
          />
        </div>

        {!loading ? (
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {toolsUsed.map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-display text-[10.5px] font-bold"
                style={{
                  backgroundColor: "var(--md-sys-color-surface-container-high)",
                  color: "var(--md-sys-color-on-surface-variant)",
                }}
              >
                <Database className="w-3 h-3" aria-hidden="true" />
                <span>{TOOL_LABELS[t] || t}</span>
              </span>
            ))}
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-display text-[10.5px] font-bold"
              title={model || activeEngineLabel}
              style={{
                backgroundColor: isFallback
                  ? "var(--md-sys-color-tertiary-container)"
                  : "var(--md-sys-color-primary-container)",
                color: isFallback
                  ? "var(--md-sys-color-on-tertiary-container)"
                  : "var(--md-sys-color-on-primary-container)",
              }}
            >
              <Zap className="w-3 h-3" aria-hidden="true" />
              <span>{providerBadgeLabel(provider, isFallback, cached)}</span>
            </span>
          </div>
        ) : null}
      </div>

      {!loading && thinking && thinking.trim() ? (
        <details
          className="rounded-2xl px-3 py-2 text-xs"
          style={{
            backgroundColor: "var(--md-sys-color-surface-container-low)",
            color: "var(--md-sys-color-on-surface-variant)",
          }}
        >
          <summary className="cursor-pointer font-display font-bold inline-flex items-center gap-1.5 select-none">
            <Brain className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lihat Penalaran Model (Thinking)</span>
          </summary>
          <p className="mt-2 mb-0 whitespace-pre-line leading-relaxed opacity-90">
            {thinking}
          </p>
        </details>
      ) : null}
    </div>
  );
}
