"use client";

import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ComponentType,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import {
  ArrowUp,
  Check,
  ChevronDown,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import "./PromptBar.css";

export interface PromptBarSource {
  key: string;
  name: string;
  description?: string;
  icon?: ComponentType<{ className?: string }>;
  attach?: boolean;
}

export interface PromptBarCommand {
  key: string;
  name: string;
  description?: string;
  template?: string;
}

export interface PromptBarModel {
  key: string;
  name: string;
  tag?: string;
  description?: string;
  live?: boolean;
}

export interface PromptBarEffortOption {
  id: string;
  label: string;
  description?: string;
}

export interface PromptBarAttachment {
  id: string;
  name: string;
  sizeLabel?: string;
  previewUrl?: string;
  dataUrl?: string;
}

export interface PromptBarSendMeta {
  attachments: PromptBarAttachment[];
  sources: string[];
  model: PromptBarModel;
  effort: string;
}

export interface PromptBarProps {
  value?: string;
  onValueChange?: (next: string) => void;
  placeholder?: string;
  sources?: PromptBarSource[];
  commands?: PromptBarCommand[];
  models: PromptBarModel[];
  efforts?: (string | PromptBarEffortOption)[];
  defaultModelKey?: string;
  defaultEffort?: string;
  busy?: boolean;
  listening?: boolean;
  attachments?: PromptBarAttachment[];
  onRemoveAttachment?: (id: string) => void;
  onSend: (text: string, meta: PromptBarSendMeta) => void | Promise<void>;
  onStop?: () => void;
  onAttach?: () => void;
  onDictate?: () => void;
  onModelChange?: (modelKey: string) => void;
  onEffortChange?: (effortId: string) => void;
  radius?: number;
  maxRows?: number;
  morphDuration?: number;
  squash?: number;
  tilt?: number;
  pressScale?: number;
  sparkColor?: string;
  className?: string;
}

type OpenMenu = null | "sources" | "models" | "efforts";

const BREEZE_LEAVES = [
  { top: "22%", size: 11, dur: "8.4s", delay: "-1.2s", sway: "4px", flut: "3.2s", alpha: "0.26" },
  { top: "54%", size: 9, dur: "9.8s", delay: "-4.9s", sway: "-4px", flut: "3.8s", alpha: "0.20" },
  { top: "36%", size: 10, dur: "7.8s", delay: "-6.6s", sway: "3px", flut: "3.4s", alpha: "0.22" },
] as const;

export function PromptBar({
  value,
  onValueChange,
  placeholder = "Tanya kebutuhan panen atau harga...",
  sources = [],
  commands = [],
  models,
  efforts = ["Cepat", "Seimbang", "Mendalam"],
  defaultModelKey,
  defaultEffort,
  busy = false,
  listening = false,
  attachments = [],
  onRemoveAttachment,
  onSend,
  onStop,
  onAttach,
  onDictate,
  onModelChange,
  onEffortChange,
  radius = 22,
  maxRows = 5,
  morphDuration = 240,
  squash = 0.12,
  tilt = 8,
  pressScale = 0.96,
  sparkColor,
  className = "",
}: PromptBarProps) {
  const [internalText, setInternalText] = useState("");
  const text = value !== undefined ? value : internalText;
  const setText = (next: string) => {
    if (value === undefined) setInternalText(next);
    onValueChange?.(next);
  };
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const normalizedEfforts = useMemo<PromptBarEffortOption[]>(
    () =>
      efforts.map((ef) =>
        typeof ef === "string" ? { id: ef, label: ef } : ef
      ),
    [efforts]
  );

  const [selectedModelKey, setSelectedModelKey] = useState(
    () => defaultModelKey || models[0]?.key || ""
  );
  const [selectedEffortId, setSelectedEffortId] = useState(
    () => defaultEffort || normalizedEfforts[0]?.id || ""
  );
  const [activeSources, setActiveSources] = useState<string[]>([]);
  const [cmdIndex, setCmdIndex] = useState(0);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const sliderTrackRef = useRef<HTMLDivElement | null>(null);

  const activeModel = useMemo(
    () => models.find((m) => m.key === selectedModelKey) || models[0],
    [models, selectedModelKey]
  );

  const activeEffortOption = useMemo(
    () =>
      normalizedEfforts.find((ef) => ef.id === selectedEffortId) ||
      normalizedEfforts[0],
    [normalizedEfforts, selectedEffortId]
  );

  // Slash command matching when user types "/" at start of message
  const slashMatches = useMemo(() => {
    if (!commands.length || !text.startsWith("/") || text.includes(" ")) {
      return [];
    }
    const q = text.slice(1).toLowerCase();
    return commands.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.key.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q))
    );
  }, [commands, text]);

  const showSlashMenu = slashMatches.length > 0 && !busy;

  // Auto-grow textarea up to maxRows (never collapse to 0px while hidden)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (!text) {
      el.style.height = "";
      el.style.overflowY = "hidden";
      return;
    }
    el.style.height = "auto";
    if (el.scrollHeight <= 0) {
      el.style.height = "";
      return;
    }
    const lineHeight = 20;
    const maxHeight = maxRows * lineHeight + 24;
    const nextHeight = Math.max(44, Math.min(el.scrollHeight, maxHeight));
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [text, maxRows]);

  // Close popovers on outside click or Escape
  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: globalThis.MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [openMenu]);

  const handlePointerMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = shellRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100;
    const y = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 100;
    el.style.setProperty("--pb-mx", `${x.toFixed(1)}%`);
    el.style.setProperty("--pb-my", `${y.toFixed(1)}%`);
  };

  const applySlashCommand = (cmd: PromptBarCommand) => {
    const nextText = cmd.template ?? `${cmd.name} `;
    setText(nextText);
    setCmdIndex(0);
    textareaRef.current?.focus();
  };

  const toggleSource = (src: PromptBarSource) => {
    if (src.attach) {
      setOpenMenu(null);
      onAttach?.();
      return;
    }
    setActiveSources((prev) =>
      prev.includes(src.key)
        ? prev.filter((k) => k !== src.key)
        : [...prev, src.key]
    );
    setOpenMenu(null);
  };

  const handleSelectModel = (key: string) => {
    setSelectedModelKey(key);
    onModelChange?.(key);
    setOpenMenu(null);
  };

  const canSend = (text.trim().length > 0 || attachments.length > 0) && !busy;

  const triggerSend = () => {
    const trimmed = text.trim();
    if ((!trimmed && attachments.length === 0) || busy || !activeModel) return;
    setText("");
    setOpenMenu(null);
    void onSend(trimmed, {
      attachments,
      sources: activeSources,
      model: activeModel,
      effort: activeEffortOption?.id || "",
    });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (showSlashMenu) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setCmdIndex((i) => (i + 1) % slashMatches.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setCmdIndex((i) => (i - 1 + slashMatches.length) % slashMatches.length);
        return;
      }
      if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) {
        e.preventDefault();
        const picked = slashMatches[cmdIndex % slashMatches.length];
        if (picked) applySlashCommand(picked);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setText("");
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      triggerSend();
    }
  };

  const activeEffortIndex = useMemo(() => {
    if (!activeEffortOption) return 0;
    const idx = normalizedEfforts.findIndex(
      (ef) => ef.id === activeEffortOption.id
    );
    return idx >= 0 ? idx : 0;
  }, [normalizedEfforts, activeEffortOption]);

  const selectEffortByIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(normalizedEfforts.length - 1, idx));
    const picked = normalizedEfforts[clamped];
    if (!picked) return;
    setSelectedEffortId(picked.id);
    onEffortChange?.(picked.id);
  };

  const updateSliderFromClientX = (clientX: number) => {
    const track = sliderTrackRef.current;
    if (!track || normalizedEfforts.length <= 1) return;
    const rect = track.getBoundingClientRect();
    const inset = 16;
    const usable = Math.max(1, rect.width - inset * 2);
    const ratio = Math.min(1, Math.max(0, (clientX - (rect.left + inset)) / usable));
    const snapped = Math.round(ratio * (normalizedEfforts.length - 1));
    selectEffortByIndex(snapped);
  };

  const handleSliderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSliderFromClientX(e.clientX);
  };

  const handleSliderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateSliderFromClientX(e.clientX);
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      selectEffortByIndex(activeEffortIndex + 1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      selectEffortByIndex(activeEffortIndex - 1);
    }
  };

  const sliderCount = normalizedEfforts.length;
  const sliderRatio = sliderCount > 1 ? activeEffortIndex / (sliderCount - 1) : 1;
  const isMaxEffort = sliderCount > 1 && activeEffortIndex === sliderCount - 1;

  const rootStyle = {
    "--pb-radius": `${radius}px`,
    "--pb-morph": `${morphDuration}ms`,
    "--pb-squash": String(squash),
    "--pb-tilt": `${tilt}deg`,
    "--pb-press": String(pressScale),
    ...(sparkColor ? { "--pb-spark": sparkColor } : {}),
  } as CSSProperties;

  return (
    <div ref={rootRef} className={`pb-root ${className}`} style={rootStyle}>
      {/* SLASH COMMANDS POPOVER */}
      {showSlashMenu ? (
        <div
          className="pb-popover pb-popover--full"
          role="listbox"
          aria-label="Perintah cepat"
        >
          <div
            className="px-2.5 py-1 font-display text-[10px] font-bold uppercase tracking-wider"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Perintah Cepat
          </div>
          {slashMatches.map((cmd, idx) => (
            <button
              key={cmd.key}
              type="button"
              role="option"
              aria-selected={idx === cmdIndex % slashMatches.length}
              onClick={() => applySlashCommand(cmd)}
              className={`pb-menu-item ${
                idx === cmdIndex % slashMatches.length
                  ? "pb-menu-item--focused"
                  : ""
              }`}
            >
              <div className="min-w-0">
                <div className="font-display text-xs font-extrabold">
                  {cmd.name}
                </div>
                {cmd.description ? (
                  <div
                    className="text-[11px] truncate"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    {cmd.description}
                  </div>
                ) : null}
              </div>
            </button>
          ))}
        </div>
      ) : null}

      {/* SOURCES (+) POPOVER */}
      {openMenu === "sources" && sources.length > 0 ? (
        <div className="pb-popover" role="menu" aria-label="Sumber & lampiran">
          <div
            className="px-2.5 py-1 font-display text-[10px] font-bold uppercase tracking-wider"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Sumber &amp; Lampiran
          </div>
          {sources.map((src) => {
            const Icon = src.icon || Paperclip;
            const active = activeSources.includes(src.key);
            return (
              <button
                key={src.key}
                type="button"
                role="menuitem"
                onClick={() => toggleSource(src)}
                className={`pb-menu-item ${active ? "pb-menu-item--selected" : ""}`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-xl shrink-0 inline-flex items-center justify-center"
                    style={{
                      backgroundColor: active
                        ? "var(--md-sys-color-primary-container)"
                        : "var(--md-sys-color-surface-container)",
                      color: active
                        ? "var(--md-sys-color-on-primary-container)"
                        : "var(--md-sys-color-on-surface-variant)",
                    }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-xs font-bold truncate">
                      {src.name}
                    </span>
                    {src.description ? (
                      <span
                        className="block text-[10.5px] truncate"
                        style={{
                          color: "var(--md-sys-color-on-surface-variant)",
                        }}
                      >
                        {src.description}
                      </span>
                    ) : null}
                  </span>
                </span>
                {active ? (
                  <Check
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: "var(--md-sys-color-primary)" }}
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* MODEL PICKER POPOVER */}
      {openMenu === "models" && models.length > 0 ? (
        <div className="pb-popover" role="menu" aria-label="Pilih model AI">
          <div
            className="px-2.5 py-1 font-display text-[10px] font-bold uppercase tracking-wider"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Mesin Agent AI
          </div>
          {models.map((m) => {
            const selected = activeModel?.key === m.key;
            return (
              <button
                key={m.key}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => handleSelectModel(m.key)}
                className={`pb-menu-item ${selected ? "pb-menu-item--selected" : ""}`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-xs font-extrabold truncate">
                      {m.name}
                    </span>
                    {m.tag ? (
                      <span
                        className="text-[9.5px] font-display font-bold px-1.5 py-0.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: m.live
                            ? "var(--md-sys-color-secondary-container)"
                            : "var(--md-sys-color-surface-container)",
                          color: m.live
                            ? "var(--md-sys-color-on-secondary-container)"
                            : "var(--md-sys-color-on-surface-variant)",
                        }}
                      >
                        {m.tag}
                      </span>
                    ) : null}
                  </div>
                  {m.description ? (
                    <div
                      className="text-[10.5px] truncate mt-0.5"
                      style={{
                        color: "var(--md-sys-color-on-surface-variant)",
                      }}
                    >
                      {m.description}
                    </div>
                  ) : null}
                </div>
                {selected ? (
                  <Check
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: "var(--md-sys-color-primary)" }}
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* EFFORT / THINKING MODE SLIDER POPOVER */}
      {openMenu === "efforts" && activeEffortOption && sliderCount > 0 ? (
        <div
          className="pb-popover pb-popover--center pb-slider-card"
          role="dialog"
          aria-label="Atur mode thinking AI"
        >
          <div className="pb-slider-head">
            <div className="pb-slider-title font-display">
              {activeEffortOption.label}
            </div>
          </div>

          <div
            ref={sliderTrackRef}
            role="slider"
            tabIndex={0}
            aria-label={`Mode thinking ${activeModel?.name || "AI"}`}
            aria-valuemin={0}
            aria-valuemax={Math.max(0, sliderCount - 1)}
            aria-valuenow={activeEffortIndex}
            aria-valuetext={activeEffortOption.label}
            onPointerDown={handleSliderPointerDown}
            onPointerMove={handleSliderPointerMove}
            onKeyDown={handleSliderKeyDown}
            className="pb-slider-track"
          >
            <div
              className="pb-slider-fill"
              style={{
                width: `calc(32px + (100% - 32px) * ${sliderRatio})`,
              }}
              aria-hidden="true"
            />
            {normalizedEfforts.map((ef, i) => {
              const dotRatio = sliderCount > 1 ? i / (sliderCount - 1) : 0.5;
              const isCurrent = i === activeEffortIndex;
              const isPassed = i < activeEffortIndex;
              return (
                <span
                  key={ef.id}
                  className={`pb-slider-dot ${
                    isCurrent
                      ? "pb-slider-dot--active"
                      : isPassed
                      ? "pb-slider-dot--passed"
                      : ""
                  }`}
                  style={{
                    left: `calc(16px + (100% - 32px) * ${dotRatio})`,
                  }}
                  aria-hidden="true"
                />
              );
            })}
            <span
              className="pb-slider-thumb"
              style={{
                left: `calc(16px + (100% - 32px) * ${sliderRatio})`,
              }}
              aria-hidden="true"
            />
          </div>
        </div>
      ) : null}

      {/* MAIN PROMPT SHELL */}
      <div
        ref={shellRef}
        onMouseMove={handlePointerMove}
        className={`pb-shell ${busy ? "pb-shell--busy" : ""}`}
      >
        <div className="pb-spark-ring" aria-hidden="true" />

        {/* SUBTLE WIND GUST LINES + CALM DRIFTING LEAVES AT HIGHEST THINKING MODE */}
        <div
          className={`pb-breeze-layer ${
            isMaxEffort ? "pb-breeze-layer--on" : ""
          }`}
          aria-hidden="true"
        >
          {isMaxEffort ? (
            <>
              <svg
                className="pb-wind-svg"
                viewBox="0 0 360 96"
                preserveAspectRatio="none"
              >
                <path
                  className="pb-wind-gust"
                  d="M -24 28 C 52 22, 118 34, 198 25 C 254 19, 304 28, 344 19 C 354 17, 360 12, 354 9"
                  style={
                    { "--pb-gdur": "5.8s", "--pb-gdelay": "-0.6s" } as CSSProperties
                  }
                />
                <path
                  className="pb-wind-gust"
                  d="M -30 60 C 48 66, 128 52, 212 61 C 272 67, 316 56, 364 58"
                  style={
                    { "--pb-gdur": "7.2s", "--pb-gdelay": "-3.4s" } as CSSProperties
                  }
                />
              </svg>
              {BREEZE_LEAVES.map((leaf, idx) => (
                <span
                  key={idx}
                  className="pb-leaf"
                  style={
                    {
                      "--pb-ltop": leaf.top,
                      "--pb-lsize": `${leaf.size}px`,
                      "--pb-ldur": leaf.dur,
                      "--pb-ldelay": leaf.delay,
                      "--pb-lsway": leaf.sway,
                      "--pb-lflut": leaf.flut,
                      "--pb-lalpha": leaf.alpha,
                    } as CSSProperties
                  }
                >
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20.4 3.6C14.8 3.2 9.4 5.5 6.3 9.7C3.8 13.1 3.4 17.2 4.4 20.1C7.3 21.1 11.4 20.7 14.8 18.2C19 15.1 21.3 9.7 20.9 4.1C20.9 3.8 20.7 3.6 20.4 3.6ZM7.4 17.6C9.2 14.4 12.1 11.4 15.8 9.2C12.7 12.1 10.3 15 8.8 18.2C8.3 18 7.8 17.8 7.4 17.6Z" />
                  </svg>
                </span>
              ))}
            </>
          ) : null}
        </div>

        {/* ACTIVE ATTACHMENTS & SOURCE CHIPS */}
        {attachments.length > 0 || activeSources.length > 0 ? (
          <div className="relative z-[1] flex flex-wrap items-center gap-1.5 px-3 pt-2.5">
            {attachments.map((att) => (
              <span
                key={att.id}
                className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-full text-[11px] font-display font-bold"
                style={{
                  backgroundColor: "var(--md-sys-color-surface-container-high)",
                  color: "var(--md-sys-color-on-surface)",
                }}
              >
                {att.previewUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element -- attachment thumbnail */
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    className="w-4 h-4 rounded-full object-cover"
                  />
                ) : (
                  <Paperclip className="w-3 h-3" aria-hidden="true" />
                )}
                <span className="max-w-[110px] truncate">{att.name}</span>
                {onRemoveAttachment ? (
                  <button
                    type="button"
                    onClick={() => onRemoveAttachment(att.id)}
                    aria-label={`Hapus ${att.name}`}
                    className="border-none bg-transparent p-0 cursor-pointer inline-flex items-center text-current opacity-70 hover:opacity-100"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                ) : null}
              </span>
            ))}
            {activeSources.map((key) => {
              const src = sources.find((s) => s.key === key);
              if (!src) return null;
              const Icon = src.icon || Sparkles;
              return (
                <span
                  key={key}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-display font-bold"
                  style={{
                    backgroundColor: "var(--md-sys-color-primary-container)",
                    color: "var(--md-sys-color-on-primary-container)",
                  }}
                >
                  <Icon className="w-3 h-3" />
                  <span>{src.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveSources((prev) => prev.filter((k) => k !== key))
                    }
                    aria-label={`Nonaktifkan ${src.name}`}
                    className="border-none bg-transparent p-0 cursor-pointer inline-flex items-center text-current opacity-75 hover:opacity-100"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              );
            })}
          </div>
        ) : null}

        {/* AUTO-GROWING TEXTAREA */}
        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setCmdIndex(0);
          }}
          onKeyDown={handleKeyDown}
          disabled={busy}
          placeholder={placeholder}
          aria-label={placeholder}
          className="pb-input"
        />

        {/* BOTTOM EXPRESSIVE TOOLBAR */}
        <div className="pb-toolbar">
          <div className="pb-left">
            {sources.length > 0 ? (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setOpenMenu((m) => (m === "sources" ? null : "sources"))
                }
                aria-label="Sumber dan lampiran"
                aria-expanded={openMenu === "sources"}
                title="Tambah lampiran atau fokus data"
                className={`pb-icon-btn pb-icon-btn--tonal ${
                  openMenu === "sources" ? "pb-icon-btn--open" : ""
                }`}
              >
                <Plus className="w-[17px] h-[17px]" strokeWidth={2.2} aria-hidden="true" />
              </button>
            ) : null}

            {activeModel ? (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setOpenMenu((m) => (m === "models" ? null : "models"))
                }
                aria-expanded={openMenu === "models"}
                title={`Model aktif: ${activeModel.name}`}
                className={`pb-pill-btn font-display ${
                  openMenu === "models" ? "pb-pill-btn--active" : ""
                }`}
              >
                <span className="truncate max-w-[116px]">{activeModel.name}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" aria-hidden="true" />
              </button>
            ) : null}

            {activeEffortOption ? (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setOpenMenu((m) => (m === "efforts" ? null : "efforts"))
                }
                aria-expanded={openMenu === "efforts"}
                title={`Mode thinking: ${activeEffortOption.label}`}
                className={`pb-pill-btn font-display ${
                  openMenu === "efforts"
                    ? "pb-pill-btn--active"
                    : "pb-pill-btn--subtle"
                }`}
              >
                <span>{activeEffortOption.label}</span>
              </button>
            ) : null}
          </div>

          <div className="pb-right">
            {onDictate ? (
              <button
                type="button"
                disabled={busy}
                onClick={onDictate}
                aria-label={listening ? "Hentikan dikte suara" : "Dikte suara"}
                title={listening ? "Hentikan dikte" : "Dikte suara (Indonesia)"}
                className={`pb-icon-btn ${
                  listening ? "pb-icon-btn--listening" : ""
                }`}
              >
                {listening ? (
                  <MicOff className="w-[17px] h-[17px]" aria-hidden="true" />
                ) : (
                  <Mic className="w-[17px] h-[17px]" aria-hidden="true" />
                )}
              </button>
            ) : null}

            {busy ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Hentikan proses AI"
                title="Hentikan"
                className="pb-action-btn pb-action-btn--stop"
              >
                <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!canSend}
                onClick={triggerSend}
                aria-label="Kirim pesan ke Asisten AI"
                title="Kirim (Enter)"
                className={`pb-action-btn ${
                  canSend ? "pb-action-btn--ready" : ""
                }`}
              >
                <ArrowUp className="w-[17px] h-[17px]" strokeWidth={2.4} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default PromptBar;
