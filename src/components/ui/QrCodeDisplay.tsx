"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy } from "lucide-react";

export function QrCodeDisplay({
  value,
  label,
  size = 200,
}: {
  value: string;
  label?: string;
  size?: number;
}) {
  const [dataUrl, setDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      color: { dark: "#0d2018", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="inline-flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      {dataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={dataUrl}
          alt={label ? `QR code for ${label}` : "CrowdCarry Parcel QR Code"}
          width={size}
          height={size}
          className="rounded-lg border border-slate-100"
        />
      ) : (
        <div
          style={{ width: size, height: size }}
          className="flex items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500"
        >
          Generating QR...
        </div>
      )}
      {label && (
        <span className="font-mono text-xs font-bold text-slate-900">
          {label}
        </span>
      )}
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
      >
        {copied ? (
          <>
            <Check className="h-3 w-3 text-emerald-600" /> Copied QR Token
          </>
        ) : (
          <>
            <Copy className="h-3 w-3" /> Copy QR Payload
          </>
        )}
      </button>
    </div>
  );
}
