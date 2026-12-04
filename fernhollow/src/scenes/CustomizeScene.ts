// "Your cat": shape and colour the player's cat. Two pages (Body, Coat), with
// a big live preview of the procedural cat that stands, walks and trots so
// every change can be seen in motion. Saved straight into the save file.
import Phaser from 'phaser';
import { COLORS, FONT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { gameState } from '../core/GameState';
import {
  BUILD_SLIDERS, COAT_COLOURS, DEFAULT_LOOK, EYE_COLOURS, PATTERNS,
  cloneLook, randomLook, type CatLook,
} from '../data/catLook';
import { CatRig, type RigGround, type RigInput } from '../entities/CatRig';
import { Controls } from '../input/Controls';
import { SceneryView } from '../scenery/SceneryView';
import type { SceneryState } from '../scenery/types';

type Page = 'body' | 'coat';

interface Row {
  label: string;
  /** Current value text (sliders draw pips instead). */
  value?: () => string;
  slider?: () => number;
  swatch?: () => string;
  change?: (dir: number) => void;
  press?: () => void;
}

const PREVIEW_SCALE = 4;
const PREVIEW = { x: 158, y: 268 };
const PANEL = { x: 318, y: 34, w: 310, h: 236 };
const ROW_H = 21;
/** The preview cat stands on flat ground at y = 0 in its own little world. */
const FLAT: RigGround = { surfaceBetween: (_x, yTop, yBottom) => (yTop <= 0 && yBottom >= 0 ? 0 : null) };
const MODES = ['Standing', 'Walking', 'Trotting', 'Stalking'] as const;

export class CustomizeScene extends Phaser.Scene {
  private controls!: Controls;
  private view!: SceneryView;
  private look!: CatLook;
  private rig!: CatRig;
  private page: Page = 'body';
  private index = 0;
  private rows: Row[] = [];
  private rowObjs: Phaser.GameObjects.GameObject[] = [];
  private gfx!: Phaser.GameObjects.Graphics;
  private tabTexts: Record<Page, Phaser.GameObjects.Text> = {} as never;
  private modeText!: Phaser.GameObjects.Text;
  private mode = 0;
  private modeAuto = true;
  private modeTime = 0;
  private catX = 0;
  private facing: 1 | -1 = 1;
  private holdDir = 0;
  private holdTime = 0;

  constructor() {
    super('Customize');
  }

  create() {
    this.controls = new Controls(this);
    this.look = cloneLook(gameState.data.profile.look);
    this.page = 'body';
    this.index = 1;
    this.mode = 0;
    this.modeAuto = true;
    this.modeTime = 0;

    // The title forest behind, dimmed.
    const state = this.registry.get('scenery') as SceneryState;
    this.view = new SceneryView(this, state, false);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0b1410, 0.45).setOrigin(0).setDepth(900);

    const title = this.add
      .text(PREVIEW.x, 22, 'Your cat', { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: COLORS.ui, stroke: COLORS.uiDark, strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(1000);
    title.setShadow(0, 2, COLORS.uiDark, 0, true, true);

    // Preview stage: a mossy mound for the cat to stand on.
    const stage = this.add.graphics().setDepth(950);
    stage.fillStyle(0x0b1410, 0.55).fillRoundedRect(18, 44, 282, 296, 6);
    stage.fillStyle(0x4f7a37, 1).fillEllipse(PREVIEW.x, PREVIEW.y + 14, 250, 34);
    stage.fillStyle(0x6c9a45, 1).fillEllipse(PREVIEW.x, PREVIEW.y + 9, 236, 22);
    stage.fillStyle(0x86b356, 1).fillEllipse(PREVIEW.x, PREVIEW.y + 5, 210, 12);

    this.rig = new CatRig(this, FLAT, this.look, `cat-preview-${Date.now()}`);
    this.rig.image.setScale(PREVIEW_SCALE).setDepth(960);
    this.catX = 0;
    this.facing = 1;
    this.rig.reset(this.rigInput(0, false));

    this.modeText = this.add
      .text(PREVIEW.x, PREVIEW.y + 40, '', { fontFamily: FONT, fontSize: '11px', color: COLORS.uiSoft, stroke: COLORS.uiDark, strokeThickness: 3 })
      .setOrigin(0.5)
      .setDepth(1000)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.cycleMode());

    // Settings panel.
    const panel = this.add.graphics().setDepth(950);
    panel.fillStyle(0x0b1410, 0.72).fillRoundedRect(PANEL.x, PANEL.y - 22, PANEL.w, PANEL.h + 26, 6);
    panel.lineStyle(1, 0xe8b45a, 0.35).strokeRoundedRect(PANEL.x, PANEL.y - 22, PANEL.w, PANEL.h + 26, 6);
    (['body', 'coat'] as Page[]).forEach((p, i) => {
      this.tabTexts[p] = this.add
        .text(PANEL.x + 80 + i * 150, PANEL.y - 9, p === 'body' ? 'Body' : 'Coat & eyes', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: COLORS.ui, stroke: COLORS.uiDark, strokeThickness: 4 })
        .setOrigin(0.5)
        .setDepth(1000)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.setPage(p));
    });
    this.gfx = this.add.graphics().setDepth(1000);
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 6, 'Up/Down choose   Left/Right change   Tab or Q/E page   P preview   Esc done', {
        fontFamily: FONT, fontSize: '10px', color: COLORS.ui, stroke: COLORS.uiDark, strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setDepth(1000)
      .setAlpha(0.85);

    const kb = this.input.keyboard!;
    kb.on('keydown-TAB', (e: KeyboardEvent) => {
      e.preventDefault();
      this.setPage(this.page === 'body' ? 'coat' : 'body');
    });
    kb.on('keydown-Q', () => this.setPage('body'));
    kb.on('keydown-E', () => this.setPage('coat'));
    kb.on('keydown-P', () => this.cycleMode());
    this.setPage('body');

    this.cameras.main.fadeIn(250, 11, 20, 16);
    this.controls.sync();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.controls.destroy();
      this.view.destroy();
      this.rig.destroy();
      kb.removeAllListeners();
    });
  }

  // --------------------------------------------------------------- pages

  private setPage(p: Page) {
    this.page = p;
    this.tabTexts.body.setColor(p === 'body' ? COLORS.uiAccent : COLORS.uiSoft);
    this.tabTexts.coat.setColor(p === 'coat' ? COLORS.uiAccent : COLORS.uiSoft);
    this.rows = p === 'body' ? this.bodyRows() : this.coatRows();
    this.index = Math.min(this.index, this.rows.length - 1);
    this.buildRows();
  }

  private bodyRows(): Row[] {
    const b = this.look.build;
    const rows: Row[] = BUILD_SLIDERS.map((s) => ({
      label: s.label,
      slider: () => b[s.key],
      change: (dir: number) => {
        b[s.key] = Phaser.Math.Clamp(b[s.key] + dir, 0, 10);
        this.changed();
      },
    }));
    rows.push({ label: 'Reset body', press: () => {
      this.look.build = { ...DEFAULT_LOOK.build };
      this.setPage('body');
      this.changed();
    } });
    rows.push({ label: 'Done', press: () => this.done() });
    return rows;
  }

  private coatRows(): Row[] {
    const c = this.look.coat;
    const step = <T extends { id: string }>(list: T[], id: string, dir: number) =>
      list[(list.findIndex((x) => x.id === id) + dir + list.length) % list.length].id;
    return [
      {
        label: 'Pattern',
        value: () => PATTERNS.find((p) => p.id === c.pattern)!.name,
        change: (d) => {
          c.pattern = step(PATTERNS, c.pattern, d) as typeof c.pattern;
          this.changed();
        },
      },
      {
        label: 'Coat colour',
        value: () => COAT_COLOURS.find((x) => x.id === c.colour)!.name,
        swatch: () => COAT_COLOURS.find((x) => x.id === c.colour)!.base,
        change: (d) => {
          c.colour = step(COAT_COLOURS, c.colour, d);
          this.changed();
        },
      },
      {
        label: 'Eye colour',
        value: () => EYE_COLOURS.find((x) => x.id === c.eyes)!.name,
        swatch: () => EYE_COLOURS.find((x) => x.id === c.eyes)!.colour,
        change: (d) => {
          c.eyes = step(EYE_COLOURS, c.eyes, d);
          this.changed();
        },
      },
      { label: 'Random coat', press: () => {
        const r = randomLook();
        this.look.coat = r.coat;
        this.setPage('coat');
        this.changed();
      } },
      { label: 'Random cat', press: () => {
        this.look = randomLook();
        this.setPage('coat');
        this.changed();
      } },
      { label: 'Done', press: () => this.done() },
    ];
  }

  private buildRows() {
    this.rowObjs.forEach((o) => o.destroy());
    this.rowObjs = [];
    this.rows.forEach((row, i) => {
      const y = PANEL.y + 14 + i * ROW_H;
      const isButton = !!row.press;
      const t = this.add
        .text(isButton ? PANEL.x + PANEL.w / 2 : PANEL.x + 20, y, row.label, {
          fontFamily: FONT, fontSize: '13px', fontStyle: isButton ? 'bold' : 'normal', color: COLORS.ui, stroke: COLORS.uiDark, strokeThickness: 3,
        })
        .setOrigin(isButton ? 0.5 : 0, 0.5)
        .setDepth(1001);
      // Mouse: click a row to select it; click the left or right half of its value to change it.
      const hit = this.add.zone(PANEL.x + 6, y - ROW_H / 2, PANEL.w - 12, ROW_H).setOrigin(0).setDepth(1002).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', (p: Phaser.Input.Pointer) => {
        this.index = i;
        if (row.press) row.press();
        else if (row.change && p.x > PANEL.x + 130) row.change(p.x < PANEL.x + 130 + 85 ? -1 : 1);
        this.redraw();
      });
      this.rowObjs.push(t, hit);
      if (row.value) {
        const v = this.add
          .text(PANEL.x + 215, y, '', { fontFamily: FONT, fontSize: '12px', color: COLORS.ui, stroke: COLORS.uiDark, strokeThickness: 3 })
          .setOrigin(0.5)
          .setDepth(1001)
          .setName('value');
        v.setData('row', i);
        this.rowObjs.push(v);
      }
    });
    this.redraw();
  }

  /** Repaint selection, sliders, swatches and value labels. */
  private redraw() {
    const g = this.gfx;
    g.clear();
    this.rows.forEach((row, i) => {
      const y = PANEL.y + 14 + i * ROW_H;
      const sel = i === this.index;
      if (sel) {
        g.fillStyle(0xe8b45a, 0.16).fillRoundedRect(PANEL.x + 8, y - ROW_H / 2 + 1, PANEL.w - 16, ROW_H - 2, 3);
        g.fillStyle(0xe8b45a, 1).fillTriangle(PANEL.x + 10, y - 4, PANEL.x + 10, y + 4, PANEL.x + 15, y);
      }
      if (row.slider) {
        // Eleven pips from 0 to 10, with arrows either side.
        const v = row.slider();
        const x0 = PANEL.x + 152;
        for (let k = 0; k <= 10; k++) {
          const on = k <= v;
          g.fillStyle(on ? 0xe8b45a : 0x3b4a35, 1).fillRect(x0 + k * 11, y - 3, 8, 6);
          if (k === v) g.fillStyle(0xf4ead2, 1).fillRect(x0 + k * 11, y - 5, 8, 10);
        }
        this.arrows(g, x0 - 10, x0 + 11 * 11 + 3, y, sel);
      }
      if (row.value) {
        this.arrows(g, PANEL.x + 140, PANEL.x + 290, y, sel);
        if (row.swatch) {
          g.fillStyle(0x0b1410, 1).fillRect(PANEL.x + 153, y - 6, 12, 12);
          g.fillStyle(Phaser.Display.Color.HexStringToColor(row.swatch()).color, 1).fillRect(PANEL.x + 154, y - 5, 10, 10);
        }
      }
    });
    for (const o of this.rowObjs) {
      if (o.name !== 'value') continue;
      const t = o as Phaser.GameObjects.Text;
      const row = this.rows[t.getData('row') as number];
      t.setText(row.value!());
      t.setColor(this.rows.indexOf(row) === this.index ? COLORS.uiAccent : COLORS.ui);
      t.setX(row.swatch ? PANEL.x + 225 : PANEL.x + 215);
    }
  }

  private arrows(g: Phaser.GameObjects.Graphics, xl: number, xr: number, y: number, sel: boolean) {
    g.fillStyle(sel ? 0xe8b45a : 0x6e7a68, 1);
    g.fillTriangle(xl + 5, y - 4, xl + 5, y + 4, xl, y);
    g.fillTriangle(xr, y - 4, xr, y + 4, xr + 5, y);
  }

  private changed() {
    this.rig.setLook(this.look);
    gameState.data.profile.look = cloneLook(this.look);
    gameState.save();
    this.redraw();
  }

  private cycleMode() {
    this.modeAuto = false;
    this.mode = (this.mode + 1) % MODES.length;
    this.modeTime = 0;
  }

  private done() {
    gameState.data.profile.look = cloneLook(this.look);
    gameState.save();
    this.cameras.main.fadeOut(200, 11, 20, 16);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Menu'));
  }

  // -------------------------------------------------------------- update

  private rigInput(vx: number, crouching: boolean): RigInput {
    return { x: this.catX, y: 0, vx, vy: 0, facing: this.facing, grounded: true, crouching, pouncing: false, climb: null, land: 0 };
  }

  update(_t: number, deltaMs: number) {
    const dt = Math.min(deltaMs / 1000, 0.05);
    const c = this.controls;
    c.update();
    this.view.update(dt);

    if (c.justPressed('back')) this.done();
    if (c.justPressed('up')) this.index = (this.index - 1 + this.rows.length) % this.rows.length;
    if (c.justPressed('down')) this.index = (this.index + 1) % this.rows.length;
    const row = this.rows[this.index];
    if (row.press && c.justPressed('confirm')) row.press();
    // Left/right with key repeat when held.
    const dir = c.isDown('left') ? -1 : c.isDown('right') ? 1 : 0;
    if (dir !== this.holdDir) {
      this.holdDir = dir;
      this.holdTime = 0;
      if (dir && row.change) row.change(dir);
    } else if (dir && row.change) {
      this.holdTime += dt;
      if (this.holdTime > 0.35) {
        this.holdTime -= 0.09;
        row.change(dir);
      }
    }
    if (c.justPressed('up') || c.justPressed('down')) this.redraw();

    // Preview: stand, then walk on the spot, then trot, then stalk (auto cycles until P is pressed).
    this.modeTime += dt;
    if (this.modeAuto && this.modeTime > 3.5) {
      this.mode = (this.mode + 1) % MODES.length;
      this.modeTime = 0;
      if (this.mode === 0) this.facing = this.facing === 1 ? -1 : 1;
    }
    const speed = [0, 60, 170, 45][this.mode];
    const vx = speed * this.facing;
    this.catX += vx * dt;
    this.rig.update(dt, this.rigInput(vx, this.mode === 3), null);
    // The cat walks on the spot: keep the image centred on the stage.
    this.rig.image.setPosition(PREVIEW.x, PREVIEW.y);
    this.modeText.setText(`${MODES[this.mode]}  (P to change)`);
  }
}
