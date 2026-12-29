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
    constructor(canvas) {
      this.canvas = canvas || null;
      this.down = new Set();
      this.pressed = new Set();
      this.released = new Set();

      // Pointer state in logical canvas coordinates (0..1280, 0..720)
      this.pointerX = 0;
      this.pointerY = 0;
      this.pointerInside = false;
      this.pointerDown = false;
      this.pointerJustPressed = false;
      this.pointerJustReleased = false;
      this.rightJustPressed = false;
      this.wheelDelta = 0;

      this._onKeyDown = this._onKeyDown.bind(this);
      this._onKeyUp = this._onKeyUp.bind(this);
      this._onBlur = this._onBlur.bind(this);
      this._onPointerMove = this._onPointerMove.bind(this);
      this._onPointerDown = this._onPointerDown.bind(this);
      this._onPointerUp = this._onPointerUp.bind(this);
      this._onPointerLeave = this._onPointerLeave.bind(this);
      this._onWheel = this._onWheel.bind(this);
      this._onContextMenu = this._onContextMenu.bind(this);
      this.attach();
    }

    attach() {
      window.addEventListener("keydown", this._onKeyDown, { passive: false });
      window.addEventListener("keyup", this._onKeyUp);
      window.addEventListener("blur", this._onBlur);

      if (this.canvas) {
        this.canvas.addEventListener("pointermove", this._onPointerMove);
        this.canvas.addEventListener("pointerdown", this._onPointerDown);
        window.addEventListener("pointerup", this._onPointerUp);
        this.canvas.addEventListener("pointerleave", this._onPointerLeave);
        this.canvas.addEventListener("wheel", this._onWheel, { passive: false });
        this.canvas.addEventListener("contextmenu", this._onContextMenu);
      }
    }

    _updatePointerCoords(e) {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.pointerX = ((e.clientX - rect.left) / rect.width) * GM.CONFIG.LOGICAL_WIDTH;
      this.pointerY = ((e.clientY - rect.top) / rect.height) * GM.CONFIG.LOGICAL_HEIGHT;
      this.pointerInside = true;
    }

    _onPointerMove(e) {
      this._updatePointerCoords(e);
    }

    _onPointerDown(e) {
      this._updatePointerCoords(e);
      if (e.button === 2) {
        this.rightJustPressed = true;
        return;
      }
      if (e.button === 0) {
        this.pointerDown = true;
        this.pointerJustPressed = true;
        if (this.canvas && this.canvas.setPointerCapture) {
          try {
            this.canvas.setPointerCapture(e.pointerId);
          } catch (err) {
            // ignore capture error
          }
        }
      }
    }

    _onPointerUp(e) {
      this._updatePointerCoords(e);
      if (e.button === 0 || this.pointerDown) {
        this.pointerDown = false;
        this.pointerJustReleased = true;
      }
    }

    _onPointerLeave() {
      if (!this.pointerDown) {
        this.pointerInside = false;
      }
    }

    _onWheel(e) {
      this._updatePointerCoords(e);
      e.preventDefault();
      this.wheelDelta += Math.sign(e.deltaY);
    }

    _onContextMenu(e) {
      e.preventDefault();
    }

    setCursor(style) {
      if (this.canvas && this.canvas.style.cursor !== style) {
        this.canvas.style.cursor = style;
      }
    }

    _onKeyDown(e) {
      if (PREVENT_DEFAULT_KEYS.has(e.code) || e.code === "Tab") {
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
      this.pointerDown = false;
      this.pointerJustPressed = false;
      this.pointerJustReleased = false;
      this.rightJustPressed = false;
      this.wheelDelta = 0;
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
      this.pointerJustPressed = false;
      this.pointerJustReleased = false;
      this.rightJustPressed = false;
      this.wheelDelta = 0;
    }

    getMoveAxis() {
      const left = this.isDown(["KeyA", "ArrowLeft"]) ? -1 : 0;
      const right = this.isDown(["KeyD", "ArrowRight"]) ? 1 : 0;
      return left + right;
    }

    // -1 = slide UP (shorter/safer), +1 = slide DOWN (longer/lower)
    getSlideAxis() {
      const up = this.isDown(["KeyQ"]) ? -1 : 0;
      const down = this.isDown(["KeyE"]) ? 1 : 0;
      return up + down;
    }

    wasCyclePendulumPressed() {
      return this.wasPressed(["Tab"]);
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
      return this.wasPressed(["ShiftLeft", "ShiftRight", "KeyJ", "KeyK"]) || this.rightJustPressed;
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
