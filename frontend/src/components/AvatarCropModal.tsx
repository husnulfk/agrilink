"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Crop,
  Move,
  RotateCcw,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  compressCanvasToAvatarBlob,
  type CompressedImageResult,
} from "@/lib/activity";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";

interface AvatarCropModalProps {
  open: boolean;
  file: File | null;
  onCancel: () => void;
  onConfirm: (result: CompressedImageResult) => void;
}

const STAGE_SIZE = 288;
const CROP_SIZE = 224;
const OUTPUT_SIZE = 360;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3.5;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function AvatarCropDialogInner({
  file,
  onCancel,
  onConfirm,
}: {
  file: File;
  onCancel: () => void;
  onConfirm: (result: CompressedImageResult) => void;
}) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(
    null
  );
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [cropError, setCropError] = useState<string | null>(null);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    ox: number;
    oy: number;
  } | null>(null);

  const dialogRef = useDialogFocusTrap(true, () => {
    if (!processing) onCancel();
  });

  useEffect(() => {
    let active = true;
    const url = URL.createObjectURL(file);
    Promise.resolve().then(() => {
      if (active) setObjectUrl(url);
    });
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const computeBaseScale = useCallback(
    (nat: { w: number; h: number } | null, rot: number) => {
      if (!nat || nat.w <= 0 || nat.h <= 0) return 1;
      const isSwapped = Math.abs(rot) % 180 === 90;
      const effW = isSwapped ? nat.h : nat.w;
      const effH = isSwapped ? nat.w : nat.h;
      return Math.max(CROP_SIZE / effW, CROP_SIZE / effH);
    },
    []
  );

  const clampOffset = useCallback(
    (
      nextX: number,
      nextY: number,
      nextZoom: number,
      nextRot: number,
      nat: { w: number; h: number } | null
    ) => {
      if (!nat) return { x: 0, y: 0 };
      const isSwapped = Math.abs(nextRot) % 180 === 90;
      const effW = isSwapped ? nat.h : nat.w;
      const effH = isSwapped ? nat.w : nat.h;
      const base = computeBaseScale(nat, nextRot);
      const dispW = effW * base * nextZoom;
      const dispH = effH * base * nextZoom;
      const maxX = Math.max(0, (dispW - CROP_SIZE) / 2);
      const maxY = Math.max(0, (dispH - CROP_SIZE) / 2);
      return {
        x: clamp(nextX, -maxX, maxX),
        y: clamp(nextY, -maxY, maxY),
      };
    },
    [computeBaseScale]
  );

  const applyZoom = useCallback(
    (targetZoom: number) => {
      const nextZoom = Number(clamp(targetZoom, MIN_ZOOM, MAX_ZOOM).toFixed(3));
      setZoom(nextZoom);
      setOffset((prev) =>
        clampOffset(prev.x, prev.y, nextZoom, rotation, naturalSize)
      );
    },
    [clampOffset, rotation, naturalSize]
  );

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = -e.deltaY * 0.0022;
      setZoom((prevZoom) => {
        const nextZoom = Number(
          clamp(prevZoom + delta, MIN_ZOOM, MAX_ZOOM).toFixed(3)
        );
        setOffset((prevOff) =>
          clampOffset(prevOff.x, prevOff.y, nextZoom, rotation, naturalSize)
        );
        return nextZoom;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
    };
  }, [clampOffset, rotation, naturalSize]);

  const baseScale = computeBaseScale(naturalSize, rotation);
  const totalScale = baseScale * zoom;
  const isDefault =
    Math.abs(zoom - 1) < 0.005 &&
    rotation % 360 === 0 &&
    Math.abs(offset.x) < 0.5 &&
    Math.abs(offset.y) < 0.5;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      setDragging(true);
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        ox: offset.x,
        oy: offset.y,
      };
      pinchStartDistRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      pinchStartDistRef.current = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      pinchStartZoomRef.current = zoom;
      dragStartRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartDistRef.current) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const curDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const ratio = curDist / Math.max(1, pinchStartDistRef.current);
      applyZoom(pinchStartZoomRef.current * ratio);
      return;
    }

    if (pointersRef.current.size === 1 && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setOffset(
        clampOffset(
          dragStartRef.current.ox + dx,
          dragStartRef.current.oy + dy,
          zoom,
          rotation,
          naturalSize
        )
      );
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      setDragging(false);
      dragStartRef.current = null;
    } else if (pointersRef.current.size === 1) {
      const [remaining] = Array.from(pointersRef.current.values());
      dragStartRef.current = {
        x: remaining.x,
        y: remaining.y,
        ox: offset.x,
        oy: offset.y,
      };
    }
  };

  const handleRotate = () => {
    const nextRot = (rotation + 90) % 360;
    setRotation(nextRot);
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom, nextRot, naturalSize));
  };

  const handleReset = () => {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  const handleApplyCrop = async () => {
    const img = imgRef.current;
    if (!img || !naturalSize) return;

    setProcessing(true);
    setCropError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Browser tidak mendukung pemrosesan gambar.");

      const k = OUTPUT_SIZE / CROP_SIZE;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.save();
      ctx.translate(
        OUTPUT_SIZE / 2 + offset.x * k,
        OUTPUT_SIZE / 2 + offset.y * k
      );
      ctx.scale(totalScale * k, totalScale * k);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(
        img,
        -naturalSize.w / 2,
        -naturalSize.h / 2,
        naturalSize.w,
        naturalSize.h
      );
      ctx.restore();

      const compressed = await compressCanvasToAvatarBlob(canvas);
      onConfirm(compressed);
    } catch (err) {
      setCropError(
        err instanceof Error ? err.message : "Gagal memotong foto profil."
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="m3-scrim-enter fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: "var(--md-scrim)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !processing) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="avatar-crop-title"
        className="m3-sheet-enter w-full sm:max-w-[440px] rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: "var(--md-sys-color-surface-container-high)",
          color: "var(--md-sys-color-on-surface)",
          boxShadow: "var(--m3-elev-3)",
        }}
      >
        <div
          className="w-8 h-1 rounded-full mx-auto opacity-55 sm:hidden"
          style={{ backgroundColor: "var(--md-sys-color-outline)" }}
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: "var(--md-sys-color-primary-container)",
                color: "var(--md-sys-color-on-primary-container)",
              }}
            >
              <Crop className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="avatar-crop-title"
                className="font-display text-lg font-extrabold m-0 leading-tight"
              >
                Sesuaikan Foto Profil
              </h2>
              <p
                className="text-xs m-0 mt-0.5"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Geser untuk atur posisi, perbesar atau putar sesuai selera
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={processing}
            onClick={onCancel}
            aria-label="Tutup editor crop"
            className="android-icon-btn shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {cropError ? (
          <div role="alert" className="p-3 rounded-2xl m3-guard-red text-xs font-medium">
            {cropError}
          </div>
        ) : null}

        {/* Interactive Crop Stage */}
        <div className="flex justify-center">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            className={`relative rounded-[24px] overflow-hidden select-none touch-none ${
              dragging ? "cursor-grabbing" : "cursor-grab"
            }`}
            style={{
              width: STAGE_SIZE,
              height: STAGE_SIZE,
              backgroundColor: "#0B110D",
              boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.08)",
            }}
          >
            {objectUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element -- interactive local file crop preview */
              <img
                ref={imgRef}
                src={objectUrl}
                alt="Pratinjau crop foto profil"
                draggable={false}
                onLoad={(e) => {
                  const target = e.currentTarget;
                  if (target.naturalWidth > 0 && target.naturalHeight > 0) {
                    setNaturalSize({
                      w: target.naturalWidth,
                      h: target.naturalHeight,
                    });
                  }
                }}
                onError={() => setCropError("File gambar tidak dapat dibaca.")}
                style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  width: naturalSize ? `${naturalSize.w}px` : "auto",
                  height: naturalSize ? `${naturalSize.h}px` : "auto",
                  maxWidth: "none",
                  maxHeight: "none",
                  opacity: naturalSize ? 1 : 0,
                  transformOrigin: "0 0",
                  transform: `translate3d(${offset.x.toFixed(2)}px, ${offset.y.toFixed(2)}px, 0) scale(${totalScale.toFixed(5)}) rotate(${rotation}deg) translate(-50%, -50%)`,
                  pointerEvents: "none",
                  userSelect: "none",
                }}
              />
            ) : null}

            {/* Dimmed Outer Mask + Squircle Crop Window */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[26px] transition-[border-color] duration-150"
              style={{
                width: CROP_SIZE,
                height: CROP_SIZE,
                boxShadow: "0 0 0 9999px rgba(8, 13, 10, 0.64)",
                border: dragging
                  ? "2px solid var(--md-sys-color-primary)"
                  : "1.5px solid rgba(255, 255, 255, 0.8)",
              }}
            >
              {/* Rule of Thirds Grid */}
              <div
                className="absolute inset-0 rounded-[24px] overflow-hidden transition-opacity duration-200"
                style={{ opacity: dragging ? 0.55 : 0.16 }}
              >
                <span className="absolute left-1/3 top-0 bottom-0 w-px bg-white/80" />
                <span className="absolute left-2/3 top-0 bottom-0 w-px bg-white/80" />
                <span className="absolute top-1/3 left-0 right-0 h-px bg-white/80" />
                <span className="absolute top-2/3 left-0 right-0 h-px bg-white/80" />
              </div>

              {/* Corner Bracket Highlights */}
              <span
                className="absolute -top-[2px] -left-[2px] w-5 h-5 rounded-tl-[26px] border-t-[3px] border-l-[3px]"
                style={{ borderColor: "var(--md-sys-color-primary)" }}
              />
              <span
                className="absolute -top-[2px] -right-[2px] w-5 h-5 rounded-tr-[26px] border-t-[3px] border-r-[3px]"
                style={{ borderColor: "var(--md-sys-color-primary)" }}
              />
              <span
                className="absolute -bottom-[2px] -left-[2px] w-5 h-5 rounded-bl-[26px] border-b-[3px] border-l-[3px]"
                style={{ borderColor: "var(--md-sys-color-primary)" }}
              />
              <span
                className="absolute -bottom-[2px] -right-[2px] w-5 h-5 rounded-br-[26px] border-b-[3px] border-r-[3px]"
                style={{ borderColor: "var(--md-sys-color-primary)" }}
              />
            </div>

            {/* Subtle Drag Hint Chip */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-display font-bold text-white/90 transition-opacity duration-200"
              style={{
                backgroundColor: "rgba(10, 16, 12, 0.72)",
                backdropFilter: "blur(6px)",
                opacity: dragging ? 0 : 0.9,
              }}
            >
              <Move className="w-3 h-3" />
              <span>Geser foto</span>
            </div>
          </div>
        </div>

        {/* Zoom & Rotate Controls */}
        <div
          className="rounded-[20px] p-3.5 space-y-3"
          style={{
            backgroundColor: "var(--md-sys-color-surface-container-low)",
          }}
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={zoom <= MIN_ZOOM || processing}
              onClick={() => applyZoom(zoom - 0.25)}
              aria-label="Perkecil zoom"
              className="w-8 h-8 rounded-full border-none bg-transparent inline-flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              <ZoomOut className="w-4 h-4" aria-hidden="true" />
            </button>
            <input
              type="range"
              aria-label="Zoom foto profil"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              disabled={!naturalSize || processing}
              onChange={(e) => applyZoom(Number(e.target.value))}
              className="flex-1 cursor-pointer"
              style={{ accentColor: "var(--md-sys-color-primary)" }}
            />
            <button
              type="button"
              disabled={zoom >= MAX_ZOOM || processing}
              onClick={() => applyZoom(zoom + 0.25)}
              aria-label="Perbesar zoom"
              className="w-8 h-8 rounded-full border-none bg-transparent inline-flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              <ZoomIn className="w-4 h-4" aria-hidden="true" />
            </button>
            <span
              className="font-display text-xs font-bold num min-w-[42px] text-right"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              {Math.round(zoom * 100)}%
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={!naturalSize || processing}
              onClick={handleRotate}
              className="m3-btn m3-btn-tonal m3-btn-sm flex-1"
            >
              <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Putar 90°</span>
            </button>
            <button
              type="button"
              disabled={isDefault || processing}
              onClick={handleReset}
              className="m3-btn m3-btn-outlined m3-btn-sm"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={processing}
            onClick={onCancel}
            className="m3-btn m3-btn-tonal"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!naturalSize || processing}
            onClick={handleApplyCrop}
            className="m3-btn m3-btn-filled"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>{processing ? "Memproses..." : "Terapkan Foto"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function AvatarCropModal({
  open,
  file,
  onCancel,
  onConfirm,
}: AvatarCropModalProps) {
  if (!open || !file) return null;
  const fileKey = `${file.name}-${file.size}-${file.lastModified}`;
  return (
    <AvatarCropDialogInner
      key={fileKey}
      file={file}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
