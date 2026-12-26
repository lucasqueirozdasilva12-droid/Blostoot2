# Ligar ao teu Grimório atual (Netlify)

O `public/mestre.html` já é o painel de rolagens. Se preferires vê-las
**dentro do teu Grimório Infinito**, hospedado no mesmo site Netlify,
cola este bloco onde quiseres a lista (troca `O_TEU_TOKEN` pelo teu
`MESTRE_TOKEN` — e mantém essa página **só para ti**, porque quem vir
o código-fonte vê o token):

```html
<section id="rolagens-ao-vivo"><h2>🎲 Rolagens dos players</h2><div id="rol-lista"></div></section>
<script>
(function(){
  var TOKEN="O_TEU_TOKEN", lista=document.getElementById("rol-lista"),
      vistas={}, cursor="";
  function mostrar(r){
    if(r.recebidaEm&&r.recebidaEm>cursor)cursor=r.recebidaEm;
    if(vistas[r.id])return; vistas[r.id]=1;
    var d=document.createElement("div");
    d.textContent=(r.personagem||"Sem nome")+" — "+r.titulo+": "+r.total+
      " ("+r.detalhe+")";
    lista.prepend(d);
  }
  function sondar(){
    fetch("/api/rolagens?limite=500&desde="+encodeURIComponent(cursor),
      {headers:{"x-mestre-token":TOKEN}})
      .then(function(r){return r.json()})
      .then(function(d){(d.rolagens||[]).forEach(mostrar)})
      .catch(function(){});
  }
  sondar(); setInterval(sondar,3000);
})();
</script>
```

## API

| Rota | Quem | O quê |
|---|---|---|
| `POST /api/rolagens` | Visualizador | Envia `{id, mesa, personagem, jogador, titulo, total, detalhe, dados, hora}`. Id repetido = ignorado (sem duplicados). |
| `GET /api/rolagens?mesa=&limite=&desde=` | Mestre (token) | Histórico; `desde` (ISO) devolve só as mais novas — é o polling do painel. |
| `DELETE /api/rolagens` | Mestre (token) | Arquiva cópia nos Blobs (`arquivo/<data>`) e limpa o registo. |
| `GET /api/saude` | — | `{ok:true, tokenConfigurado:true/false}`. |

Token do mestre: cabeçalho `x-mestre-token`, vindo da variável de
ambiente `MESTRE_TOKEN`. Registo: Netlify Blobs, loja
`blostoot-rolagens`, chave `registo` (últimas 2000 rolagens).
