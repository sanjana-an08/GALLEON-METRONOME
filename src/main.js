(function () {
  "use strict";

  const canvas = document.getElementById("game-canvas");

  const overlays = {
    TITLE: document.getElementById("overlay-title"),
    PAUSED: document.getElementById("overlay-pause"),
    LEVEL_COMPLETE: document.getElementById("overlay-level-complete"),
    GAME_OVER: document.getElementById("overlay-gameover"),
    VICTORY: document.getElementById("overlay-victory"),
  };

  function showOverlay(state) {
    Object.entries(overlays).forEach(([key, el]) => {
      if (!el) return;
      el.classList.toggle("active", key === state);
    });
  }

  const ui = {
    onStateChange(game) {
      showOverlay(game.state);

      if (game.state === GM.CONFIG.STATES.TITLE) {
        document.getElementById("title-best").textContent = `Best Voyage: ${game.bestScore.toLocaleString()} pts`;
      }

      if (game.state === GM.CONFIG.STATES.LEVEL_COMPLETE) {
        document.getElementById("lc-kicker").textContent = `${game.level.roman} CLEARED`;
        document.getElementById("lc-heading").textContent = `${game.level.name} Conquered!`;
        document.getElementById("lc-score").textContent = game.deckScore.toLocaleString();
        document.getElementById("lc-coins").textContent = `${game.coinsCollected} / ${game.level.coins.length}`;
        document.getElementById("lc-syncs").textContent = String(game.deckPerfectSyncs);
        document.getElementById("lc-rank").textContent = GM.utils.computeRank(
          game.deckScore,
          game.deckPerfectSyncs,
          game.lives
        );
      }

      if (game.state === GM.CONFIG.STATES.GAME_OVER) {
        document.getElementById("go-copy").textContent = `Lost on ${game.level.roman}: ${game.level.name}.`;
        document.getElementById("go-score").textContent = game.score.toLocaleString();
        document.getElementById("go-best").textContent = game.bestScore.toLocaleString();
      }

      if (game.state === GM.CONFIG.STATES.VICTORY) {
        document.getElementById("vic-score").textContent = game.score.toLocaleString();
        document.getElementById("vic-best").textContent = game.bestScore.toLocaleString();
        document.getElementById("vic-syncs").textContent = String(game.perfectSyncs);
        document.getElementById("vic-rank").textContent = GM.utils.computeRank(
          game.score * 0.65,
          game.perfectSyncs,
          game.lives
        );
      }
    },
  };

  const game = new GM.Game(canvas, ui);

  // Wire UI buttons
  document.getElementById("btn-play").addEventListener("click", () => game.startNewGame(0));
  document.getElementById("btn-level-select").addEventListener("click", () => game.startNewGame(1));
  document.getElementById("btn-resume").addEventListener("click", () => game.togglePause());
  document.getElementById("btn-restart-pause").addEventListener("click", () => game.restartCurrentLevel());
  document.getElementById("btn-mute-pause").addEventListener("click", () => game.toggleMute());
  document.getElementById("btn-title-pause").addEventListener("click", () => game.goToTitle());
  document.getElementById("btn-next-level").addEventListener("click", () => game.nextLevel());
  document.getElementById("btn-replay-level").addEventListener("click", () => game.restartCurrentLevel());
  document.getElementById("btn-retry").addEventListener("click", () => game.restartCurrentLevel());
  document.getElementById("btn-title-go").addEventListener("click", () => game.goToTitle());
  document.getElementById("btn-play-again").addEventListener("click", () => game.startNewGame(0));
  document.getElementById("btn-title-vic").addEventListener("click", () => game.goToTitle());

  window.addEventListener("resize", () => game.renderer.resize());

  // Expose handle cleanly for optional debugging
  window.GALLEON_METRONOME = game;

  game.startLoop();
})();
