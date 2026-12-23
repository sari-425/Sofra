import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-4xl font-extrabold">Diese Seite gibt es nicht.</h1>
      <p className="mt-3 text-schiefer">Vielleicht wurde der Link abgeschnitten.</p>
      <Link href="/entdecken" className="btn-primary mt-6">Gerichte entdecken</Link>
    </div>
  );
}
