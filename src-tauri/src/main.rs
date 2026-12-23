mod game;

use game::{GeniusGame, Outcome, PressStatus, Snapshot};
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::Manager;

/// Estado compartilhado: o jogo e onde o recorde fica salvo.
struct AppState {
    inner: Mutex<GeniusGame>,
    data_file: PathBuf,
}

#[tauri::command]
fn start_game(state: tauri::State<'_, AppState>) -> Snapshot {
    let mut game = state.inner.lock().expect("game mutex");
    game.start();
    game.snapshot()
}

#[tauri::command]
fn press_pad(state: tauri::State<'_, AppState>, pad: u8) -> Outcome {
    let data_file = state.data_file.clone();
    let mut game = state.inner.lock().expect("game mutex");
    let outcome = game.press(pad);
    if outcome.status == PressStatus::Wrong && outcome.new_record {
        let _ = game::store_high_score(&data_file, outcome.high_score);
    }
    outcome
}

#[tauri::command]
fn get_snapshot(state: tauri::State<'_, AppState>) -> Snapshot {
    state.inner.lock().expect("game mutex").snapshot()
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| std::env::temp_dir().join("genius"));
            let data_file = dir.join("high_score.txt");
            let high = game::load_high_score(&data_file);
            app.manage(AppState {
                inner: Mutex::new(GeniusGame::new_random().with_high_score(high)),
                data_file,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            start_game,
            press_pad,
            get_snapshot
        ])
        .run(tauri::generate_context!())
        .expect("erro ao rodar o Genius");
}
