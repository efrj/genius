/* Genius — UI e fiação com o backend Rust (Tauri) ou modo navegador puro. */
(function () {
  "use strict";

  var CORE = window.GeniusCore;
  var TAURI = window.__TAURI__ && window.__TAURI__.core ? window.__TAURI__.core : null;

  var board = document.getElementById("board");
  var pads = Array.prototype.slice.call(board.querySelectorAll(".pad"));
  var scoreEl = document.getElementById("score");
  var roundEl = document.getElementById("round");
  var highEl = document.getElementById("highScore");
  var messageEl = document.getElementById("message");
  var statusCard = document.getElementById("statusCard");
  var recordCard = document.getElementById("recordCard");
  var startBtn = document.getElementById("startBtn");
  var speedBtns = Array.prototype.slice.call(document.querySelectorAll(".speed"));
  var confettiCanvas = document.getElementById("confetti");

  var state = {
    phase: "idle", // idle | showing | input | over
    sequence: [],
    score: 0,
    highScore: 0,
    speed: "normal",
    // Espelho local usado fora do Tauri (arquivo aberto no navegador).
    local: { sequence: [], score: 0, over: false }
  };

  /* ---------- áudio (WebAudio, sem arquivos) ---------- */

  var audioCtx = null;
  function beep(pad, ms) {
    try {
      if (!audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.value = CORE.freqForPad(pad);
      gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.5, audioCtx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + ms / 1000);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + ms / 1000 + 0.05);
    } catch (e) {
      /* sem áudio: o jogo continua visual */
    }
  }

  /* ---------- backend: Tauri ou espelho local ---------- */

  function localStart() {
    state.local = { sequence: [rndPad()], score: 0, over: false, hits: 0 };
    return snapshotFromLocal();
  }

  function rndPad() {
    return Math.floor(Math.random() * CORE.PAD_COUNT);
  }

  function snapshotFromLocal() {
    return {
      sequence: state.local.sequence.slice(),
      score: state.local.score,
      round: state.local.sequence.length,
      over: state.local.over,
      high_score: state.highScore,
      new_record: false
    };
  }

  function localPress(pad) {
    var game = state.local;
    var pos = game.hits;
    var status;
    if (pad === game.sequence[pos]) {
      game.hits += 1;
      if (game.hits === game.sequence.length) {
        game.hits = 0;
        game.score += 1;
        game.sequence.push(rndPad());
        status = "round_complete";
      } else {
        status = "correct";
      }
    } else {
      game.over = true;
      status = "wrong";
    }
    var snap = snapshotFromLocal();
    snap.hits = undefined;
    var newRecord = status === "wrong" && snap.score > state.highScore;
    if (newRecord) {
      state.highScore = snap.score;
      try { localStorage.setItem("genius.highScore", String(state.highScore)); } catch (e) {}
    }
    return {
      status: status,
      score: snap.score,
      round: snap.round,
      over: snap.over,
      sequence: snap.sequence,
      high_score: state.highScore,
      new_record: newRecord
    };
  }

  function rpc(cmd, args) {
    if (TAURI) return TAURI.invoke(cmd, args || {});
    if (cmd === "start_game") {
      return Promise.resolve(localStart());
    }
    if (cmd === "press_pad") return Promise.resolve(localPress(args.pad));
    if (cmd === "get_snapshot") return Promise.resolve(snapshotFromLocal());
    return Promise.reject(new Error("comando desconhecido: " + cmd));
  }

  /* ---------- apresentação ---------- */

  function setMessage(text) {
    messageEl.textContent = text;
  }

  function setPhase(phase) {
    state.phase = phase;
    board.setAttribute("data-phase", phase);
    if (statusCard) statusCard.setAttribute("data-phase", phase);
  }

  function render(score, round, high) {
    scoreEl.textContent = String(score);
    roundEl.textContent = round > 0 ? String(round) : "–";
    highEl.textContent = String(high);
  }

  function light(pad, ms) {
    var el = pads[pad];
    el.classList.add("is-lit");
    board.setAttribute("data-lit", String(pad));
    beep(pad, ms);
    setTimeout(function () {
      el.classList.remove("is-lit");
      if (board.getAttribute("data-lit") === String(pad)) {
        board.removeAttribute("data-lit");
      }
    }, ms);
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function playback(sequence) {
    var timing = CORE.speedFor(state.speed);
    setPhase("showing");
    setMessage("Observe a sequência…");
    board.classList.add("is-locked");
    var chain = Promise.resolve();
    sequence.forEach(function (pad) {
      chain = chain.then(function () {
        light(pad, timing.on);
        return sleep(timing.on + timing.off);
      });
    });
    return chain.then(function () {
      board.classList.remove("is-locked");
      setPhase("input");
      setMessage("Sua vez! Repita a sequência.");
    });
  }

  function shake() {
    board.classList.add("is-shake");
    setTimeout(function () { board.classList.remove("is-shake"); }, 500);
  }

  function confettiBurst() {
    try {
      var ctx = confettiCanvas.getContext("2d");
      var w = (confettiCanvas.width = window.innerWidth);
      var h = (confettiCanvas.height = window.innerHeight);
      var colors = ["#22c55e", "#ef4444", "#eab308", "#3b82f6", "#ffffff"];
      var parts = [];
      for (var i = 0; i < 120; i++) {
        parts.push({
          x: w / 2, y: h / 2,
          vx: (Math.random() - 0.5) * 14,
          vy: Math.random() * -12 - 3,
          s: Math.random() * 6 + 3,
          c: colors[i % colors.length],
          r: Math.random() * Math.PI
        });
      }
      var frames = 0;
      (function tick() {
        ctx.clearRect(0, 0, w, h);
        parts.forEach(function (p) {
          p.x += p.vx; p.y += p.vy; p.vy += 0.45; p.r += 0.1;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.r);
          ctx.fillStyle = p.c;
          ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6);
          ctx.restore();
        });
        if (++frames < 70) requestAnimationFrame(tick);
        else ctx.clearRect(0, 0, w, h);
      })();
    } catch (e) { /* confete é opcional */ }
  }

  /* ---------- fluxo do jogo ---------- */

  function applyOutcome(outcome) {
    state.score = outcome.score;
    state.sequence = outcome.sequence;
    render(outcome.score, outcome.round, outcome.high_score);
    if (outcome.status === "wrong") {
      setPhase("over");
      shake();
      if (outcome.new_record) {
        if (recordCard) recordCard.classList.add("is-new");
        setMessage("Novo recorde: " + outcome.score + "! Mandou bem demais.");
        confettiBurst();
      } else {
        setMessage("Errou! Placar " + outcome.score + ". Tente superar seu recorde.");
      }
      startBtn.textContent = "Jogar de novo";
      startBtn.disabled = false;
    } else if (outcome.status === "round_complete") {
      setMessage("Boa! Rodada " + outcome.score + " completa.");
      playback(outcome.sequence);
    }
  }

  function onPad(pad) {
    if (state.phase !== "input") return;
    light(pad, 180);
    rpc("press_pad", { pad: pad }).then(applyOutcome).catch(function (err) {
      setMessage("Falha ao falar com o jogo: " + err.message);
    });
  }

  function start() {
    startBtn.disabled = true;
    startBtn.textContent = "Começar";
    if (recordCard) recordCard.classList.remove("is-new");
    try { if (audioCtx && audioCtx.state === "suspended") audioCtx.resume(); } catch (e) {}
    rpc("start_game").then(function (snap) {
      setPhase("showing");
      state.score = 0;
      state.sequence = snap.sequence;
      state.highScore = snap.high_score || state.highScore;
      render(0, snap.round, state.highScore);
      return playback(snap.sequence);
    }).catch(function (err) {
      setPhase("idle");
      setMessage("Falha ao começar: " + err.message);
      startBtn.disabled = false;
    });
  }

  pads.forEach(function (el) {
    el.addEventListener("click", function () {
      onPad(parseInt(el.getAttribute("data-pad"), 10));
    });
  });

  document.addEventListener("keydown", function (ev) {
    var map = { 1: 0, 2: 1, 3: 2, 4: 3 };
    if (Object.prototype.hasOwnProperty.call(map, ev.key)) {
      onPad(map[ev.key]);
    } else if ((ev.key === "Enter" || ev.key === " ") && state.phase !== "showing" && state.phase !== "input") {
      ev.preventDefault();
      start();
    }
  });

  speedBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      speedBtns.forEach(function (b) { b.classList.remove("is-active"); });
      btn.classList.add("is-active");
      state.speed = btn.getAttribute("data-speed");
    });
  });

  startBtn.addEventListener("click", start);

  // Recorde inicial: backend no Tauri, localStorage no navegador.
  (function initHigh() {
    var local = 0;
    try { local = parseInt(localStorage.getItem("genius.highScore") || "0", 10) || 0; } catch (e) {}
    if (TAURI) {
      rpc("get_snapshot").then(function (snap) {
        state.highScore = snap.high_score || 0;
        render(0, 0, state.highScore);
      }).catch(function () {
        state.highScore = local;
        render(0, 0, local);
      });
    } else {
      state.highScore = local;
      render(0, 0, local);
    }
  })();
})();
