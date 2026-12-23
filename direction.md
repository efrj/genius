# direction.md — Genius (Tauri + Rust)

## Brief
Clone do Genius/Simon: 4 pads coloridos (verde, vermelho, amarelo, azul), cada um com
luz e som próprios. O jogo toca a sequência e o jogador repete. Cada rodada adiciona
1 passo e acelera. Errou = fim de jogo com placar e recorde. Botão iniciar/reiniciar,
3 velocidades, placar + recorde persistido.

- Stack fixada pelo pedido: Rust + Tauri (backend Rust, frontend web vanilla).
- Sem downloads de assets: pads são CSS, sons são WebAudio sintetizado, sem arquivos binários.
- Texto no jogo: título, placar, recorde, mensagens e ajuda. Rota C de tipografia
  (estilizar a fonte padrão) porque não há Python funcional para rodar `fonts.py`.

## Provas (setup)
- `cargo 1.97.0` e `rustc 1.97.0` presentes; `node v24.18.0` + npm presentes.
- Python ausente (stub da Microsoft Store falha) → `fonts.py` não roda; vai Rota C.
- Git: repo `C:/devel/genius`, branch `main`, remote `origin = git@github.com:efrj/genius.git`,
  1 commit (`Initial commit`). Push SSH com falha de rede na sandbox (porta 22 negada);
  tentativa de push será feita e o resultado reportado.
- Rede HTTPS (github/crates.io): em verificação; build Tauri depende dela para crates.

## Modo: small
Fatias completas: título, loop central, fim e restart, som, recorde local, run instructions,
este arquivo, `playtest.md` e lista de assets. Críticos: passes escritos + 1 rodada de
verificação jogável ao final, em vez das waves completas do full mode.

## Waivers:
- Quotas do full mode (8 concept sheets, 10 modelos sourced/generated, trailer,
  vídeos de cobertura, crawl de pesquisa, auditoria de taxonomia, stage waves e
  exit critics por estágio): dispensadas pelo próprio modo small — escopo de um
  jogo de memória de 1 tela não comporta esse volume.
- Comparação 2D x 3D real e escolha de engine por onda de agentes: dispensada —
  o pedido fixa Rust + Tauri (2D web).
- `fonts.py` (suggest/specimen/install/check): dispensado — sem Python funcional;
  vai tipografia Rota C com a fonte padrão estilizada. Sem arquivos de fonte no pacote.
- Assets externos (modelos, texturas, sons baixados): dispensados — tudo sintetizado
  em código (CSS + WebAudio), sem material de terceiros e sem risco de licença/NoAI.
- Push: se a sandbox continuar negando rede SSH/HTTPS, o push fica pendente e o
  relatório final traz o comando exato para rodar fora da sessão.
