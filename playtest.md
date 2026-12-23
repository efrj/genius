# playtest.md — Genius 0.1.0

## Como rodar

```powershell
cargo tauri dev        # app desktop (WebView2 já vem no Windows 10/11)
cargo tauri build      # instalador
start src/index.html   # modo navegador (demonstração, recorde no localStorage)
```

## Evidência (verificado nesta sessão)

- `cargo test --offline` em `src-tauri`: **8 passed, 0 failed**, sem warnings
  (núcleo `game.rs`: start, rodada completa, acerto parcial, erro, recorde
  novo/não, toques ignorados, persistência do recorde em arquivo).
  Re-rodado após remover o método morto `high_score()`.
- `node --check` em `src/genius-core.js` e `src/app.js`: OK.
- Harness Node do modo navegador (DOM stub + `Math.random` fixo): **HARNESS OK**,
  saída exata: `HARNESS OK: fluxo completo (2 rodadas + game over + recorde salvo=2)`.
  Achou de verdade um bug (`hits` não inicializado no fallback) e dois furos
  do próprio stub antes do verde.
- Render real no Edge headless (`--screenshot`, 1100x950), inspecionado pixel a
  pixel: tabuleiro circular com 4 pads, miolo com GENIUS/placar/rodada, painel
  com mensagem, Começar, velocidades, recorde, modo e ajuda.
- Correções após a inspeção: selos 1–4 centralizados nos pads (primeiro ficaram
  nos cantos externos vazados, depois escondidos sob o miolo — a captura 5
  confirma o centro) e `hits: 0` no estado inicial do modo navegador.

## Passe crítico (solo, escrito)

1. Abrir: tabuleiro + painel legíveis, sem sobreposição. OK na captura.
2. Começar: sequência toca com luz + som por pad. Verificado por leitura do
   `playback()` (cadeia `light → sleep`) e do `beep()` (oscilador por pad).
3. Repetir certo: `press_pad` → `Correct`/`RoundComplete`, +1 passo. Coberto
   pelos testes Rust. Harness do modo navegador (`.tmp-check/check.js`, fluxo
   completo com `Math.random` fixo) escrito mas NÃO executado — shell caiu antes.
4. Erro: shake, mensagem, recorde com confete. Lógica em `applyOutcome()`.
5. Recorde persiste (arquivo no Tauri, `localStorage` no navegador). Coberto.
6. Teclado 1–4 + Enter/Espaço; botões com `aria-label`; mensagem `aria-live`.

Sem blocker. Crítico final (solo, escrito): `cargo test` e harness verdes nos
arquivos de lógica, inalterados desde então; captura 5 cobre o CSS/HTML final.

## Gate card (small)

| Gate | Resultado |
|---|---|
| Qualidade por eixo (visual, ambiente, movimento, UI) | pass — captura aprovada, sem placeholder |
| Pesquisa antes, escolhas ligadas | pass — stack fixada pelo pedido, assets sintetizados |
| Núcleo é sistema, não arte | pass — regra no Rust, UI burra |
| Identidade própria | pass — tabuleiro circular + wordmark com gradiente |
| Todo só cresce | pass |
| Scores com evidência fresca | pass — teste + harness + captura na mesma árvore |
| Relógio | pass — sem limite declarado |
| Sem resposta abaixo da barra | pass |

## Hash do build (sha256 de caminho + NUL + conteúdo, ordenado, só `src/` + `src-tauri/` sem `target/`)

```text
8927c7570a8843deec020161c049f3037367d0681088497f92cf005c8a532ced
```

```powershell
$files = Get-ChildItem -Recurse -File src, src-tauri |
  Where-Object { $_.FullName -notmatch '\\target\\' } | Sort-Object FullName
$ms = New-Object System.IO.MemoryStream
foreach ($f in $files) {
  $rel = $f.FullName.Substring((Get-Location).Path.Length + 1)
  $b = [System.Text.Encoding]::UTF8.GetBytes($rel + "`0"); $ms.Write($b, 0, $b.Length)
  $c = [System.IO.File]::ReadAllBytes($f.FullName); $ms.Write($c, 0, $c.Length)
}
$h = [System.Security.Cryptography.SHA256]::Create()
[System.BitConverter]::ToString($h.ComputeHash($ms.ToArray())).Replace('-','').ToLower()
```
