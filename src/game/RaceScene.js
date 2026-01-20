import Phaser from "phaser";

export default class RaceScene extends Phaser.Scene {
  constructor() {
    super("RaceScene");
    this.player = null;
    this.cursors = null;
    this.wasd = null;
    this.driftKey = null;
    this.startTime = 0;
    this.lapStartTime = 0;
    this.laps = 0;
    this.totalLaps = 3;
    this.hasPassedCheckpoint = false;
    this.finished = false;
    this.onFinish = null;
    this.onUpdate = null;
    this.onLapComplete = null;
    this.autoStart = false;
    this.waitingForStart = false;
    this.paused = false;
    this.pauseStartTime = 0;
    this.totalPausedTime = 0;
    this.speed = 0;
    this.heading = 0;
    this.raceActive = false;
    this.driftCharge = 0;
    this.trackPath = null;
    this.trackPoints = [];
  }

  init(data) {
    this.onFinish = data?.onFinish || null;
    this.onUpdate = data?.onUpdate || null;
    this.onLapComplete = data?.onLapComplete || null;
    this.totalLaps = data?.totalLaps || 3;
    this.autoStart = data?.autoStart || false;
  }

  create() {
    this.cameras.main.setBackgroundColor(0x228b22);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys("W,A,S,D");
    this.driftKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    // Create the track
    this.createTrack();

    // Create kart
    this.createKart();

    // Create track markers
    this.createTrackMarkers();

    // Start countdown only if autoStart is true
    if (this.autoStart) {
      this.startCountdown();
    } else {
      this.waitingForStart = true;
    }

    // HUD updates
    this.time.addEvent({
      delay: 100,
      loop: true,
      callback: this.emitHudUpdate,
      callbackScope: this
    });
  }

  createTrack() {
    const graphics = this.add.graphics();
    const cx = 400;
    const cy = 300;

    // Track dimensions
    const trackWidth = 90;
    const outerWidth = 320;
    const outerHeight = 220;

    // Draw grass pattern (subtle)
    graphics.fillStyle(0x2d8f2d, 1);
    for (let i = 0; i < 50; i++) {
      const x = Phaser.Math.Between(0, 800);
      const y = Phaser.Math.Between(0, 600);
      graphics.fillCircle(x, y, Phaser.Math.Between(2, 6));
    }

    // Outer grass/sand border (run-off area)
    graphics.fillStyle(0xc2956e, 1);
    graphics.fillRoundedRect(cx - outerWidth - 30, cy - outerHeight - 30,
                              (outerWidth + 30) * 2, (outerHeight + 30) * 2, 60);

    // Red and white curbs (outer)
    this.drawCurbs(graphics, cx, cy, outerWidth + 8, outerHeight + 8, 12, true);

    // Main track (dark asphalt)
    graphics.fillStyle(0x363636, 1);
    graphics.fillRoundedRect(cx - outerWidth, cy - outerHeight,
                              outerWidth * 2, outerHeight * 2, 50);

    // Inner grass
    graphics.fillStyle(0x228b22, 1);
    graphics.fillRoundedRect(cx - outerWidth + trackWidth, cy - outerHeight + trackWidth,
                              (outerWidth - trackWidth) * 2, (outerHeight - trackWidth) * 2, 30);

    // Red and white curbs (inner)
    this.drawCurbs(graphics, cx, cy, outerWidth - trackWidth - 4, outerHeight - trackWidth - 4, 10, false);

    // Track center line (dashed)
    this.drawCenterLine(graphics, cx, cy, outerWidth - trackWidth/2, outerHeight - trackWidth/2);

    // Starting grid
    this.drawStartingGrid(graphics, cx + outerWidth - trackWidth/2, cy);

    // Store track boundaries for collision
    this.trackOuter = { x: cx, y: cy, w: outerWidth, h: outerHeight };
    this.trackInner = {
      x: cx,
      y: cy,
      w: outerWidth - trackWidth,
      h: outerHeight - trackWidth
    };
    this.trackWidth = trackWidth;

    // Finish line (checkered)
    this.drawCheckerboard(graphics, cx + outerWidth - trackWidth/2 - 10, cy - trackWidth/2, 20, trackWidth);

    // Checkpoint (subtle marker on opposite side)
    graphics.fillStyle(0xf59e0b, 0.6);
    graphics.fillRect(cx - outerWidth + trackWidth/2 - 5, cy - trackWidth/2, 10, trackWidth);

    // Checkpoint zone
    this.checkpointZone = new Phaser.Geom.Rectangle(
      cx - outerWidth + trackWidth/2 - 15,
      cy - trackWidth/2,
      30,
      trackWidth
    );

    // Finish zone
    this.finishZone = new Phaser.Geom.Rectangle(
      cx + outerWidth - trackWidth/2 - 15,
      cy - trackWidth/2,
      30,
      trackWidth
    );

    // Boost pads
    this.createBoostPads(graphics, cx, cy, outerWidth, outerHeight, trackWidth);
  }

  drawCurbs(graphics, cx, cy, w, h, size, outer) {
    const segments = 40;
    const colors = [0xff0000, 0xffffff];

    for (let i = 0; i < segments; i++) {
      const t = i / segments;
      const angle = t * Math.PI * 2;

      // Calculate position on rounded rectangle path
      let x, y;
      const cornerRadius = outer ? 58 : 38;

      // Simplified: use ellipse approximation
      x = cx + Math.cos(angle) * w;
      y = cy + Math.sin(angle) * h;

      graphics.fillStyle(colors[i % 2], 1);
      graphics.fillCircle(x, y, size);
    }
  }

  drawCenterLine(graphics, cx, cy, w, h) {
    graphics.lineStyle(3, 0xffffff, 0.4);
    const segments = 60;
    let drawing = true;

    graphics.beginPath();
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const angle = t * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(angle) * w;
      const y = cy + Math.sin(angle) * h;

      if (i % 6 < 3) {
        if (!drawing) {
          graphics.moveTo(x, y);
          drawing = true;
        } else {
          graphics.lineTo(x, y);
        }
      } else {
        drawing = false;
      }
    }
    graphics.strokePath();
  }

  drawStartingGrid(graphics, x, y) {
    // Grid boxes
    graphics.fillStyle(0xffffff, 0.3);
    for (let i = 0; i < 3; i++) {
      graphics.fillRect(x - 15, y - 30 + i * 25, 30, 20);
    }
  }

  drawCheckerboard(graphics, x, y, w, h) {
    const size = 10;
    const cols = Math.ceil(w / size);
    const rows = Math.ceil(h / size);

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const color = (row + col) % 2 === 0 ? 0xffffff : 0x000000;
        graphics.fillStyle(color, 1);
        graphics.fillRect(x + col * size, y + row * size, size, size);
      }
    }
  }

  createBoostPads(graphics, cx, cy, outerW, outerH, trackWidth) {
    this.boostPads = [];

    // Top boost pad
    const boost1 = { x: cx, y: cy - outerH + trackWidth/2, w: 50, h: 20 };
    this.drawBoostPad(graphics, boost1.x, boost1.y, boost1.w, boost1.h, -Math.PI/2);
    this.boostPads.push(new Phaser.Geom.Rectangle(boost1.x - boost1.w/2, boost1.y - boost1.h/2, boost1.w, boost1.h));

    // Bottom boost pad
    const boost2 = { x: cx, y: cy + outerH - trackWidth/2, w: 50, h: 20 };
    this.drawBoostPad(graphics, boost2.x, boost2.y, boost2.w, boost2.h, Math.PI/2);
    this.boostPads.push(new Phaser.Geom.Rectangle(boost2.x - boost2.w/2, boost2.y - boost2.h/2, boost2.w, boost2.h));
  }

  drawBoostPad(graphics, x, y, w, h, rotation) {
    // Boost pad base
    graphics.fillStyle(0x00d4ff, 0.8);
    graphics.fillRect(x - w/2, y - h/2, w, h);

    // Chevron arrows
    graphics.fillStyle(0xffffff, 0.9);
    const arrowSize = 8;
    for (let i = 0; i < 3; i++) {
      const ax = x - w/3 + i * (w/3);
      graphics.beginPath();
      graphics.moveTo(ax, y - arrowSize);
      graphics.lineTo(ax + arrowSize, y);
      graphics.lineTo(ax, y + arrowSize);
      graphics.lineTo(ax - arrowSize, y);
      graphics.closePath();
      graphics.fillPath();
    }
  }

  createKart() {
    // Create kart texture
    const graphics = this.add.graphics();

    // Kart body
    graphics.fillStyle(0xe63946, 1); // Red kart
    graphics.fillRoundedRect(0, 4, 28, 40, 6);

    // Cockpit
    graphics.fillStyle(0x1d3557, 1);
    graphics.fillRoundedRect(4, 12, 20, 16, 4);

    // Driver helmet
    graphics.fillStyle(0xf1faee, 1);
    graphics.fillCircle(14, 18, 6);

    // Wheels
    graphics.fillStyle(0x1d1d1d, 1);
    graphics.fillRoundedRect(-4, 6, 8, 14, 2);  // Left front
    graphics.fillRoundedRect(24, 6, 8, 14, 2);  // Right front
    graphics.fillRoundedRect(-4, 28, 8, 14, 2); // Left rear
    graphics.fillRoundedRect(24, 28, 8, 14, 2); // Right rear

    // Wheel details
    graphics.fillStyle(0x4a4a4a, 1);
    graphics.fillRect(-2, 10, 4, 6);
    graphics.fillRect(26, 10, 4, 6);
    graphics.fillRect(-2, 32, 4, 6);
    graphics.fillRect(26, 32, 4, 6);

    // Spoiler
    graphics.fillStyle(0xe63946, 1);
    graphics.fillRect(2, 38, 24, 4);

    // Number plate
    graphics.fillStyle(0xffffff, 1);
    graphics.fillCircle(14, 30, 5);

    graphics.generateTexture("kart", 32, 48);
    graphics.destroy();

    // Create player sprite
    const startX = this.trackOuter.x + this.trackOuter.w - this.trackWidth/2;
    const startY = this.trackOuter.y;

    this.player = this.add.sprite(startX, startY, "kart");
    this.player.setOrigin(0.5, 0.5);
    this.heading = Math.PI; // Facing left (counter-clockwise)
    this.player.setRotation(this.heading + Math.PI/2);

    // Shadow
    this.shadow = this.add.ellipse(startX + 3, startY + 3, 24, 12, 0x000000, 0.3);
  }

  createTrackMarkers() {
    // Position markers around track
    const positions = ["1", "2", "3", "4"];
    const cx = this.trackOuter.x;
    const cy = this.trackOuter.y;
    const w = this.trackOuter.w + 50;
    const h = this.trackOuter.h + 50;

    const markerPositions = [
      { x: cx + w, y: cy, label: "1" },
      { x: cx, y: cy - h, label: "2" },
      { x: cx - w, y: cy, label: "3" },
      { x: cx, y: cy + h, label: "4" },
    ];

    markerPositions.forEach(pos => {
      const bg = this.add.circle(pos.x, pos.y, 16, 0x1d3557);
      const text = this.add.text(pos.x, pos.y, pos.label, {
        fontFamily: "Arial Black, Arial",
        fontSize: "14px",
        color: "#ffffff"
      }).setOrigin(0.5);
    });
  }

  triggerStart() {
    if (this.waitingForStart) {
      this.waitingForStart = false;
      this.startCountdown();
    }
  }

  setPaused(isPaused) {
    if (isPaused && !this.paused) {
      // Starting pause
      this.paused = true;
      this.pauseStartTime = this.time.now;
    } else if (!isPaused && this.paused) {
      // Ending pause - add paused duration to total
      this.paused = false;
      this.totalPausedTime += this.time.now - this.pauseStartTime;
    }
  }

  startCountdown() {
    this.raceActive = false;
    this.startTime = this.time.now;
    this.lapStartTime = this.time.now;
    this.laps = 0;
    this.hasPassedCheckpoint = false;
    this.speed = 0;
    this.heading = Math.PI;
    this.driftCharge = 0;
    this.totalPausedTime = 0;
    this.paused = false;

    // Countdown overlay
    const overlay = this.add.rectangle(400, 300, 800, 600, 0x000000, 0.5);

    const countdownText = this.add.text(400, 280, "3", {
      fontFamily: "Arial Black, Arial",
      fontSize: "120px",
      color: "#ffffff",
      stroke: "#000000",
      strokeThickness: 8
    }).setOrigin(0.5);

    const readyText = this.add.text(400, 380, "GET READY!", {
      fontFamily: "Arial, sans-serif",
      fontSize: "28px",
      color: "#ffcc00"
    }).setOrigin(0.5);

    let count = 3;
    this.time.addEvent({
      delay: 1000,
      repeat: 3,
      callback: () => {
        count -= 1;
        if (count > 0) {
          countdownText.setText(String(count));
          // Flash effect
          this.tweens.add({
            targets: countdownText,
            scale: { from: 1.3, to: 1 },
            duration: 200
          });
        } else if (count === 0) {
          countdownText.setText("GO!");
          countdownText.setColor("#00ff00");
          readyText.setVisible(false);
          this.tweens.add({
            targets: countdownText,
            scale: { from: 1.5, to: 1 },
            duration: 200
          });
        } else {
          overlay.destroy();
          countdownText.destroy();
          readyText.destroy();
          this.raceActive = true;
          this.startTime = this.time.now;
          this.lapStartTime = this.time.now;
        }
      }
    });
  }

  emitHudUpdate() {
    if (!this.onUpdate || !this.player) return;

    const now = this.time.now;
    const currentPauseDuration = this.paused ? (now - this.pauseStartTime) : 0;
    const totalPaused = this.totalPausedTime + currentPauseDuration;
    const elapsedMs = Math.max(0, now - this.startTime - totalPaused);
    const lapElapsedMs = Math.max(0, now - this.lapStartTime - totalPaused);

    this.onUpdate({
      speed: Math.round(Math.abs(this.speed)),
      lap: Math.min(this.laps + 1, this.totalLaps),
      totalLaps: this.totalLaps,
      elapsedMs: this.raceActive ? elapsedMs : 0,
      lapElapsedMs: this.raceActive ? lapElapsedMs : 0,
      active: this.raceActive && !this.paused,
      finished: this.finished
    });
  }

  isOnTrack(x, y) {
    const outer = this.trackOuter;
    const inner = this.trackInner;

    // Check if inside outer bounds (with rounded corners approximation)
    const outerDx = Math.abs(x - outer.x);
    const outerDy = Math.abs(y - outer.y);
    const inOuter = outerDx <= outer.w && outerDy <= outer.h;

    // Check if outside inner bounds
    const innerDx = Math.abs(x - inner.x);
    const innerDy = Math.abs(y - inner.y);
    const outOfInner = innerDx >= inner.w || innerDy >= inner.h;

    return inOuter && outOfInner;
  }

  update(_, delta) {
    if (!this.player || this.finished) return;

    // Skip physics when paused
    if (this.paused) return;

    const dt = delta / 1000;
    const up = this.cursors.up.isDown || this.wasd.W.isDown;
    const down = this.cursors.down.isDown || this.wasd.S.isDown;
    const left = this.cursors.left.isDown || this.wasd.A.isDown;
    const right = this.cursors.right.isDown || this.wasd.D.isDown;
    const drifting = this.driftKey.isDown;

    const accel = 280;
    const brake = 350;
    const maxSpeed = 380;
    const drag = drifting ? 80 : 150;

    if (!this.raceActive) return;

    // Acceleration
    if (up) {
      this.speed = Math.min(this.speed + accel * dt, maxSpeed);
    } else if (down) {
      this.speed = Math.max(this.speed - brake * dt, -maxSpeed * 0.35);
    } else {
      const slow = drag * dt;
      if (Math.abs(this.speed) <= slow) {
        this.speed = 0;
      } else {
        this.speed -= Math.sign(this.speed) * slow;
      }
    }

    // Steering
    const speedFactor = Phaser.Math.Clamp(Math.abs(this.speed) / maxSpeed, 0.2, 1);
    const turnSpeed = (drifting ? 3.2 : 2.2) * speedFactor;

    if (left) this.heading -= turnSpeed * dt;
    if (right) this.heading += turnSpeed * dt;

    // Drift boost
    if (drifting && (left || right) && Math.abs(this.speed) > 150) {
      this.driftCharge = Math.min(this.driftCharge + dt, 1.5);
      // Visual feedback - could add particles here
    } else if (!drifting && this.driftCharge > 0.8) {
      this.speed = Math.min(this.speed + 100, maxSpeed + 100);
      this.driftCharge = 0;
    } else if (!drifting) {
      this.driftCharge = Math.max(this.driftCharge - dt * 2, 0);
    }

    // Movement
    const vx = Math.cos(this.heading) * this.speed * dt;
    const vy = Math.sin(this.heading) * this.speed * dt;

    const newX = this.player.x + vx;
    const newY = this.player.y + vy;

    // Track boundaries
    const onTrack = this.isOnTrack(newX, newY);

    if (onTrack) {
      this.player.x = newX;
      this.player.y = newY;
      this.player.setTint(0xffffff);
    } else {
      // Slow down off track
      this.speed *= 0.95;
      this.player.x = newX;
      this.player.y = newY;
      this.player.setTint(0xffaa00);

      // Soft push back onto track
      const cx = this.trackOuter.x;
      const cy = this.trackOuter.y;
      const dx = this.player.x - cx;
      const dy = this.player.y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > 0) {
        // Gradually push toward track center line
        const targetDist = (this.trackOuter.w + this.trackInner.w) / 2;
        const push = (dist - targetDist) * 0.02;
        this.player.x -= (dx / dist) * push;
        this.player.y -= (dy / dist) * push;
      }
    }

    // Update rotation
    this.player.setRotation(this.heading + Math.PI / 2);

    // Update shadow
    this.shadow.x = this.player.x + 3;
    this.shadow.y = this.player.y + 3;

    // Check boost pads
    this.boostPads.forEach(pad => {
      if (Phaser.Geom.Rectangle.Contains(pad, this.player.x, this.player.y)) {
        this.speed = Math.min(this.speed + 150, maxSpeed + 150);
      }
    });

    // Check checkpoint
    if (Phaser.Geom.Rectangle.Contains(this.checkpointZone, this.player.x, this.player.y)) {
      this.hasPassedCheckpoint = true;
    }

    // Check finish line
    if (Phaser.Geom.Rectangle.Contains(this.finishZone, this.player.x, this.player.y) &&
        this.hasPassedCheckpoint) {
      const now = this.time.now;
      const lapTimeMs = Math.max(1, now - this.lapStartTime);

      this.laps += 1;
      this.hasPassedCheckpoint = false;
      this.lapStartTime = now;

      // Lap complete feedback
      this.showLapComplete(this.laps);

      // Call onLapComplete callback
      if (this.onLapComplete) {
        this.onLapComplete({ lap: this.laps, lapTimeMs });
      }

      if (this.laps >= this.totalLaps) {
        this.finished = true;
        const totalTimeMs = Math.max(1, now - this.startTime);
        if (this.onFinish) {
          this.onFinish({ lapTimeMs, totalTimeMs, laps: this.laps });
        }
        this.showFinish();
      }
    }
  }

  showLapComplete(lap) {
    if (lap >= this.totalLaps) return;

    const text = this.add.text(400, 200, `LAP ${lap}/${this.totalLaps}`, {
      fontFamily: "Arial Black, Arial",
      fontSize: "48px",
      color: "#00ff00",
      stroke: "#000000",
      strokeThickness: 4
    }).setOrigin(0.5);

    this.tweens.add({
      targets: text,
      y: 150,
      alpha: 0,
      duration: 1500,
      onComplete: () => text.destroy()
    });
  }

  showFinish() {
    const overlay = this.add.rectangle(400, 300, 800, 600, 0x000000, 0.6);

    const text = this.add.text(400, 280, "FINISH!", {
      fontFamily: "Arial Black, Arial",
      fontSize: "80px",
      color: "#ffd700",
      stroke: "#000000",
      strokeThickness: 6
    }).setOrigin(0.5);

    this.tweens.add({
      targets: text,
      scale: { from: 0.5, to: 1.2 },
      duration: 500,
      yoyo: true,
      repeat: 1
    });
  }
}
