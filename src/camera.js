window.TLJ = window.TLJ || {};

/**
 * Reusable Follow Camera with smooth exponential lerping, world-bounds clamping,
 * camera-relative screenToWorld() aiming, and viewport spatial culling.
 */
TLJ.Camera = (function () {
  class FollowCamera {
    constructor() {
      this.x = 0; // Top-left world coordinate of viewport
      this.y = 0;
      this.viewW = 1280;
      this.viewH = 720;
      this.worldW = 1280;
      this.worldH = 720;
      this.zoom = 1;
      this.lerpRate = 8.5;
      this.active = false;
    }

    configure(viewW, viewH, worldW, worldH, zoom = 1) {
      this.viewW = Math.max(1, viewW);
      this.viewH = Math.max(1, viewH);
      this.worldW = Math.max(1, worldW);
      this.worldH = Math.max(1, worldH);
      this.zoom = zoom;
      this.clamp();
    }

    snapTo(targetX, targetY) {
      const halfW = this.viewW / (2 * this.zoom);
      const halfH = this.viewH / (2 * this.zoom);
      this.x = targetX - halfW;
      this.y = targetY - halfH;
      this.clamp();
    }

    update(dt, targetX, targetY) {
      if (!this.active) return;
      const halfW = this.viewW / (2 * this.zoom);
      const halfH = this.viewH / (2 * this.zoom);
      const goalX = targetX - halfW;
      const goalY = targetY - halfH;
      const t = 1 - Math.exp(-this.lerpRate * Math.min(0.1, Math.max(0, dt)));
      this.x += (goalX - this.x) * t;
      this.y += (goalY - this.y) * t;
      this.clamp();
    }

    clamp() {
      const visW = this.viewW / this.zoom;
      const visH = this.viewH / this.zoom;
      if (this.worldW <= visW) {
        this.x = (this.worldW - visW) / 2;
      } else {
        this.x = Math.max(0, Math.min(this.worldW - visW, this.x));
      }
      if (this.worldH <= visH) {
        this.y = (this.worldH - visH) / 2;
      } else {
        this.y = Math.max(0, Math.min(this.worldH - visH, this.y));
      }
    }

    screenToWorld(sx, sy) {
      return {
        x: this.x + sx / this.zoom,
        y: this.y + sy / this.zoom,
      };
    }

    isRectVisible(rx, ry, rw, rh, pad = 64) {
      const visW = this.viewW / this.zoom;
      const visH = this.viewH / this.zoom;
      return (
        rx + rw + pad >= this.x &&
        rx - pad <= this.x + visW &&
        ry + rh + pad >= this.y &&
        ry - pad <= this.y + visH
      );
    }

    isCircleVisible(cx, cy, r, pad = 64) {
      return this.isRectVisible(cx - r, cy - r, r * 2, r * 2, pad);
    }
  }

  return FollowCamera;
})();
