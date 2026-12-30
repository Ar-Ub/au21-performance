// AU21 Performance: el entrenador da de alta jugadores y les genera una clave.
// No envía correos: la clave se la pasa el entrenador al jugador.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

function clave(): string {
  const a = "abcdefghjkmnpqrstuvwxyz", d = "23456789";
  const r = crypto.getRandomValues(new Uint32Array(8));
  let s = "";
  for (let i = 0; i < 4; i++) s += a[r[i] % a.length];
  s = s[0].toUpperCase() + s.slice(1) + "-";
  for (let i = 4; i < 8; i++) s += d[r[i] % d.length];
  return s; // ej. Kmpr-4827
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who, error: we } = await admin.auth.getUser(token);
  if (we || !who?.user) return json({ error: "Sesión no válida" }, 401);
  const { data: yo } = await admin.from("au21_perfiles").select("rol,activo").eq("id", who.user.id).maybeSingle();
  if (!yo || yo.rol !== "entrenador" || !yo.activo) return json({ error: "Solo el entrenador puede hacer esto" }, 403);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Datos no válidos" }, 400); }
  const accion = String(body.accion || "");

  if (accion === "crear") {
    const email = String(body.email || "").trim().toLowerCase();
    const nombre = String(body.nombre || "").trim().slice(0, 80);
    const posicion = String(body.posicion || "").trim().slice(0, 40) || null;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Correo no válido" }, 400);
    if (!nombre) return json({ error: "Falta el nombre" }, 400);
    const pass = clave();
    const { data: nu, error: ce } = await admin.auth.admin.createUser({ email, password: pass, email_confirm: true });
    if (ce || !nu?.user) {
      const ya = /already|registered|exists/i.test(ce?.message || "");
      return json({ error: ya ? "Ese correo ya tiene cuenta en este proyecto" : "No se pudo crear la cuenta" }, 400);
    }
    const { data: cod } = await admin.rpc("au21_siguiente_codigo");
    const { error: pe } = await admin.from("au21_perfiles").insert({ id: nu.user.id, rol: "jugador", codigo: cod, nombre, posicion });
    if (pe) {
      await admin.auth.admin.deleteUser(nu.user.id);
      return json({ error: "No se pudo crear el perfil" }, 500);
    }
    return json({ id: nu.user.id, codigo: cod, email, clave: pass });
  }

  if (accion === "clave") {
    const id = String(body.jugador || "");
    const { data: p } = await admin.from("au21_perfiles").select("rol").eq("id", id).maybeSingle();
    if (!p || p.rol !== "jugador") return json({ error: "Jugador no encontrado" }, 404);
    const pass = clave();
    const { error } = await admin.auth.admin.updateUserById(id, { password: pass });
    if (error) return json({ error: "No se pudo cambiar la clave" }, 500);
    return json({ clave: pass });
  }

  return json({ error: "Acción desconocida" }, 400);
});
