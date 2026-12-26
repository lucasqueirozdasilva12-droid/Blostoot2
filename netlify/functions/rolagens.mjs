// Blostoot — rolagens no Netlify (Function + Blobs, tudo num sítio só)
// POST   /api/rolagens            Visualizador envia cada rolagem (sem token)
// GET    /api/rolagens            Painel do mestre lê histórico/novas (token)
// DELETE /api/rolagens            Mestre limpa (arquiva cópia nos Blobs)
// Token: variável de ambiente MESTRE_TOKEN no Netlify (nunca no código).
import { getStore } from "@netlify/blobs";
import { timingSafeEqual, randomUUID } from "node:crypto";

const LOJA = "blostoot-rolagens";
const CHAVE = "registo"; // um blob JSON com a lista (últimas 2000)
const MAXIMO = 2000;

const loja = () => getStore({ name: LOJA, consistency: "strong" });
const limpo = (v, max) => String(v == null ? "" : v).slice(0, max);
const json = (codigo, obj) =>
  new Response(JSON.stringify(obj), {
    status: codigo,
    headers: { "Content-Type": "application/json; charset=utf-8",
               "Cache-Control": "no-store" },
  });

function tokenConfigurado() {
  return (typeof Netlify !== "undefined" && Netlify.env?.get("MESTRE_TOKEN"))
    || process.env.MESTRE_TOKEN || "";
}
function tokenOk(req) {
  const esperado = tokenConfigurado();
  if (!esperado) return false;
  const dado = req.headers.get("x-mestre-token") || "";
  const a = Buffer.from(dado), b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Limite simples anti-spam por instância: 60 rolagens/minuto por IP.
const ritmo = new Map();
function dentroDoLimite(ip) {
  const agora = Date.now();
  const lista = (ritmo.get(ip) || []).filter((t) => agora - t < 60000);
  if (lista.length >= 60) return false;
  lista.push(agora); ritmo.set(ip, lista); return true;
}

async function lerRegisto(store) {
  const entrada = await store.getWithMetadata(CHAVE, { type: "json" });
  if (!entrada) return { lista: [], etag: null };
  return { lista: Array.isArray(entrada.data) ? entrada.data : [],
           etag: entrada.etag || null };
}
// Escreve com etag (onlyIfMatch/onlyIfNew): se outra rolagem entrou ao
// mesmo tempo, devolve false e quem chama relê e tenta outra vez.
async function escreverRegisto(store, lista, etag) {
  const opcoes = etag ? { onlyIfMatch: etag } : { onlyIfNew: true };
  const r = await store.setJSON(CHAVE, lista.slice(-MAXIMO), opcoes);
  return !r || r.modified !== false;
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function receber(req, context) {
  const ip = context?.ip || req.headers.get("x-forwarded-for") || "?";
  if (!dentroDoLimite(ip)) return json(429, { erro: "demasiadas rolagens" });
  let d;
  try { d = await req.json(); } catch { return json(400, { erro: "JSON inválido" }); }
  if (!d || typeof d.total !== "number" || !d.titulo)
    return json(400, { erro: "faltam titulo/total" });
  const r = {
    id: limpo(d.id, 80) || randomUUID(),
    mesa: limpo(d.mesa, 60) || "principal",
    personagem: limpo(d.personagem, 120), jogador: limpo(d.jogador, 120),
    titulo: limpo(d.titulo, 300), total: d.total,
    detalhe: limpo(d.detalhe, 600),
    dados: Array.isArray(d.dados) ? d.dados.slice(0, 60).map(Number) : [],
    horaCliente: limpo(d.hora, 40), recebidaEm: new Date().toISOString(),
  };
  const store = loja();
  for (let tentativa = 0; tentativa < 10; tentativa++) {
    const { lista, etag } = await lerRegisto(store);
    if (lista.some((x) => x.id === r.id))
      return json(200, { ok: true, duplicada: true, id: r.id });
    if (await escreverRegisto(store, [...lista, r], etag))
      return json(201, { ok: true, id: r.id });
    await espera(30 + Math.random() * 120); // colisão: reler e repetir
  }
  return json(503, { erro: "registo ocupado, tenta outra vez" });
}

async function listar(req) {
  if (!tokenConfigurado())
    return json(503, { erro: "MESTRE_TOKEN não definido no Netlify" });
  if (!tokenOk(req)) return json(401, { erro: "token do mestre inválido" });
  const url = new URL(req.url);
  const mesa = url.searchParams.get("mesa");
  const desde = url.searchParams.get("desde") || "";
  const limite = Math.min(
    parseInt(url.searchParams.get("limite") || "300", 10) || 300, MAXIMO);
  const { lista } = await lerRegisto(loja());
  let filtrada = mesa ? lista.filter((r) => r.mesa === mesa) : lista;
  if (desde) filtrada = filtrada.filter((r) => (r.recebidaEm || "") > desde);
  return json(200, { rolagens: filtrada.slice(-limite), total: lista.length });
}

async function limpar(req) {
  if (!tokenConfigurado())
    return json(503, { erro: "MESTRE_TOKEN não definido no Netlify" });
  if (!tokenOk(req)) return json(401, { erro: "token do mestre inválido" });
  const store = loja();
  for (let tentativa = 0; tentativa < 10; tentativa++) {
    const { lista, etag } = await lerRegisto(store);
    const arquivo = "arquivo/" + new Date().toISOString().replace(/[:.]/g, "-");
    if (lista.length) await store.setJSON(arquivo, lista);
    if (await escreverRegisto(store, [], etag))
      return json(200, { ok: true, arquivadas: lista.length, arquivo });
    await espera(30 + Math.random() * 120);
  }
  return json(503, { erro: "registo ocupado, tenta outra vez" });
}

export default async (req, context) => {
  try {
    if (req.method === "POST") return await receber(req, context);
    if (req.method === "GET") return await listar(req);
    if (req.method === "DELETE") return await limpar(req);
    return json(405, { erro: "método não permitido" });
  } catch (e) {
    console.error("rolagens:", e);
    return json(500, { erro: "erro interno" });
  }
};
export const config = { path: "/api/rolagens" };
