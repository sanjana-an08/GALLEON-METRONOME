(function () {
  "use strict";

  window.GM = window.GM || {};

  const PREVENT_DEFAULT_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
  ]);

  class InputManager {
    constructor() {
      this.down = new Set();
      this.pressed = new Set();
      this.released = new Set();
      this._onKeyDown = this._onKeyDown.bind(this);
      this._onKeyUp = this._onKeyUp.bind(this);
      this._onBlur = this._onBlur.bind(this);
      this.attach();
    }

    attach() {
      window.addEventListener("keydown", this._onKeyDown, { passive: false });
      window.addEventListener("keyup", this._onKeyUp);
      window.addEventListener("blur", this._onBlur);
    }

    _onKeyDown(e) {
      if (PREVENT_DEFAULT_KEYS.has(e.code)) {
        e.preventDefault();
      }
      if (!this.down.has(e.code)) {
        this.pressed.add(e.code);
      }
      this.down.add(e.code);
    }

    _onKeyUp(e) {
      this.down.delete(e.code);
      this.released.add(e.code);
    }

    _onBlur() {
      this.down.clear();
      this.pressed.clear();
      this.released.clear();
    }

    isDown(codes) {
      for (let i = 0; i < codes.length; i++) {
        if (this.down.has(codes[i])) return true;
      }
      return false;
    }

    wasPressed(codes) {
      for (let i = 0; i < codes.length; i++) {
        if (this.pressed.has(codes[i])) return true;
      }
      return false;
    }

    wasReleased(codes) {
      for (let i = 0; i < codes.length; i++) {
        if (this.released.has(codes[i])) return true;
      }
      return false;
    }

    endFrame() {
      this.pressed.clear();
      this.released.clear();
    }

    getMoveAxis() {
      const left = this.isDown(["KeyA", "ArrowLeft"]) ? -1 : 0;
      const right = this.isDown(["KeyD", "ArrowRight"]) ? 1 : 0;
      return left + right;
    }

    isJumpHeld() {
      return this.isDown(["KeyW", "ArrowUp", "Space"]);
    }

    wasJumpPressed() {
      return this.wasPressed(["KeyW", "ArrowUp", "Space"]);
    }

    wasJumpReleased() {
      return this.wasReleased(["KeyW", "ArrowUp", "Space"]);
    }

    wasDashPressed() {
      return this.wasPressed(["ShiftLeft", "ShiftRight", "KeyJ", "KeyK"]);
    }

    wasPausePressed() {
      return this.wasPressed(["KeyP", "Escape"]);
    }

    wasRestartPressed() {
      return this.wasPressed(["KeyR"]);
    }

    wasMutePressed() {
      return this.wasPressed(["KeyM"]);
    }
  }

  GM.InputManager = InputManager;
})();
