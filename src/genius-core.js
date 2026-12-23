/* Núcleo puro do frontend: constantes e regras sem DOM.
 * Carregado antes de app.js via <script> clássico e reutilizado pelos testes. */
(function (root) {
  "use strict";

  // Frequências do Simon clássico (Hz): verde, vermelho, amarelo, azul.
  var FREQS = [415.3, 310.1, 251.6, 209.3];

  // Tempos de aceso (on) e pausa (off) em ms por velocidade.
  var SPEEDS = {
    lento: { on: 550, off: 220 },
    normal: { on: 380, off: 160 },
    turbo: { on: 240, off: 110 }
  };

  var CORE = {
    PAD_COUNT: 4,
    FREQS: FREQS,
    SPEEDS: SPEEDS,

    isValidPad: function (pad) {
      return Number.isInteger(pad) && pad >= 0 && pad < 4;
    },

    freqForPad: function (pad) {
      if (!CORE.isValidPad(pad)) {
        throw new RangeError("pad inválido: " + pad);
      }
      return FREQS[pad];
    },

    speedFor: function (name) {
      if (!Object.prototype.hasOwnProperty.call(SPEEDS, name)) {
        throw new RangeError("velocidade inválida: " + name);
      }
      return SPEEDS[name];
    }
  };

  root.GeniusCore = CORE;
})(typeof window !== "undefined" ? window : globalThis);
