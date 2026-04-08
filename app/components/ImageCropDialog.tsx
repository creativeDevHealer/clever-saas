"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Cropper, { Area } from "react-easy-crop";

import { imageUrlToCroppedJpegBlob } from "@/lib/image-crop";

export type ImageCropDialogProps = {
  open: boolean;
  imageSrc: string | null;
  sourceFileName: string;
  onDismiss: () => void;
  onConfirm: (file: File) => void | Promise<void>;
  title: string;
  zoomLabel: string;
  applyLabel: string;
  cancelLabel: string;
  uploadingLabel: string;
  dir?: "rtl" | "ltr";
  titleId: string;
};

export function ImageCropDialog({
  open,
  imageSrc,
  sourceFileName,
  onDismiss,
  onConfirm,
  title,
  zoomLabel,
  applyLabel,
  cancelLabel,
  uploadingLabel,
  dir = "rtl",
  titleId,
}: ImageCropDialogProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [applying, setApplying] = useState(false);
  const croppedPixelsRef = useRef<Area | null>(null);

  const onCropComplete = useCallback((_area: Area, areaPixels: Area) => {
    croppedPixelsRef.current = areaPixels;
  }, []);

  useEffect(() => {
    if (open && imageSrc) {
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      croppedPixelsRef.current = null;
    }
  }, [open, imageSrc]);

  const handleApply = async () => {
    if (!imageSrc || applying) return;
    const pixels = croppedPixelsRef.current;
    if (!pixels) return;
    setApplying(true);
    try {
      const blob = await imageUrlToCroppedJpegBlob(imageSrc, pixels);
      const base = sourceFileName.replace(/\.[^.]+$/, "") || "image";
      const file = new File([blob], `${base}.jpg`, { type: "image/jpeg" });
      await onConfirm(file);
      onDismiss();
    } finally {
      setApplying(false);
    }
  };

  if (!open || !imageSrc) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !applying) onDismiss();
      }}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white p-4 shadow-xl"
        dir={dir}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 id={titleId} className="text-base font-semibold text-slate-900">
          {title}
        </h2>
        <div className="relative mt-4 h-[min(55vh,300px)] w-full overflow-hidden rounded-xl bg-slate-900">
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onCropComplete}
          />
        </div>
        <label className="mt-4 flex items-center gap-3 text-sm text-slate-600">
          <span className="shrink-0">{zoomLabel}</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.02}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-[#2146f5]"
          />
        </label>
        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onDismiss}
            disabled={applying}
            className="inline-flex h-10 items-center justify-center rounded-full border border-slate-200 px-6 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={applying}
            className="inline-flex h-10 items-center justify-center rounded-full bg-[#2146f5] px-6 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {applying ? uploadingLabel : applyLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
