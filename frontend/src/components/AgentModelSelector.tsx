"use client";

import React, { useEffect, useState } from "react";
import { Cpu, Gauge, Sparkles } from "lucide-react";
import { agentApi } from "@/lib/api";
import type {
  AgentModelInfoAPI,
  AgentProvider,
  AgentThinkingMode,
  AgentThinkingModeOptionAPI,
} from "@/types/api";

const DEFAULT_MODELS: AgentModelInfoAPI[] = [
  {
    provider: "gemini",
    label: "Gemma 4 26B Fast",
    model: "gemma-4-26b-a4b-it",
    description: "Obrolan Cepat",
    configured: false,
    supports_vision: true,
    supports_thinking: true,
    thinking_modes: [
      { id: "fast", label: "Cepat", description: "MINIMAL · Langsung jawab cepat" },
      { id: "deep", label: "Mendalam", description: "HIGH · Penalaran penuh" },
    ],
  },
  {
    provider: "nvidia",
    label: "NVIDIA Nemotron 3.5",
    model: "nvidia/nemotron-3.5-super-vl-120b-a12b",
    description: "Analisis Dalam",
    configured: false,
    supports_vision: true,
    supports_thinking: true,
    thinking_modes: [
      { id: "fast", label: "Cepat", description: "Thinking nonaktif · Paling cepat" },
      { id: "balanced", label: "Seimbang", description: "Medium effort · Analisis terukur" },
      { id: "deep", label: "Mendalam", description: "Full thinking · Analisis detail" },
    ],
  },
];

let cachedModels: AgentModelInfoAPI[] | null = null;
let inflightModels: Promise<AgentModelInfoAPI[]> | null = null;

function loadModelsOnce(): Promise<AgentModelInfoAPI[]> {
  if (cachedModels) return Promise.resolve(cachedModels);
  if (!inflightModels) {
    inflightModels = agentApi
      .listModels()
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          cachedModels = res.data;
          return res.data;
        }
        return DEFAULT_MODELS;
      })
      .catch(() => DEFAULT_MODELS)
      .finally(() => {
        inflightModels = null;
      });
  }
  return inflightModels;
}

interface AgentModelSelectorProps {
  value: AgentProvider;
  onChange: (provider: AgentProvider) => void;
  thinkingMode?: AgentThinkingMode;
  onThinkingModeChange?: (mode: AgentThinkingMode) => void;
  disabled?: boolean;
}

export function AgentModelSelector({
  value,
  onChange,
  thinkingMode,
  onThinkingModeChange,
  disabled = false,
}: AgentModelSelectorProps) {
  const [models, setModels] = useState<AgentModelInfoAPI[]>(
    () => cachedModels ?? DEFAULT_MODELS
  );

  useEffect(() => {
    let active = true;
    void loadModelsOnce().then((list) => {
      if (active) setModels(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const activeModelInfo =
    models.find((m) => m.provider === value) ||
    DEFAULT_MODELS.find((m) => m.provider === value) ||
    DEFAULT_MODELS[0];

  const thinkingModes: AgentThinkingModeOptionAPI[] =
    activeModelInfo.thinking_modes && activeModelInfo.thinking_modes.length > 0
      ? activeModelInfo.thinking_modes
      : DEFAULT_MODELS.find((m) => m.provider === value)?.thinking_modes || [];

  const activeThinkingId: AgentThinkingMode =
    thinkingMode && thinkingModes.some((tm) => tm.id === thinkingMode)
      ? thinkingMode
      : thinkingModes[0]?.id || "fast";

  return (
    <div className="space-y-2">
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-[18px] p-1.5"
        style={{
          backgroundColor: "var(--md-sys-color-surface-container)",
        }}
        role="radiogroup"
        aria-label="Pilih mesin model AI"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 w-full">
          {models.map((item) => {
            const selected = value === item.provider;
            const isNvidia = item.provider === "nvidia";
            return (
              <button
                key={item.provider}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={disabled}
                onClick={() => {
                  onChange(item.provider);
                  if (onThinkingModeChange) {
                    const nextModes =
                      item.thinking_modes ||
                      DEFAULT_MODELS.find((d) => d.provider === item.provider)
                        ?.thinking_modes ||
                      [];
                    if (
                      thinkingMode &&
                      !nextModes.some((tm) => tm.id === thinkingMode)
                    ) {
                      onThinkingModeChange(nextModes[0]?.id || "fast");
                    }
                  }
                }}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-[14px] text-left transition-all duration-200 cursor-pointer border-none disabled:opacity-60"
                style={{
                  backgroundColor: selected
                    ? "var(--md-sys-color-primary-container)"
                    : "transparent",
                  color: selected
                    ? "var(--md-sys-color-on-primary-container)"
                    : "var(--md-sys-color-on-surface-variant)",
                }}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-7 h-7 rounded-xl shrink-0 inline-flex items-center justify-center"
                    style={{
                      backgroundColor: selected
                        ? "var(--md-sys-color-primary)"
                        : "var(--md-sys-color-surface-container-high)",
                      color: selected
                        ? "var(--md-sys-color-on-primary)"
                        : "var(--md-sys-color-on-surface-variant)",
                    }}
                  >
                    {isNvidia ? (
                      <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-xs font-extrabold truncate">
                      {item.label}
                    </span>
                    <span className="block text-[11px] opacity-80 truncate">
                      {item.description}
                    </span>
                  </span>
                </span>

                <span
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-display text-[10px] font-bold"
                  style={{
                    backgroundColor: item.configured
                      ? "var(--md-sys-color-secondary-container)"
                      : "var(--md-sys-color-surface-container-highest)",
                    color: item.configured
                      ? "var(--md-sys-color-on-secondary-container)"
                      : "var(--md-sys-color-on-surface-variant)",
                  }}
                  title={
                    item.configured
                      ? `API Key ${item.label} aktif`
                      : `API Key belum diisi — memakai Mode Cepat SQL`
                  }
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{
                      backgroundColor: item.configured
                        ? "var(--md-sys-color-primary)"
                        : "var(--md-sys-color-outline)",
                    }}
                  />
                  <span>{item.configured ? "Live" : "SQL"}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* DYNAMIC NATIVE THINKING MODE SELECTOR PER MODEL */}
      {onThinkingModeChange && thinkingModes.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 px-1">
          <span
            className="inline-flex items-center gap-1 font-display text-[11px] font-bold mr-1"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mode Thinking:</span>
          </span>
          {thinkingModes.map((tm) => {
            const active = activeThinkingId === tm.id;
            return (
              <button
                key={tm.id}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                title={tm.description}
                onClick={() => onThinkingModeChange(tm.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-display text-[11px] font-bold border-none cursor-pointer transition-colors disabled:opacity-60"
                style={{
                  backgroundColor: active
                    ? "var(--md-sys-color-secondary-container)"
                    : "var(--md-sys-color-surface-container)",
                  color: active
                    ? "var(--md-sys-color-on-secondary-container)"
                    : "var(--md-sys-color-on-surface-variant)",
                }}
              >
                <span>{tm.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
