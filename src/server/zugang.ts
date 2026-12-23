const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();

/** null, solange Supabase nicht eingerichtet ist. Der Schlüssel darf nur, was die Zugriffsregeln der Datenbank erlauben. */
export const zugang = url && key ? { url, key } : null;
