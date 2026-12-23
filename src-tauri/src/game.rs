//! Núcleo do jogo Genius: máquina de estados pura, sem dependências do Tauri.
//!
//! Pads: 0 = verde, 1 = vermelho, 2 = amarelo, 3 = azul.
//! O frontend apenas mostra `sequence` e envia `press`; toda a regra vive aqui.

use rand::rngs::StdRng;
use rand::{Rng, SeedableRng};
use serde::Serialize;
use std::io;
use std::path::Path;

/// Quantidade de pads do Genius.
pub const PAD_COUNT: u8 = 4;

/// Resultado de um toque no pad.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum PressStatus {
    /// Acerto no meio da sequência.
    Correct,
    /// Último acerto da rodada: a sequência cresceu.
    RoundComplete,
    /// Erro: fim de jogo.
    Wrong,
    /// Toque ignorado (jogo parado, pad inválido ou jogo já encerrado).
    Ignored,
}

/// Foto do jogo para o frontend.
#[derive(Debug, Clone, Serialize)]
pub struct Snapshot {
    pub sequence: Vec<u8>,
    pub score: u32,
    pub round: usize,
    pub over: bool,
    pub high_score: u32,
    pub new_record: bool,
}

/// Resposta de cada toque, já com a sequência atualizada.
#[derive(Debug, Clone, Serialize)]
pub struct Outcome {
    pub status: PressStatus,
    pub score: u32,
    pub round: usize,
    pub over: bool,
    pub sequence: Vec<u8>,
    pub high_score: u32,
    pub new_record: bool,
}

#[derive(Debug)]
pub struct GeniusGame {
    sequence: Vec<u8>,
    hits: usize,
    score: u32,
    over: bool,
    high_score: u32,
    new_record: bool,
    rng: StdRng,
}

impl GeniusGame {
    /// Jogo determinístico (para testes e replays).
    pub fn new(seed: u64) -> Self {
        Self {
            sequence: Vec::new(),
            hits: 0,
            score: 0,
            over: false,
            high_score: 0,
            new_record: false,
            rng: StdRng::seed_from_u64(seed),
        }
    }

    /// Jogo com entropia do sistema (para jogar de verdade).
    pub fn new_random() -> Self {
        Self {
            sequence: Vec::new(),
            hits: 0,
            score: 0,
            over: false,
            high_score: 0,
            new_record: false,
            rng: StdRng::from_os_rng(),
        }
    }

    pub fn with_high_score(mut self, value: u32) -> Self {
        self.high_score = value;
        self
    }

    /// Começa (ou recomeça) a partida: sequência com 1 passo.
    pub fn start(&mut self) {
        self.sequence.clear();
        self.hits = 0;
        self.score = 0;
        self.over = false;
        self.new_record = false;
        self.push_step();
    }

    /// Registra um toque. No último acerto a rodada fecha e a sequência cresce.
    pub fn press(&mut self, pad: u8) -> Outcome {
        if self.over || self.sequence.is_empty() || pad >= PAD_COUNT {
            return self.outcome(PressStatus::Ignored);
        }
        if pad == self.sequence[self.hits] {
            self.hits += 1;
            if self.hits == self.sequence.len() {
                self.hits = 0;
                self.score += 1;
                self.push_step();
                return self.outcome(PressStatus::RoundComplete);
            }
            return self.outcome(PressStatus::Correct);
        }
        self.over = true;
        if self.score > self.high_score {
            self.high_score = self.score;
            self.new_record = true;
        }
        self.outcome(PressStatus::Wrong)
    }

    pub fn snapshot(&self) -> Snapshot {
        Snapshot {
            sequence: self.sequence.clone(),
            score: self.score,
            round: self.sequence.len(),
            over: self.over,
            high_score: self.high_score,
            new_record: self.new_record,
        }
    }

    fn outcome(&self, status: PressStatus) -> Outcome {
        Outcome {
            status,
            score: self.score,
            round: self.sequence.len(),
            over: self.over,
            sequence: self.sequence.clone(),
            high_score: self.high_score,
            new_record: self.new_record,
        }
    }

    fn push_step(&mut self) {
        self.sequence.push(self.rng.random_range(0..PAD_COUNT));
    }
}

/// Lê o recorde de um arquivo texto (retorna 0 se ausente ou inválido).
pub fn load_high_score(path: &Path) -> u32 {
    std::fs::read_to_string(path)
        .ok()
        .and_then(|text| text.trim().parse::<u32>().ok())
        .unwrap_or(0)
}

/// Grava o recorde em arquivo texto, criando o diretório quando preciso.
pub fn store_high_score(path: &Path, value: u32) -> io::Result<()> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    std::fs::write(path, value.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn start_cria_sequencia_de_um_passo_zerada() {
        let mut game = GeniusGame::new(7);
        game.start();
        assert_eq!(game.sequence.len(), 1);
        assert!(game.sequence[0] < PAD_COUNT);
        assert_eq!(game.score, 0);
        assert!(!game.over);
    }

    #[test]
    fn repetir_a_sequencia_completa_avanca_rodada_e_ponto() {
        let mut game = GeniusGame::new(42).with_high_score(0);
        game.start();
        let first = game.sequence[0];
        let outcome = game.press(first);
        assert_eq!(outcome.status, PressStatus::RoundComplete);
        assert_eq!(outcome.score, 1);
        assert_eq!(outcome.sequence.len(), 2);
    }

    #[test]
    fn acerto_parcial_nao_fecha_a_rodada() {
        let mut game = GeniusGame::new(42);
        game.start();
        // Fecha a rodada 1 para chegar a uma sequência de 2 passos.
        let first = game.sequence[0];
        game.press(first);
        assert_eq!(game.sequence.len(), 2);
        let outcome = game.press(game.sequence[0]);
        assert_eq!(outcome.status, PressStatus::Correct);
        assert_eq!(outcome.score, 1);
        assert_eq!(outcome.sequence.len(), 2);
    }

    #[test]
    fn erro_encerra_o_jogo_e_mantem_o_placar() {
        let mut game = GeniusGame::new(42);
        game.start();
        let first = game.sequence[0];
        game.press(first); // rodada 1 completa, placar 1
        let wrong = (game.sequence[0] + 1) % PAD_COUNT;
        let outcome = game.press(wrong);
        assert_eq!(outcome.status, PressStatus::Wrong);
        assert!(outcome.over);
        assert_eq!(outcome.score, 1);
    }

    #[test]
    fn recorde_novo_aparece_quando_placar_supera_o_anterior() {
        let mut game = GeniusGame::new(42).with_high_score(0);
        game.start();
        let first = game.sequence[0];
        game.press(first);
        let wrong = (game.sequence[0] + 1) % PAD_COUNT;
        let outcome = game.press(wrong);
        assert_eq!(outcome.status, PressStatus::Wrong);
        assert!(outcome.new_record);
        assert_eq!(outcome.high_score, 1);
    }

    #[test]
    fn sem_recorde_quando_placar_nao_supera() {
        let mut game = GeniusGame::new(9).with_high_score(10);
        game.start();
        let wrong = (game.sequence[0] + 1) % PAD_COUNT;
        let outcome = game.press(wrong);
        assert_eq!(outcome.status, PressStatus::Wrong);
        assert!(!outcome.new_record);
        assert_eq!(outcome.high_score, 10);
    }

    #[test]
    fn toques_ignorados_fora_de_jogo() {
        let mut game = GeniusGame::new(1);
        // Sem start: sequência vazia.
        assert_eq!(game.press(0).status, PressStatus::Ignored);
        // Pad inválido.
        game.start();
        assert_eq!(game.press(PAD_COUNT).status, PressStatus::Ignored);
        // Depois do fim.
        let wrong = (game.sequence[0] + 1) % PAD_COUNT;
        game.press(wrong);
        assert!(game.over);
        assert_eq!(game.press(game.sequence[0]).status, PressStatus::Ignored);
    }

    #[test]
    fn recorde_sobrevive_ao_arquivo() {
        let dir = std::env::temp_dir().join(format!(
            "genius-test-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let file = dir.join("nested").join("high_score.txt");
        assert_eq!(load_high_score(&file), 0);
        store_high_score(&file, 12).unwrap();
        assert_eq!(load_high_score(&file), 12);
        std::fs::write(&file, "lixo").unwrap();
        assert_eq!(load_high_score(&file), 0);
        std::fs::remove_dir_all(&dir).ok();
    }
}
