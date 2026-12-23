"use client";

import { useActionState } from "react";
import { anmelden } from "@/server/aktionen";

export function Anmeldung() {
  const [error, action, pending] = useActionState(anmelden, null);
  return (
    <form action={action} className="card space-y-5 p-6">
      <label className="block"><span className="mb-1.5 block font-semibold">E-Mail-Adresse</span><input className="field" type="email" name="email" autoComplete="username" required maxLength={200} /></label>
      <label className="block"><span className="mb-1.5 block font-semibold">Passwort</span><input className="field" type="password" name="password" autoComplete="current-password" required maxLength={200} /></label>
      {error && <p role="alert" className="font-medium text-koralle-dunkel">{error}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Wird geprüft …" : "Anmelden"}</button>
    </form>
  );
}
