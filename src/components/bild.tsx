import Image from "next/image";
import bilder from "@/content/bilder.json";
import type { Recipe } from "@/domain/types";

export interface Bildnachweis {
  artist: string;
  license: string;
  licenseUrl: string;
  source: string;
}

export const BILDER: Record<string, Bildnachweis | undefined> = bilder;

/** Foto des Gerichts oder, wenn keines vorliegt, ein Muster. */
export function Bild({ recipe, sizes, alt = "", priority = false, className = "" }: { recipe: Recipe; sizes: string; /** Leer, wenn der Name direkt danebensteht. */ alt?: string; priority?: boolean; className?: string }) {
  if (BILDER[recipe.slug]) {
    return (
      <Image src={`/rezepte/${recipe.slug}`} alt={alt} fill sizes={sizes} {...(priority ? { loading: "eager" as const, fetchPriority: "high" as const } : {})} className={`object-cover ${className}`} />
    );
  }
  return <Muster seed={recipe.slug} className={className} />;
}

const FARBEN = [["#1e3f8a", "#c93a26", "#7fc4c1"], ["#0f6f70", "#f3b9ab", "#1e3f8a"], ["#a82d1c", "#f6d58c", "#1e3f8a"]] as const;

/** Tulpen und Rosetten im Stil von İznik-Fliesen. */
function Muster({ seed, className }: { seed: string; className: string }) {
  const [bg, a, b] = FARBEN[[...seed].reduce((s, c) => s + c.charCodeAt(0), 0) % FARBEN.length]!;
  const id = `muster-${seed}`;
  return (
    <svg className={`absolute inset-0 size-full ${className}`} aria-hidden preserveAspectRatio="xMidYMid slice" viewBox="0 0 240 240">
      <defs>
        <pattern id={id} width="80" height="80" patternUnits="userSpaceOnUse">
          <rect width="80" height="80" fill={bg} />
          <g fill={b} fillOpacity=".55">
            {[0, 60, 120, 180, 240, 300].map((r) => <ellipse key={r} cx="40" cy="27" rx="6" ry="11" transform={`rotate(${r} 40 40)`} />)}
          </g>
          <circle cx="40" cy="40" r="6" fill="#fff" />
          {[[0, 0], [80, 0], [0, 80], [80, 80]].map(([x, y]) => (
            <g key={`${x}${y}`} transform={`translate(${x} ${y})`} fill={a}>
              <path d="M0-17C7-8 7 0 0 5-7 0-7-8 0-17Z" />
              <path d="M0 17C7 8 7 0 0-5-7 0-7 8 0 17Z" fillOpacity=".8" />
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="240" height="240" fill={`url(#${id})`} />
    </svg>
  );
}
