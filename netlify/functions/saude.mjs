// GET /api/saude — confirmar que está de pé e se o token está definido
// (não revela o token, só se existe).
export default async () => {
  const token = (typeof Netlify !== "undefined"
    && Netlify.env?.get("MESTRE_TOKEN")) || process.env.MESTRE_TOKEN || "";
  return new Response(
    JSON.stringify({ ok: true, tokenConfigurado: Boolean(token) }),
    { headers: { "Content-Type": "application/json; charset=utf-8",
                 "Cache-Control": "no-store" } });
};
export const config = { path: "/api/saude" };
