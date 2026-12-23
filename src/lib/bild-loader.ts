import type { ImageLoaderProps } from "next/image";

/** Die Fotos liegen fertig verkleinert in zwei Breiten vor. So entstehen keine Kosten für Bildumrechnung. */
export default function bildLoader({ src, width }: ImageLoaderProps): string {
  return `${src}-${width <= 480 ? 480 : 1200}.webp`;
}
