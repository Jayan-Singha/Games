// Side-scroller camera: looks ahead in the direction you're running, follows
// smoothly on the ground, and only chases vertically in the air when the cat
// leaves a dead-zone (so jumps don't make the screen bob).
import Phaser from 'phaser';
import { CAMERA, CAT } from '../config';
import type { PlayerCat } from '../entities/PlayerCat';

export class CameraRig {
  private focusX = 0;
  private focusY = 0;
  private look = 0;

  constructor(private cam: Phaser.Cameras.Scene2D.Camera, private worldW: number, private worldH: number) {}

  snapTo(player: PlayerCat) {
    this.look = 0;
    this.focusX = player.x;
    this.focusY = player.y + CAMERA.offsetY;
    this.apply();
  }

  update(dt: number, player: PlayerCat) {
    const lookTarget =
      Math.abs(player.vx) > 10
        ? Phaser.Math.Clamp(player.vx * CAMERA.lookAheadPerSpeed, -CAMERA.lookAheadMax, CAMERA.lookAheadMax)
        : player.facing * 20;
    this.look = damp(this.look, lookTarget, CAMERA.lookAheadRate, dt);

    const wantY = player.y + CAMERA.offsetY;
    let rateY = CAMERA.followRateY;
    let targetY = this.focusY;
    if (player.grounded) {
      targetY = wantY;
    } else if (Math.abs(wantY - this.focusY) > CAMERA.airDeadzoneY) {
      targetY = wantY - Math.sign(wantY - this.focusY) * CAMERA.airDeadzoneY;
      rateY = player.vy > CAT.maxFallSpeed * 0.6 ? 12 : 8;
    }
    this.focusX = damp(this.focusX, player.x + this.look, CAMERA.followRateX, dt);
    this.focusY = damp(this.focusY, targetY, rateY, dt);
    this.apply();
  }

  private apply() {
    const cam = this.cam;
    const sx = Phaser.Math.Clamp(this.focusX - cam.width / 2, 0, Math.max(0, this.worldW - cam.width));
    const sy = Phaser.Math.Clamp(this.focusY - cam.height / 2, 0, Math.max(0, this.worldH - cam.height));
    // Whole pixels only, so pixel art never shimmers while scrolling.
    cam.setScroll(Math.round(sx), Math.round(sy));
  }
}

/** Frame-rate independent exponential smoothing. */
function damp(from: number, to: number, rate: number, dt: number) {
  return to + (from - to) * Math.exp(-rate * dt);
}
