import { useEffect, useRef } from "react";
import * as THREE from "three";
import gameAudio from "../utils/audio";

export default function ThreeRace({ onUpdate, onFinish, onLapComplete, totalLaps = 3, autoStart = false, paused = false, audioEnabled = true }) {
  const containerRef = useRef(null);
  const rafRef = useRef(null);
  const updateRef = useRef(onUpdate);
  const finishRef = useRef(onFinish);
  const lapCompleteRef = useRef(onLapComplete);
  const lapsRef = useRef(totalLaps);
  const autoStartRef = useRef(autoStart);
  const pausedRef = useRef(paused);
  const triggerStartRef = useRef(null);
  const audioEnabledRef = useRef(audioEnabled);

  const stateRef = useRef({
    speed: 0,
    heading: 0,
    timeStart: 0,
    lapStart: 0,
    lastTime: 0,
    laps: 0,
    hasCheckpoint: false,
    prevPos: new THREE.Vector3(0, 0, 0),
    keys: {
      up: false,
      down: false,
      left: false,
      right: false,
      drift: false
    },
    driftCharge: 0
  });

  useEffect(() => {
    updateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    finishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    lapCompleteRef.current = onLapComplete;
  }, [onLapComplete]);

  useEffect(() => {
    lapsRef.current = totalLaps;
  }, [totalLaps]);

  useEffect(() => {
    autoStartRef.current = autoStart;
    if (autoStart && triggerStartRef.current) {
      triggerStartRef.current();
    }
  }, [autoStart]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    audioEnabledRef.current = audioEnabled;
  }, [audioEnabled]);

  useEffect(() => {
    if (!containerRef.current) {
      return undefined;
    }

    const scene = new THREE.Scene();

    // Sky gradient background
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, '#87CEEB');
    gradient.addColorStop(0.5, '#B0E0E6');
    gradient.addColorStop(1, '#98D8C8');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 2, 256);
    const skyTexture = new THREE.CanvasTexture(canvas);
    scene.background = skyTexture;

    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2000);
    camera.position.set(0, 8, 16);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(800, 600);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    containerRef.current.appendChild(renderer.domElement);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffffff, 1);
    sun.position.set(30, 50, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 200;
    sun.shadow.camera.left = -50;
    sun.shadow.camera.right = 50;
    sun.shadow.camera.top = 50;
    sun.shadow.camera.bottom = -50;
    scene.add(sun);

    // Ground (grass)
    const groundGeom = new THREE.PlaneGeometry(300, 300);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x228b22,
      roughness: 0.9
    });
    const ground = new THREE.Mesh(groundGeom, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Track parameters
    const innerRadius = 20;
    const outerRadius = 32;
    const trackWidth = outerRadius - innerRadius;

    // Track surface (asphalt)
    const trackGeom = new THREE.RingGeometry(innerRadius, outerRadius, 64);
    const trackMat = new THREE.MeshStandardMaterial({
      color: 0x333333,
      roughness: 0.8
    });
    const track = new THREE.Mesh(trackGeom, trackMat);
    track.rotation.x = -Math.PI / 2;
    track.position.y = 0.01;
    track.receiveShadow = true;
    scene.add(track);

    // Track center line (dashed)
    const centerRadius = (innerRadius + outerRadius) / 2;
    const centerLineGeom = new THREE.RingGeometry(centerRadius - 0.15, centerRadius + 0.15, 64);
    const centerLineMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      opacity: 0.4,
      transparent: true
    });
    const centerLine = new THREE.Mesh(centerLineGeom, centerLineMat);
    centerLine.rotation.x = -Math.PI / 2;
    centerLine.position.y = 0.02;
    scene.add(centerLine);

    // Curbs (red and white stripes) - outer
    createCurbs(scene, outerRadius + 0.5, 1.5, 40, true);
    // Curbs - inner
    createCurbs(scene, innerRadius - 0.5, 1.2, 30, false);

    // Sand/run-off area
    const sandGeom = new THREE.RingGeometry(outerRadius + 2, outerRadius + 8, 64);
    const sandMat = new THREE.MeshStandardMaterial({
      color: 0xc2956e,
      roughness: 1
    });
    const sand = new THREE.Mesh(sandGeom, sandMat);
    sand.rotation.x = -Math.PI / 2;
    sand.position.y = 0.005;
    scene.add(sand);

    // Inner grass area
    const innerGrassGeom = new THREE.CircleGeometry(innerRadius - 2, 64);
    const innerGrassMat = new THREE.MeshStandardMaterial({
      color: 0x2d8f2d,
      roughness: 0.9
    });
    const innerGrass = new THREE.Mesh(innerGrassGeom, innerGrassMat);
    innerGrass.rotation.x = -Math.PI / 2;
    innerGrass.position.y = 0.005;
    scene.add(innerGrass);

    // Finish line (checkered)
    const finishGroup = createCheckerboard(3, trackWidth, 0.5);
    finishGroup.position.set(0, 0.03, outerRadius - trackWidth/2);
    scene.add(finishGroup);

    // Checkpoint marker
    const checkpointGeom = new THREE.PlaneGeometry(3, trackWidth);
    const checkpointMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      opacity: 0.6,
      transparent: true,
      side: THREE.DoubleSide
    });
    const checkpoint = new THREE.Mesh(checkpointGeom, checkpointMat);
    checkpoint.rotation.x = -Math.PI / 2;
    checkpoint.position.set(0, 0.03, -(outerRadius - trackWidth/2));
    scene.add(checkpoint);

    // Boost pads
    const boostPositions = [
      { x: outerRadius - trackWidth/2, z: 0, rot: Math.PI/2 },
      { x: -(outerRadius - trackWidth/2), z: 0, rot: -Math.PI/2 }
    ];
    const boostPads = [];
    boostPositions.forEach(pos => {
      const boost = createBoostPad();
      boost.position.set(pos.x, 0.02, pos.z);
      boost.rotation.y = pos.rot;
      scene.add(boost);
      boostPads.push({ x: pos.x, z: pos.z, radius: 3 });
    });

    // Create kart - position on the track facing counter-clockwise
    const kart = createKart();
    const startAngle = Math.PI / 2; // Start at the +z side of track
    const startRadius = (innerRadius + outerRadius) / 2;
    kart.position.set(
      Math.cos(startAngle) * startRadius,
      0,
      Math.sin(startAngle) * startRadius
    );
    kart.castShadow = true;
    scene.add(kart);

    // Decorative elements
    addTrackDecorations(scene, outerRadius);

    // Resize handler
    const resize = () => {
      if (!containerRef.current) return;
      const { clientWidth, clientHeight } = containerRef.current;
      const width = Math.max(clientWidth, 320);
      const height = Math.max(clientHeight || 450, 240);
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    resize();
    window.addEventListener("resize", resize);

    // Key handlers
    const keyHandler = (event, isDown) => {
      switch (event.code) {
        case "ArrowUp":
        case "KeyW":
          stateRef.current.keys.up = isDown;
          break;
        case "ArrowDown":
        case "KeyS":
          stateRef.current.keys.down = isDown;
          break;
        case "ArrowLeft":
        case "KeyA":
          stateRef.current.keys.left = isDown;
          break;
        case "ArrowRight":
        case "KeyD":
          stateRef.current.keys.right = isDown;
          break;
        case "Space":
          stateRef.current.keys.drift = isDown;
          break;
        default:
          break;
      }
    };

    const handleKeyDown = (e) => keyHandler(e, true);
    const handleKeyUp = (e) => keyHandler(e, false);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    // Game state
    const state = stateRef.current;
    state.timeStart = 0;
    state.lapStart = 0;
    state.lastTime = performance.now();
    state.laps = 0;
    state.hasCheckpoint = false;
    state.prevPos.copy(kart.position);
    state.heading = -Math.PI / 2; // Facing -X to go counter-clockwise around track
    state.speed = 0;
    state.driftCharge = 0;

    // Set initial kart rotation
    kart.rotation.y = state.heading;

    let started = false;
    let countdownStarted = autoStartRef.current;
    let countdownStart = performance.now();
    let totalPausedTime = 0;
    let pauseStartTime = 0;
    let wasPaused = false;

    // Expose trigger function for external start
    triggerStartRef.current = () => {
      if (!countdownStarted) {
        countdownStarted = true;
        countdownStart = performance.now();
      }
    };

    // Countdown display
    let countdownMesh = null;
    let lastCountdownNumber = 4;
    const createCountdownText = (text, color) => {
      if (countdownMesh) scene.remove(countdownMesh);

      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = color;
      ctx.font = 'bold 80px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 64);

      const texture = new THREE.CanvasTexture(canvas);
      const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
      countdownMesh = new THREE.Sprite(material);
      countdownMesh.scale.set(8, 4, 1);
      countdownMesh.position.set(0, 6, 0);
      scene.add(countdownMesh);
    };

    // Animation loop
    const animate = () => {
      const now = performance.now();

      // Handle pause state changes
      const isPaused = pausedRef.current;
      if (isPaused && !wasPaused) {
        // Just started pausing
        pauseStartTime = now;
        wasPaused = true;
      } else if (!isPaused && wasPaused) {
        // Just resumed
        totalPausedTime += now - pauseStartTime;
        wasPaused = false;
      }

      // If paused, just render and continue
      if (isPaused) {
        renderer.render(scene, camera);
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      const delta = Math.min(0.05, (now - state.lastTime) / 1000);
      state.lastTime = now;

      // Waiting for start
      if (!countdownStarted) {
        state.speed = 0;
        updateRef.current?.({
          speed: 0,
          lap: 1,
          totalLaps: lapsRef.current,
          elapsedMs: 0,
          lapElapsedMs: 0,
          active: false,
          finished: false
        });
        renderer.render(scene, camera);
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      // Countdown phase
      if (!started) {
        const elapsed = now - countdownStart;
        const count = Math.ceil((3000 - elapsed) / 1000);

        if (elapsed < 3000) {
          if (count > 0) {
            createCountdownText(String(count), '#ffffff');
            // Play countdown beep when number changes
            if (count < lastCountdownNumber && audioEnabledRef.current) {
              gameAudio.playCountdown(count);
              lastCountdownNumber = count;
            }
          }
          state.speed = 0;
          updateRef.current?.({
            speed: 0,
            lap: 1,
            totalLaps: lapsRef.current,
            elapsedMs: 0,
            lapElapsedMs: 0,
            active: false,
            finished: false
          });
          renderer.render(scene, camera);
          rafRef.current = requestAnimationFrame(animate);
          return;
        }

        createCountdownText('GO!', '#00ff00');
        setTimeout(() => {
          if (countdownMesh) scene.remove(countdownMesh);
        }, 500);

        // Play GO sound and start engine
        if (audioEnabledRef.current) {
          gameAudio.playCountdown(0);
          gameAudio.startMusic();
        }

        started = true;
        state.timeStart = now;
        state.lapStart = now;
      }

      // Physics
      const accel = 22;
      const brake = 28;
      const maxSpeed = 35;
      const drag = state.keys.drift ? 8 : 12;
      const turnRate = state.keys.drift ? 3.2 : 2.4;

      if (state.keys.up) {
        state.speed = Math.min(state.speed + accel * delta, maxSpeed);
      } else if (state.keys.down) {
        state.speed = Math.max(state.speed - brake * delta, -maxSpeed * 0.4);
      } else {
        const drop = drag * delta;
        if (Math.abs(state.speed) <= drop) {
          state.speed = 0;
        } else {
          state.speed -= Math.sign(state.speed) * drop;
        }
      }

      // Steering (left increases heading = turns left, right decreases = turns right)
      const steer = (state.keys.left ? 1 : 0) - (state.keys.right ? 1 : 0);
      if (steer !== 0 && Math.abs(state.speed) > 0.5) {
        const speedFactor = Math.min(Math.abs(state.speed) / maxSpeed, 1);
        state.heading += steer * turnRate * speedFactor * delta;
      }

      // Drift boost
      if (state.keys.drift && steer !== 0 && Math.abs(state.speed) > maxSpeed * 0.4) {
        state.driftCharge = Math.min(state.driftCharge + delta, 1.5);
      } else if (!state.keys.drift && state.driftCharge > 0.8) {
        state.speed = Math.min(state.speed + 12, maxSpeed + 12);
        state.driftCharge = 0;
      } else if (!state.keys.drift) {
        state.driftCharge = Math.max(state.driftCharge - delta * 2, 0);
      }

      // Movement - kart faces and moves in heading direction
      kart.rotation.y = state.heading + Math.PI;
      kart.position.x += Math.sin(state.heading) * state.speed * delta;
      kart.position.z += Math.cos(state.heading) * state.speed * delta;

      // Track boundaries
      const radius = Math.hypot(kart.position.x, kart.position.z);
      const onTrack = radius >= innerRadius && radius <= outerRadius;

      const kartBody = kart.children[0];
      if (!onTrack) {
        state.speed *= 0.92;
        kartBody.material.color.setHex(0xfacc15);

        // Push back onto track
        const targetRadius = Math.min(Math.max(radius, innerRadius + 2), outerRadius - 2);
        const pull = (radius - targetRadius) * 0.1;
        if (radius > 0.001) {
          kart.position.x -= (kart.position.x / radius) * pull;
          kart.position.z -= (kart.position.z / radius) * pull;
        }
      } else {
        kartBody.material.color.setHex(0xe63946);
      }

      // Boost pads
      boostPads.forEach(pad => {
        const dist = Math.hypot(kart.position.x - pad.x, kart.position.z - pad.z);
        if (dist < pad.radius && !pad.active) {
          state.speed = Math.min(state.speed + 20 * delta, maxSpeed + 15);
          // Play boost sound once when entering pad
          if (audioEnabledRef.current && !pad.soundPlayed) {
            gameAudio.playObstacleDodge(); // Reuse the positive blip sound
            pad.soundPlayed = true;
          }
        } else if (dist >= pad.radius) {
          pad.soundPlayed = false;
        }
      });

      // Checkpoint detection (at bottom of track, kart crosses from left to right in counter-clockwise)
      const crossedCheckpoint =
        state.prevPos.x < 0 &&
        kart.position.x >= 0 &&
        kart.position.z < -(outerRadius - trackWidth - 5);
      if (crossedCheckpoint && onTrack) {
        state.hasCheckpoint = true;
      }

      // Finish line detection (at top of track, kart crosses from right to left in counter-clockwise)
      const crossedFinish =
        state.prevPos.x > 0 &&
        kart.position.x <= 0 &&
        kart.position.z > outerRadius - trackWidth - 5;
      if (crossedFinish && onTrack && state.hasCheckpoint) {
        state.laps += 1;
        state.hasCheckpoint = false;
        const lapTimeMs = now - state.lapStart - totalPausedTime;
        state.lapStart = now;
        // Reset paused time for next lap calculation
        totalPausedTime = 0;

        // Play lap complete sound
        if (audioEnabledRef.current) {
          gameAudio.playLapComplete();
        }

        // Notify lap completion
        lapCompleteRef.current?.({
          lap: state.laps,
          lapTimeMs
        });

        if (state.laps >= lapsRef.current) {
          // Play finish sound
          if (audioEnabledRef.current) {
            gameAudio.stopMusic();
            gameAudio.playFinish();
          }
          finishRef.current?.({
            lapTimeMs,
            totalTimeMs: now - state.timeStart,
            laps: state.laps
          });
        }
      }

      state.prevPos.copy(kart.position);

      // Camera follow - behind the kart
      const behindDir = new THREE.Vector3(
        -Math.sin(state.heading),
        0,
        -Math.cos(state.heading)
      );
      const cameraOffset = behindDir.multiplyScalar(12).add(new THREE.Vector3(0, 6, 0));
      camera.position.lerp(kart.position.clone().add(cameraOffset), 0.08);
      camera.lookAt(kart.position.clone().add(new THREE.Vector3(0, 1.5, 0)));

      // HUD update (accounting for paused time)
      const adjustedElapsed = now - state.timeStart - totalPausedTime;
      const adjustedLapElapsed = now - state.lapStart - totalPausedTime;
      updateRef.current?.({
        speed: Math.round(Math.abs(state.speed * 10)),
        lap: Math.min(state.laps + 1, lapsRef.current),
        totalLaps: lapsRef.current,
        elapsedMs: adjustedElapsed,
        lapElapsedMs: adjustedLapElapsed,
        active: true,
        finished: state.laps >= lapsRef.current
      });

      renderer.render(scene, camera);
      rafRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      renderer.dispose();
      if (containerRef.current?.contains(renderer.domElement)) {
        containerRef.current.removeChild(renderer.domElement);
      }
      // Stop audio on unmount
      gameAudio.stopMusic();
    };
  }, []);

  return <div className="three-shell" ref={containerRef} />;
}

// Helper functions

function createCurbs(scene, radius, height, segments, outer) {
  const colors = [0xff0000, 0xffffff];
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    const geom = new THREE.BoxGeometry(1.5, 0.15, 1.5);
    const mat = new THREE.MeshStandardMaterial({ color: colors[i % 2] });
    const curb = new THREE.Mesh(geom, mat);
    curb.position.set(x, 0.075, z);
    curb.rotation.y = -angle;
    scene.add(curb);
  }
}

function createCheckerboard(width, length, size) {
  const group = new THREE.Group();
  const cols = Math.ceil(width / size);
  const rows = Math.ceil(length / size);

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const color = (row + col) % 2 === 0 ? 0xffffff : 0x000000;
      const geom = new THREE.PlaneGeometry(size, size);
      const mat = new THREE.MeshBasicMaterial({ color });
      const tile = new THREE.Mesh(geom, mat);
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(
        (col - cols/2 + 0.5) * size,
        0,
        (row - rows/2 + 0.5) * size
      );
      group.add(tile);
    }
  }
  return group;
}

function createBoostPad() {
  const group = new THREE.Group();

  const baseGeom = new THREE.PlaneGeometry(4, 2);
  const baseMat = new THREE.MeshBasicMaterial({
    color: 0x00d4ff,
    opacity: 0.8,
    transparent: true
  });
  const base = new THREE.Mesh(baseGeom, baseMat);
  base.rotation.x = -Math.PI / 2;
  group.add(base);

  // Arrow indicators
  for (let i = 0; i < 3; i++) {
    const arrowGeom = new THREE.ConeGeometry(0.3, 0.6, 4);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const arrow = new THREE.Mesh(arrowGeom, arrowMat);
    arrow.rotation.x = -Math.PI / 2;
    arrow.position.set((i - 1) * 1.2, 0.1, 0);
    group.add(arrow);
  }

  return group;
}

function createKart() {
  const kart = new THREE.Group();

  // Body
  const bodyGeom = new THREE.BoxGeometry(1.8, 0.5, 3);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe63946 });
  const body = new THREE.Mesh(bodyGeom, bodyMat);
  body.position.y = 0.5;
  body.castShadow = true;
  kart.add(body);

  // Cockpit
  const cockpitGeom = new THREE.BoxGeometry(1.2, 0.4, 1.2);
  const cockpitMat = new THREE.MeshStandardMaterial({ color: 0x1d3557 });
  const cockpit = new THREE.Mesh(cockpitGeom, cockpitMat);
  cockpit.position.set(0, 0.9, -0.3);
  cockpit.castShadow = true;
  kart.add(cockpit);

  // Driver helmet
  const helmetGeom = new THREE.SphereGeometry(0.25, 16, 16);
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0xf1faee });
  const helmet = new THREE.Mesh(helmetGeom, helmetMat);
  helmet.position.set(0, 1.2, -0.3);
  kart.add(helmet);

  // Wheels
  const wheelGeom = new THREE.CylinderGeometry(0.3, 0.3, 0.25, 16);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1d1d1d });
  const wheelPositions = [
    [-0.9, 0.3, 1],
    [0.9, 0.3, 1],
    [-0.9, 0.3, -1],
    [0.9, 0.3, -1]
  ];
  wheelPositions.forEach(([x, y, z]) => {
    const wheel = new THREE.Mesh(wheelGeom, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, y, z);
    wheel.castShadow = true;
    kart.add(wheel);
  });

  // Spoiler
  const spoilerGeom = new THREE.BoxGeometry(1.6, 0.1, 0.3);
  const spoilerMat = new THREE.MeshStandardMaterial({ color: 0xe63946 });
  const spoiler = new THREE.Mesh(spoilerGeom, spoilerMat);
  spoiler.position.set(0, 0.9, 1.3);
  kart.add(spoiler);

  // Spoiler supports
  const supportGeom = new THREE.BoxGeometry(0.1, 0.3, 0.1);
  [-0.6, 0.6].forEach(x => {
    const support = new THREE.Mesh(supportGeom, spoilerMat);
    support.position.set(x, 0.75, 1.3);
    kart.add(support);
  });

  return kart;
}

function addTrackDecorations(scene, outerRadius) {
  // Trees around the track
  const treePositions = [];
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const radius = outerRadius + 15 + Math.random() * 10;
    treePositions.push({
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius
    });
  }

  treePositions.forEach(pos => {
    const tree = createTree();
    tree.position.set(pos.x, 0, pos.z);
    tree.rotation.y = Math.random() * Math.PI * 2;
    scene.add(tree);
  });

  // Position markers
  const markerAngles = [0, Math.PI/2, Math.PI, -Math.PI/2];
  markerAngles.forEach((angle, index) => {
    const marker = createMarker(String(index + 1));
    const radius = outerRadius + 6;
    marker.position.set(
      Math.cos(angle) * radius,
      0,
      Math.sin(angle) * radius
    );
    scene.add(marker);
  });
}

function createTree() {
  const tree = new THREE.Group();

  // Trunk
  const trunkGeom = new THREE.CylinderGeometry(0.3, 0.4, 2, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
  const trunk = new THREE.Mesh(trunkGeom, trunkMat);
  trunk.position.y = 1;
  trunk.castShadow = true;
  tree.add(trunk);

  // Foliage
  const foliageGeom = new THREE.ConeGeometry(1.5, 3, 8);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x228b22 });
  const foliage = new THREE.Mesh(foliageGeom, foliageMat);
  foliage.position.y = 3.5;
  foliage.castShadow = true;
  tree.add(foliage);

  return tree;
}

function createMarker(number) {
  const group = new THREE.Group();

  // Pole
  const poleGeom = new THREE.CylinderGeometry(0.1, 0.1, 3, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1d3557 });
  const pole = new THREE.Mesh(poleGeom, poleMat);
  pole.position.y = 1.5;
  group.add(pole);

  // Sign
  const signGeom = new THREE.CircleGeometry(0.8, 16);
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1d3557';
  ctx.beginPath();
  ctx.arc(32, 32, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(number, 32, 32);

  const texture = new THREE.CanvasTexture(canvas);
  const signMat = new THREE.MeshBasicMaterial({ map: texture });
  const sign = new THREE.Mesh(signGeom, signMat);
  sign.position.y = 3.2;
  group.add(sign);

  return group;
}
