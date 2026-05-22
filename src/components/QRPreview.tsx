"use client";

import { memo, useEffect, useMemo, useRef } from "react";
import QRCodeStyling, {
  type CornerDotType,
  type CornerSquareType,
  type DotType,
  type FileExtension,
  type Options,
} from "qr-code-styling";

export type StudioQrOptions = {
  size: number;
  margin: number;
  errorCorrectionLevel: "L" | "M" | "Q" | "H";
  foreground: string;
  background: string;
  dotsType: DotType;
  cornersSquareType: CornerSquareType;
  cornersDotType: CornerDotType;
  logoSize: number;
  logoMargin: number;
};

type QRPreviewProps = {
  content: string;
  logoUrl?: string;
  options: StudioQrOptions;
  className?: string;
  onReady?: (qr: QRCodeStyling | null) => void;
};

export const QRPreview = memo(function QRPreview({
  content,
  logoUrl,
  options,
  className,
  onReady,
}: QRPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<QRCodeStyling | null>(null);
  const onReadyRef = useRef(onReady);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  const qrConfig = useMemo<Partial<Options>>(
    () => ({
      width: options.size,
      height: options.size,
      type: "svg" as const,
      data: content || "https://example.com",
      image: logoUrl,
      margin: options.margin,
      qrOptions: {
        errorCorrectionLevel: options.errorCorrectionLevel,
      },
      imageOptions: {
        crossOrigin: "anonymous",
        hideBackgroundDots: true,
        imageSize: options.logoSize,
        margin: options.logoMargin,
      },
      dotsOptions: {
        color: options.foreground,
        type: options.dotsType,
      },
      backgroundOptions: {
        color: options.background,
      },
      cornersSquareOptions: {
        color: options.foreground,
        type: options.cornersSquareType,
      },
      cornersDotOptions: {
        color: options.foreground,
        type: options.cornersDotType,
      },
    }),
    [content, logoUrl, options],
  );

  useEffect(() => {
    if (!containerRef.current) return;

    if (!qrRef.current) {
      qrRef.current = new QRCodeStyling(qrConfig);
      qrRef.current.append(containerRef.current);
      onReadyRef.current?.(qrRef.current);
      return;
    }

    qrRef.current.update(qrConfig);
    onReadyRef.current?.(qrRef.current);
  }, [qrConfig]);

  useEffect(() => {
    return () => onReadyRef.current?.(null);
  }, []);

  return <div ref={containerRef} className={className} />;
});

export async function downloadQr(
  qr: QRCodeStyling | null,
  name: string,
  extension: FileExtension,
) {
  if (!qr) return;
  await qr.download({ name, extension });
}
