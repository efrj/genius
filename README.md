# Genius

Jogo de memória estilo Genius/Simon em **Rust + Tauri**: 4 pads coloridos com
luz e som. Observe a sequência, repita, e sobreviva — cada rodada adiciona um
passo e o recorde fica salvo.

## Jogar

Pré-requisitos: Rust (cargo) e WebView2 (já vem no Windows 10/11).

```powershell
cargo tauri dev
```

Build do instalador:

```powershell
cargo tauri build
```

Sem Tauri por perto, o jogo também abre direto no navegador (modo demonstração,
com o recorde no `localStorage`):

```powershell
start src/index.html
```

## Controles

- Clique/toque nos pads ou teclas **1–4**.
- **Enter/Espaço** começa ou reinicia.
- 3 velocidades: Lento, Normal, Turbo.

## Estrutura

- `src-tauri/src/game.rs` — regra do jogo (estado, sequência, recorde) + testes.
- `src-tauri/src/main.rs` — comandos Tauri (`start_game`, `press_pad`, `get_snapshot`).
- `src/` — frontend sem dependências: `index.html`, `styles.css`, `app.js`,
  `genius-core.js` (constantes puras, cobertas pelo harness de verificação).
- `direction.md` — direção do jogo; `playtest.md` — verificação;
  `ASSETS.md` — lista de assets.

## Regra

A sequência toca, o jogador repete. Acerto total fecha a rodada (+1 ponto, +1
passo). Erro encerra; placar acima do recorde vira novo recorde com confete.
