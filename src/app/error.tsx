"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="py-16 text-center">
      <h1 className="text-4xl font-extrabold">Hier ist etwas schiefgelaufen.</h1>
      <p className="mt-3 text-schiefer">Deine gespeicherten Daten sind davon nicht betroffen.</p>
      <button type="button" className="btn-primary mt-6" onClick={reset}>Noch einmal versuchen</button>
    </div>
  );
}
