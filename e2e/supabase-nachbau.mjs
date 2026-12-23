/**
 * Kleiner Nachbau der genutzten Supabase-Schnittstellen, nur für die Browser-Tests. Alles liegt im Arbeitsspeicher.
 * Die echten Zugriffsregeln der Datenbank prüft tests/admin.test.ts.
 */
import { createServer } from "node:http";

const users = {
  "admin@example.test": { id: "00000000-0000-4000-8000-00000000000a", admin: true },
  "gast@example.test": { id: "00000000-0000-4000-8000-00000000000b", admin: false },
};
const PASSWORD = "nur-fuer-den-test";
const KEYS = { katalog_gerichte: "slug", katalog_entwuerfe: "slug", katalog_zutaten: "id" };
const tables = Object.fromEntries(Object.keys(KEYS).map((t) => [t, new Map()]));
const files = new Map();

const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
const token = (id) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: id, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 })}.${Buffer.from("nachbau").toString("base64url")}`;
const userOf = (req) => {
  const sub = /^Bearer [^.]+\.([^.]+)\./.exec(req.headers.authorization ?? "")?.[1];
  const id = sub && JSON.parse(Buffer.from(sub, "base64url").toString()).sub;
  return Object.entries(users).map(([email, u]) => ({ email, ...u })).find((u) => u.id === id);
};
const profile = (u) => ({ id: u.id, email: u.email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" });

createServer(async (req, res) => {
  const url = new URL(req.url, "http://nachbau");
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  const json = (status, value) => { res.writeHead(status, { "content-type": "application/json" }); res.end(value === undefined ? "" : JSON.stringify(value)); };
  const user = userOf(req);

  if (url.pathname === "/") return json(200, "bereit");
  if (url.pathname === "/auth/v1/token") {
    const { email, password } = JSON.parse(body);
    const found = users[email];
    if (!found || password !== PASSWORD) return json(400, { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" });
    return json(200, { access_token: token(found.id), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "nachbau", user: profile({ email, ...found }) });
  }
  if (url.pathname === "/auth/v1/user") return user ? json(200, profile(user)) : json(401, { msg: "invalid" });
  if (url.pathname === "/auth/v1/logout") return res.writeHead(204).end();

  const table = /^\/rest\/v1\/(\w+)$/.exec(url.pathname)?.[1];
  if (table === "admins") return json(200, user?.admin ? [{ user_id: user.id }] : []);
  if (table && tables[table]) {
    const rows = tables[table], key = KEYS[table];
    if (req.method === "GET") return table === "katalog_entwuerfe" && !user?.admin ? json(200, []) : json(200, [...rows.values()]);
    if (!user?.admin) return json(403, { code: "42501", message: "new row violates row-level security policy" });
    if (req.method === "POST") {
      const row = JSON.parse(body);
      rows.set(row[key], row);
      return json(201);
    }
    if (req.method === "DELETE") {
      rows.delete(url.searchParams.get(key).replace(/^eq\./, ""));
      return res.writeHead(204).end();
    }
  }

  const name = /^\/storage\/v1\/object\/(?:public\/)?fotos\/(.+)$/.exec(url.pathname)?.[1];
  if (name && req.method === "GET") {
    const file = files.get(name);
    if (!file) return json(404, { message: "not found" });
    res.writeHead(200, { "content-type": "image/webp", "cache-control": "max-age=31536000" });
    return res.end(file);
  }
  if (!user?.admin) return json(403, { message: "forbidden" });
  if (name && req.method === "POST") {
    files.set(name, body);
    return json(200, { Id: name, Key: `fotos/${name}` });
  }
  if (url.pathname === "/storage/v1/object/fotos" && req.method === "DELETE") {
    for (const p of JSON.parse(body).prefixes) files.delete(p);
    return json(200, []);
  }
  json(404, { message: `Nicht nachgebaut: ${req.method} ${url.pathname}` });
}).listen(3211);
