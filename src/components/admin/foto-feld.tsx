"use client";

import { Camera, Trash2 } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { alsPhoto, type Foto } from "@/content/pruefung";
import type { Photo } from "@/domain/katalog";
import { Feld } from "./felder";

const BREITE = 1200, HOEHE = 900;

export interface FotoWert {
  /** Neu gewählt, noch nicht hochgeladen */
  blob: Blob | null;
  /** Angaben zum Foto; null = kein eigenes Foto */
  foto: Omit<Foto, "file"> & { file: string | null } | null;
}

/** Foto wählen, im Format 4:3 zuschneiden und verkleinern. Das Original verlässt das Gerät nicht. */
export function FotoFeld({ value, onChange, originalPhoto }: { value: FotoWert; onChange: (value: FotoWert) => void; originalPhoto: Photo | null }) {
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [offset, setOffset] = useState(50);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef({ value, onChange });
  useEffect(() => { latest.current = { value, onChange }; });

  useEffect(() => {
    const target = canvas.current;
    if (!image || !target) return;
    const scale = Math.max(BREITE / image.width, HOEHE / image.height);
    const w = image.width * scale, h = image.height * scale;
    const ctx = target.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, BREITE, HOEHE);
    ctx.drawImage(image, ((BREITE - w) * offset) / 100, ((HOEHE - h) * offset) / 100, w, h);
    let active = true;
    target.toBlob((blob) => { if (active && blob) latest.current.onChange({ ...latest.current.value, blob }); }, "image/jpeg", 0.9);
    return () => { active = false; };
  }, [image, offset]);

  async function choose(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      if (bitmap.width < 480 || bitmap.height < 360) return setError("Das Bild ist zu klein. Es sollte mindestens 1200 Pixel breit sein.");
      onChange({ blob: null, foto: value.foto ?? { file: null, own: true, artist: "", license: "", licenseUrl: "", source: "" } });
      setOffset(50);
      setImage(bitmap);
    } catch {
      setError("Dieses Format kann der Browser nicht öffnen. Am sichersten sind JPG, PNG und WebP.");
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  const { foto } = value;
  const set = (patch: Partial<Foto>) => foto && onChange({ ...value, foto: { ...foto, ...patch } });
  const saved = foto?.file ? alsPhoto({ ...foto, file: foto.file }) : foto ? null : originalPhoto;
  const croppable = image && Math.abs(image.width / image.height - 4 / 3) > 0.01;
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <div>
        <div className="relative flex aspect-4/3 items-center justify-center overflow-hidden rounded-2xl bg-linie">
          {image && foto ? <canvas ref={canvas} width={BREITE} height={HOEHE} className="size-full" role="img" aria-label="Neues Foto" />
            : saved ? <Image src={saved.src} alt="Aktuelles Foto" fill sizes="480px" className="object-cover" />
            : <p className="px-4 text-center text-schiefer">Noch kein Foto</p>}
        </div>
        {croppable && foto && (
          <label className="mt-3 block"><span className="block text-sm font-semibold">Ausschnitt verschieben</span>
            <input type="range" min={0} max={100} value={offset} onChange={(e) => setOffset(Number(e.target.value))} className="h-11 w-full accent-kobalt" /></label>
        )}
      </div>
      <div className="space-y-4">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" tabIndex={-1} aria-label="Foto auswählen" onChange={(e) => void choose(e.target.files?.[0])} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => input.current?.click()}><Camera size={20} aria-hidden />{saved || image ? "Foto ersetzen" : "Foto hinzufügen"}</button>
          {foto && <button type="button" className="btn-quiet" onClick={() => { setImage(null); onChange({ blob: null, foto: null }); }}><Trash2 size={18} aria-hidden />{originalPhoto ? "Zum alten Foto zurück" : "Foto entfernen"}</button>}
        </div>
        {error && <p role="alert" className="font-medium text-koralle-dunkel">{error}</p>}
        {foto && (
          <>
            <fieldset>
              <legend className="mb-1 font-semibold">Woher ist das Foto?</legend>
              <label className="flex min-h-11 items-center gap-3"><input type="radio" name="herkunft" className="size-5 accent-kobalt" checked={foto.own} onChange={() => set({ own: true })} />Selbst fotografiert</label>
              <label className="flex min-h-11 items-center gap-3"><input type="radio" name="herkunft" className="size-5 accent-kobalt" checked={!foto.own} onChange={() => set({ own: false })} />Aus einer anderen Quelle</label>
            </fieldset>
            {!foto.own && (
              <>
                <p className="text-sm text-schiefer">Nutze nur Fotos, deren Lizenz das erlaubt. Bilder aus der Google-Suche oder aus Instagram gehören meist jemand anderem.</p>
                <Feld label="Urheber"><input className="field" maxLength={200} value={foto.artist} onChange={(e) => set({ artist: e.target.value })} /></Feld>
                <Feld label="Lizenz"><input className="field" maxLength={100} placeholder="z. B. CC BY-SA 4.0" value={foto.license} onChange={(e) => set({ license: e.target.value })} /></Feld>
                <Feld label="Link zur Quelle"><input className="field" type="url" maxLength={500} placeholder="https://" value={foto.source} onChange={(e) => set({ source: e.target.value })} /></Feld>
                <Feld label="Link zur Lizenz (falls vorhanden)"><input className="field" type="url" maxLength={500} placeholder="https://" value={foto.licenseUrl} onChange={(e) => set({ licenseUrl: e.target.value })} /></Feld>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
