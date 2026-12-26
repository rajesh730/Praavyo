"use client";

import { useRef, useState } from "react";
import { ImageUp } from "lucide-react";
import { compressImage } from "@/lib/client/compressImage";

const asText = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error("This picture could not be read."));
  reader.readAsDataURL(file);
});

/** The logo in the form to join. It is made small here and sent with the form, not before. */
export default function ApplicationLogoField({ value, onChange, disabled = false }) {
  const input = useRef(null);
  const [error, setError] = useState("");

  const choose = async (event) => {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (!picked) return;
    setError("");
    try {
      const { file } = await compressImage(picked, { maxEdge: 512, quality: 0.8, maxBytes: 300_000 });
      onChange(await asText(file));
    } catch (reason) {
      setError(reason.message || "This picture could not be used.");
    }
  };

  return (
    <div>
      <span className="label">Logo (optional)</span>
      <div className="flex flex-wrap items-center gap-3">
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="Your logo" className="h-16 w-16 rounded-control border border-line bg-white object-contain p-1" />
        )}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} className="sr-only" tabIndex={-1} aria-label="Logo" />
        <button type="button" disabled={disabled} onClick={() => input.current?.click()} className="btn btn-secondary"><ImageUp aria-hidden /> {value ? "Change logo" : "Upload logo"}</button>
        {value && <button type="button" disabled={disabled} onClick={() => onChange("")} className="btn btn-ghost">Remove</button>}
      </div>
      <p className="mt-1 text-xs text-muted">Once approved, your name and logo are shown on Praavyo&apos;s home page.</p>
      {error && <p role="alert" className="mt-1 text-sm font-semibold text-danger">{error}</p>}
    </div>
  );
}
