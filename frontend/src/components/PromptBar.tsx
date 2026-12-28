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
}

export interface PromptBarProps {
  value?: string;
  onValueChange?: (next: string) => void;
  placeholder?: string;
  sources?: PromptBarSource[];
  commands?: PromptBarCommand[];
  busy?: boolean;
  listening?: boolean;
  attachments?: PromptBarAttachment[];
  onRemoveAttachment?: (id: string) => void;
  onSend: (text: string, meta: PromptBarSendMeta) => void | Promise<void>;
  onStop?: () => void;
  onAttach?: () => void;
  onDictate?: () => void;
  radius?: number;
  maxRows?: number;
  morphDuration?: number;
  squash?: number;
  tilt?: number;
  pressScale?: number;
  sparkColor?: string;
  className?: string;
}

export function PromptBar({
  value,
  onValueChange,
  placeholder = "Tanya kebutuhan panen atau harga...",
  sources = [],
  commands = [],
  busy = false,
  listening = false,
  attachments = [],
  onRemoveAttachment,
  onSend,
  onStop,
  onAttach,
  onDictate,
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
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [activeSources, setActiveSources] = useState<string[]>([]);
  const [cmdIndex, setCmdIndex] = useState(0);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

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
    const maxHeight = maxRows * 20 + 24;
    const nextHeight = Math.max(44, Math.min(el.scrollHeight, maxHeight));
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [text, maxRows]);

  // Close sources popover on outside click or Escape
  useEffect(() => {
    if (!sourcesOpen) return;
    const handleOutside = (e: globalThis.MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setSourcesOpen(false);
      }
    };
    const handleEsc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setSourcesOpen(false);
    };
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [sourcesOpen]);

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
    setText(cmd.template ?? `${cmd.name} `);
    setCmdIndex(0);
    textareaRef.current?.focus();
  };

  const toggleSource = (src: PromptBarSource) => {
    if (src.attach) {
      setSourcesOpen(false);
      onAttach?.();
      return;
    }
    setActiveSources((prev) =>
      prev.includes(src.key)
        ? prev.filter((k) => k !== src.key)
        : [...prev, src.key]
    );
    setSourcesOpen(false);
  };

  const canSend = (text.trim().length > 0 || attachments.length > 0) && !busy;

  const triggerSend = () => {
    const trimmed = text.trim();
    if ((!trimmed && attachments.length === 0) || busy) return;
    setText("");
    setSourcesOpen(false);
    void onSend(trimmed, { attachments, sources: activeSources });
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
      {sourcesOpen && sources.length > 0 ? (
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

      {/* MAIN PROMPT SHELL */}
      <div
        ref={shellRef}
        onMouseMove={handlePointerMove}
        className={`pb-shell ${busy ? "pb-shell--busy" : ""}`}
      >
        <div className="pb-spark-ring" aria-hidden="true" />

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
                onClick={() => setSourcesOpen((v) => !v)}
                aria-label="Sumber dan lampiran"
                aria-expanded={sourcesOpen}
                title="Tambah lampiran atau fokus data"
                className={`pb-icon-btn pb-icon-btn--tonal ${
                  sourcesOpen ? "pb-icon-btn--open" : ""
                }`}
              >
                <Plus className="w-[17px] h-[17px]" strokeWidth={2.2} aria-hidden="true" />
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
