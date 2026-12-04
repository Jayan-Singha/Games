// A simple vertical text menu that works with keyboard, gamepad and mouse.
import Phaser from 'phaser';
import { COLORS, FONT } from '../config';
import type { Controls } from '../input/Controls';

export interface MenuItem {
  label: string;
  action: () => void;
  disabled?: boolean;
}

export class Menu {
  private texts: Phaser.GameObjects.Text[] = [];
  private marker: Phaser.GameObjects.Text;
  private index = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private items: MenuItem[],
    spacing = 24,
    size = 16,
  ) {
    items.forEach((item, i) => {
      const t = scene.add
        .text(x, y + i * spacing, item.label, {
          fontFamily: FONT,
          fontSize: `${size}px`,
          fontStyle: 'bold',
          color: item.disabled ? '#6e7a68' : COLORS.ui,
          stroke: COLORS.uiDark,
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(1001);
      if (!item.disabled) {
        t.setInteractive({ useHandCursor: true });
        t.on('pointerover', () => this.select(i));
        t.on('pointerdown', () => this.activate());
      }
      this.texts.push(t);
    });
    this.marker = scene.add
      .text(0, 0, '>', { fontFamily: FONT, fontSize: `${size}px`, color: COLORS.uiAccent, stroke: COLORS.uiDark, strokeThickness: 4 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(1001);
    this.select(0);
  }

  private select(i: number) {
    this.index = i;
    this.texts.forEach((t, k) => {
      if (this.items[k].disabled) return;
      t.setColor(k === i ? COLORS.uiAccent : COLORS.ui);
      
    });
    const t = this.texts[i];
    this.marker.setPosition(Math.round(t.x - t.width / 2 - 14), t.y);
  }

  private move(dir: number) {
    let i = this.index;
    for (let n = 0; n < this.items.length; n++) {
      i = (i + dir + this.items.length) % this.items.length;
      if (!this.items[i].disabled) break;
    }
    this.select(i);
  }

  private activate() {
    this.items[this.index].action();
  }

  update(c: Controls) {
    if (c.justPressed('up')) this.move(-1);
    if (c.justPressed('down')) this.move(1);
    if (c.justPressed('confirm')) this.activate();
  }

  setVisible(v: boolean) {
    this.texts.forEach((t) => t.setVisible(v));
    this.marker.setVisible(v);
  }

  destroy() {
    this.texts.forEach((t) => t.destroy());
    this.marker.destroy();
  }
}

export const CONTROLS_HELP = [
  ['Move', 'Arrows / A D  -  left stick'],
  ['Sprint', 'Shift or X  -  X button, RB'],
  ['Jump', 'Space or Z  -  A (hold = higher)'],
  ['Crouch / stalk', 'Down or S'],
  ['Pounce', 'Crouch, then Jump'],
  ['Drop off a branch', 'Tap Down twice'],
  ['Climb a tree', 'Up at a trunk, Jump to leap off'],
  ['Interact', 'E  -  Y button (for later)'],
  ['Pause', 'Esc or P  -  Start'],
  ['Fullscreen / debug', 'F11 / F3'],
];

/** A panel listing the controls. Returns the objects so callers can destroy them. */
export function showControlsPanel(scene: Phaser.Scene, cx: number, cy: number) {
  const w = 380;
  const h = 44 + CONTROLS_HELP.length * 18;
  const objs: Phaser.GameObjects.GameObject[] = [];
  objs.push(
    scene.add.rectangle(cx, cy, w, h, 0x0b1410, 0.88).setStrokeStyle(2, 0xe8b45a, 0.8).setScrollFactor(0).setDepth(1000),
    scene.add
      .text(cx, cy - h / 2 + 16, 'Controls', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: COLORS.uiAccent })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(1001),
  );
  CONTROLS_HELP.forEach(([what, keys], i) => {
    const y = Math.round(cy - h / 2 + 40 + i * 18);
    objs.push(
      scene.add.text(cx - w / 2 + 18, y, what, { fontFamily: FONT, fontSize: '11px', color: COLORS.ui }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(1001),
      scene.add.text(cx - w / 2 + 140, y, keys, { fontFamily: FONT, fontSize: '11px', color: COLORS.uiSoft }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(1001),
    );
  });
  return objs;
}
