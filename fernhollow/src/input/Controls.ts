// One place that turns keyboard and gamepad into game "actions".
// Gameplay code asks "is jump pressed?", never "is Space down?", so rebinding
// keys or adding touch controls later only touches this file.
import Phaser from 'phaser';

export type Action =
  | 'left' | 'right' | 'up' | 'down'
  | 'jump' | 'sprint' | 'interact'
  | 'pause' | 'confirm' | 'back' | 'debug';

const KEYS: Record<Action, string[]> = {
  left: ['LEFT', 'A'],
  right: ['RIGHT', 'D'],
  up: ['UP', 'W'],
  down: ['DOWN', 'S'],
  jump: ['SPACE', 'Z', 'K'],
  sprint: ['SHIFT', 'X', 'J'],
  interact: ['E', 'C', 'L'],
  pause: ['ESC', 'P'],
  confirm: ['ENTER', 'SPACE', 'Z'],
  back: ['ESC', 'BACKSPACE', 'X'],
  debug: ['F3'],
};

// Standard gamepad layout (Xbox naming): A=0 B=1 X=2 Y=3 LB=4 RB=5 LT=6 RT=7 Back=8 Start=9, d-pad 12-15.
const PAD_BUTTONS: Partial<Record<Action, number[]>> = {
  left: [14],
  right: [15],
  up: [12],
  down: [13],
  jump: [0],
  sprint: [2, 5, 7],
  interact: [3],
  pause: [9],
  confirm: [0, 9],
  back: [1],
};
const STICK_DEADZONE = 0.35;

export class Controls {
  private keys = new Map<Action, Phaser.Input.Keyboard.Key[]>();
  private now = new Set<Action>();
  private before = new Set<Action>();

  constructor(private scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) return;
    for (const action of Object.keys(KEYS) as Action[]) {
      this.keys.set(action, KEYS[action].map((code) => kb.addKey(code, true, false)));
    }
  }

  /** Call once per frame before reading actions. */
  update() {
    [this.before, this.now] = [this.now, this.before];
    this.now.clear();
    for (const [action, keys] of this.keys) if (keys.some((k) => k.isDown)) this.now.add(action);

    const pad = this.pad();
    if (pad) {
      for (const action of Object.keys(PAD_BUTTONS) as Action[]) {
        if (PAD_BUTTONS[action]!.some((i) => pad.buttons[i]?.pressed)) this.now.add(action);
      }
      const [x, y] = [pad.axes[0] ?? 0, pad.axes[1] ?? 0];
      if (x < -STICK_DEADZONE) this.now.add('left');
      if (x > STICK_DEADZONE) this.now.add('right');
      if (y < -STICK_DEADZONE * 1.6) this.now.add('up');
      if (y > STICK_DEADZONE * 1.6) this.now.add('down');
    }
  }

  isDown(action: Action) {
    return this.now.has(action);
  }

  justPressed(action: Action) {
    return this.now.has(action) && !this.before.has(action);
  }

  justReleased(action: Action) {
    return !this.now.has(action) && this.before.has(action);
  }

  /** -1, 0 or 1 from left/right. */
  get moveX() {
    return (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0);
  }

  /** Forget held state, e.g. after unpausing, so a held key doesn't count as a fresh press. */
  sync() {
    this.update();
    this.before = new Set(this.now);
  }

  private pad(): Gamepad | null {
    // Read the browser Gamepad API directly: works the same in browsers and the desktop app.
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) if (p && p.connected) return p;
    return null;
  }

  destroy() {
    const kb = this.scene.input.keyboard;
    if (!kb) return;
    for (const keys of this.keys.values()) for (const k of keys) kb.removeKey(k, false, false);
    this.keys.clear();
  }
}
