// Heads-up display drawn over the Play scene: who you are, whose land you're
// on, short messages, and the F3 debug readout. Hunting/clan meters go here later.
import Phaser from 'phaser';
import { COLORS, FONT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { clanById } from '../data/clans';
import { gameState } from '../core/GameState';
import type { ClanSystem } from '../systems/clan/ClanSystem';
import type { PlayScene } from './PlayScene';

export class HudScene extends Phaser.Scene {
  private play!: PlayScene;
  private territory!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private debugText!: Phaser.GameObjects.Text;
  private toastTween?: Phaser.Tweens.Tween;
  private fpsSmoothed = 60;

  constructor() {
    super('Hud');
  }

  create() {
    this.play = this.scene.get('Play') as PlayScene;
    const clanSys = this.play.systems.get<ClanSystem>('clan');
    const clan = clanSys?.playerClan;

    const rank = clanSys?.playerRank;
    const panel = this.add.graphics();
    panel.fillStyle(0x0b1410, 0.55).fillRoundedRect(6, 6, 176, 36, 4);
    panel.fillStyle(clan?.color ?? 0x888888, 1).fillRect(11, 11, 4, 26);
    this.add.text(20, 9, `${gameState.data.profile.name} · ${rank?.name ?? ''} of ${clan?.name ?? '?'}`, {
      fontFamily: FONT,
      fontSize: '12px',
      fontStyle: 'bold',
      color: COLORS.ui,
    });
    this.territory = this.add.text(20, 24, '', { fontFamily: FONT, fontSize: '10px', color: COLORS.uiSoft });

    this.add
      .text(GAME_WIDTH - 6, 6, 'Esc  pause', { fontFamily: FONT, fontSize: '10px', color: COLORS.ui, stroke: COLORS.uiDark, strokeThickness: 3 })
      .setOrigin(1, 0)
      .setAlpha(0.8);

    const hint = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 12, 'Arrows move   Shift sprint   Space jump   Down stalk   Down+Space pounce   Up climb', {
        fontFamily: FONT,
        fontSize: '10px',
        color: COLORS.ui,
        stroke: COLORS.uiDark,
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: hint, alpha: 0, delay: 9000, duration: 1500 });

    this.toast = this.add
      .text(GAME_WIDTH / 2, 60, '', {
        fontFamily: FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: COLORS.ui,
        stroke: COLORS.uiDark,
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.debugText = this.add
      .text(GAME_WIDTH - 6, 22, '', {
        fontFamily: FONT,
        fontSize: '10px',
        color: '#d8ffd0',
        backgroundColor: 'rgba(0,0,0,0.55)',
        padding: { x: 4, y: 3 },
      })
      .setOrigin(1, 0);

    const bus = this.play.bus;
    let firstTerritory = true;
    const offs = [
      bus.on('territory:enter', ({ clanId }) => {
        const c = clanById(clanId);
        this.territory.setText(c ? `${c.name} territory` : 'Unclaimed land');
        if (!firstTerritory) this.showToast(c ? (c.id === clan?.id ? 'Back in home territory' : `Entering ${c.name} territory`) : 'Leaving clan lands');
        firstTerritory = false;
      }),
      bus.on('checkpoint:reached', () => this.showToast('Checkpoint')),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => offs.forEach((o) => o()));
  }

  showToast(msg: string) {
    this.toastTween?.stop();
    this.toast.setText(msg).setAlpha(0).setY(66);
    this.toastTween = this.tweens.add({
      targets: this.toast,
      alpha: { from: 0, to: 1 },
      y: 60,
      duration: 250,
      yoyo: true,
      hold: 1400,
    });
  }

  update(_t: number, deltaMs: number) {
    if (!this.play.debugEnabled) {
      if (this.debugText.visible) this.debugText.setVisible(false);
      return;
    }
    this.fpsSmoothed += (1000 / Math.max(deltaMs, 1) - this.fpsSmoothed) * 0.1;
    const p = this.play.player;
    this.debugText.setVisible(true).setText(
      [
        `fps ${this.fpsSmoothed.toFixed(0)}`,
        `pos ${p.x.toFixed(0)}, ${p.y.toFixed(0)}`,
        `vel ${p.vx.toFixed(0)}, ${p.vy.toFixed(0)}`,
        `${p.motion}${p.grounded ? ' (ground)' : ' (air)'} slope ${p.slope.toFixed(2)}`,
        ...this.play.systems.debugInfo(),
      ].join('\n'),
    );
  }
}
