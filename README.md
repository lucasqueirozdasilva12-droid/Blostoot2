# Blostoot no Netlify — rolagens automáticas, tudo num sítio só

Um único site Netlify com as três peças, **sem servidor ligado 24h**:

```
Player rola no Visualizador ──POST /api/rolagens──▶ Netlify Function
                                                        │ guarda em
                                                        ▼ Netlify Blobs
Tu, no painel do mestre ──pergunta de 3 em 3 s──▶  registo permanente
```

- **Visualizador de Ficha** completo; cada rolagem (perícias, ataques,
  dano, rituais, dados livres) é enviada na hora. Sem rede, fica em fila
  no aparelho do player e é reenviada sozinha, sem duplicar.
- **Registo guardado no Netlify Blobs** (loja `blostoot-rolagens`,
  últimas 2000 rolagens): sobrevive a fechares o painel e a novos deploys.
- **Painel do mestre protegido por token**, com histórico, procura,
  filtro por mesa, exportar JSON e limpar (arquiva cópia nos Blobs).
  Como no Netlify não há servidor sempre ligado, o painel verifica
  novidades **de 3 em 3 segundos** — na prática, cai quase no instante.

| Ficheiro | Para quê |
|---|---|
| `public/visualizador.html` | Visualizador de Ficha (players) |
| `public/mestre.html` | Grimório — Rolagens (só tu, pede token) |
| `public/index.html` | Página inicial com os dois links |
| `netlify/functions/rolagens.mjs` | `POST/GET/DELETE /api/rolagens` + Blobs |
| `netlify/functions/saude.mjs` | `GET /api/saude` — teste rápido |
| `netlify.toml` | Publish, functions e links curtos já configurados |
| `INTEGRACAO.md` | Ver as rolagens dentro do teu Grimório atual |

## Deploy no Netlify, passo a passo

### 1. Escolhe o teu token do mestre
Inventa uma senha comprida só tua (ex.: três palavras + números).
É a única chave do painel e do histórico. **Não a partilhes com os
players e não a escrevas em nenhum ficheiro deste pacote.**

### 2. Publica o site (uma destas vias)

**Via A — GitHub (recomendada, atualiza sozinho):**
1. Cria um repositório **privado** e mete lá o **conteúdo** da pasta
   `blostoot-netlify/` (o `netlify.toml` tem de ficar na raiz do repo).
2. No Netlify: **Add new site → Import an existing project → GitHub**,
   escolhe o repositório.
3. Build settings: deixa como o Netlify ler do `netlify.toml`
   (publish `public`, functions `netlify/functions`, sem build command).
   O Netlify instala o `@netlify/blobs` do `package.json` sozinho.

**Via B — Netlify CLI (sem Git):**
```bash
npm install -g netlify-cli
cd blostoot-netlify
netlify init          # cria/liga o site; escolhe "Deploy manually" se perguntar
netlify deploy --prod # publica sites + functions
```

**Via C — arrastar a pasta:** **Add new site → Deploy manually** e
arrasta a pasta `blostoot-netlify` descompactada. ⚠️ Nesta via o
Netlify pode não instalar dependências; se `/api/saude` der erro,
usa a Via A ou B.

### 3. Define o token no Netlify (obrigatório)
No site: **Site configuration → Environment variables → Add a variable**

- Key: `MESTRE_TOKEN`
- Value: a senha que escolheste no passo 1
- Scopes/contexts: deixa os predefinidos (Production incluído)

Depois faz **um novo deploy** (Deploys → Trigger deploy, ou push novo)
para a variável entrar em vigor. Sem ela, o painel responde
«MESTRE_TOKEN não definido» — é de propósito: sem token, ninguém lê.

> Os **Blobs não precisam de ser ativados**: a Function cria a loja
> `blostoot-rolagens` na primeira rolagem guardada.

### 4. Testa (1 minuto)
1. Abre `https://O-TEU-SITE.netlify.app/api/saude`
   → deve responder `{"ok":true,"tokenConfigurado":true}`.
2. Abre `https://O-TEU-SITE.netlify.app/mestre.html`, escreve o token,
   **Ligar**.
3. Noutro separador, abre
   `https://O-TEU-SITE.netlify.app/visualizador.html?mesa=principal`,
   abre uma ficha e rola qualquer coisa.
4. Em poucos segundos a rolagem aparece no painel do mestre. 🎲

## Como usar na mesa

- **Players:** manda-lhes
  `https://O-TEU-SITE.netlify.app/visualizador.html?mesa=principal`
  (troca `principal` pelo nome da mesa/campanha; mesas diferentes não
  se misturam no filtro do painel). Um selo no canto do Visualizador
  mostra «rolagens ligadas ao mestre · mesa …».
- **Tu:** `https://O-TEU-SITE.netlify.app/mestre.html` (ou `/grimorio`),
  token, **Ligar**, e deixa aberto. O token fica só na sessão do
  navegador (`sessionStorage`), nunca no site.
- **Limpar registo:** botão no painel; antes de apagar, a Function
  arquiva uma cópia nos Blobs (`arquivo/<data>`). Exporta JSON antes
  se quiseres a cópia contigo.
- O registo guarda as **últimas 2000 rolagens**; limpa/exporta entre
  campanhas.

## Testar no teu computador (opcional)

```bash
cd blostoot-netlify
npm install
MESTRE_TOKEN=<redacted>
```
Abre `http://localhost:8888`. Localmente os Blobs são uma loja de
teste separada da de produção — rolagens locais não vão para o site.

## Segurança, em três linhas

- Ler/limpar exige o `MESTRE_TOKEN`; enviar rolagens não (players sem
  senha). Quem tiver o link do Visualizador pode enviar rolagens
  falsas — usa um nome de mesa pouco óbvio se isso te preocupar.
- O token vive **só** nas variáveis de ambiente do Netlify; se o
  partilhares sem querer, muda-o lá e faz novo deploy.
- O Netlify serve tudo por HTTPS automaticamente.

## Se algo falhar

| Sintoma | Causa provável |
|---|---|
| `/api/saude` dá 404 | Functions não publicadas: confirma que `netlify.toml` e a pasta `netlify/` estão na raiz do deploy (Via A/B). |
| `tokenConfigurado:false` | Falta a variável `MESTRE_TOKEN`, ou falta novo deploy depois de a criar. |
| Painel diz «token recusado» | Token escrito ≠ `MESTRE_TOKEN` do Netlify. |
| Rolagem não aparece | Vê o selo no Visualizador: se disser «por enviar», o player está sem rede — reenvia sozinho. Confirma a mesma `?mesa=`/filtro. |
| Erro 500 em `/api/rolagens` | Vê **Functions → rolagens → logs** no painel do Netlify. |

