import { useEffect, useRef } from "react";
import * as THREE from "three";
import gameAudio from "../utils/audio";

export default function RallyRace({ onUpdate, onFinish, onCheckpoint, autoStart = false, paused = false, audioEnabled = true }) {
  const containerRef = useRef(null);
  const rafRef = useRef(null);
  const updateRef = useRef(onUpdate);
  const finishRef = useRef(onFinish);
  const checkpointRef = useRef(onCheckpoint);
  const autoStartRef = useRef(autoStart);
  const pausedRef = useRef(paused);
  const audioEnabledRef = useRef(audioEnabled);
  const triggerStartRef = useRef(null);

  useEffect(() => { updateRef.current = onUpdate; }, [onUpdate]);
  useEffect(() => { finishRef.current = onFinish; }, [onFinish]);
  useEffect(() => { checkpointRef.current = onCheckpoint; }, [onCheckpoint]);
  useEffect(() => {
    autoStartRef.current = autoStart;
    if (autoStart && triggerStartRef.current) {
      triggerStartRef.current();
    }
  }, [autoStart]);
  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { audioEnabledRef.current = audioEnabled; }, [audioEnabled]);

  useEffect(() => {
    if (!containerRef.current) return undefined;

    const scene = new THREE.Scene();

    // Sky gradient - countryside blue
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, '#4a90d9');
    gradient.addColorStop(0.4, '#87CEEB');
    gradient.addColorStop(0.7, '#b8d4e8');
    gradient.addColorStop(1, '#7bc043');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 2, 256);
    const skyTexture = new THREE.CanvasTexture(canvas);
    scene.background = skyTexture;

    // Fog for depth
    scene.fog = new THREE.Fog(0x7bc043, 80, 250);

    const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 400);
    camera.position.set(0, 5, 10);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(800, 600);
    renderer.shadowMap.enabled = true;
    containerRef.current.appendChild(renderer.domElement);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xfffacd, 1);
    sun.position.set(50, 100, 50);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 200;
    sun.shadow.camera.left = -60;
    sun.shadow.camera.right = 60;
    sun.shadow.camera.top = 60;
    sun.shadow.camera.bottom = -60;
    scene.add(sun);
    scene.add(sun.target);

    // Road generation settings
    const roadWidth = 12;
    const segmentLength = 8;
    const visibleDistance = 200; // How far ahead to generate
    const cleanupDistance = 50; // How far behind to keep

    // Road state
    const roadSegments = [];
    const trees = [];
    const checkpointBanners = [];
    const powerUps = [];
    const ramps = [];
    const coins = [];
    const obstacles = [];
    const missiles = [];
    const explosions = [];
    let roadAngle = 0;
    let roadX = 0;
    let roadZ = 0;
    let lastSegmentIndex = -1;
    let nextCheckpointDistance = 300; // First checkpoint at 300m
    const checkpointInterval = 300; // Checkpoint every 300m
    let nextPowerUpDistance = 100; // First power-up at 100m
    let nextRampDistance = 150; // First ramp at 150m
    let nextCoinGroup = 30; // First coins at 30m
    let nextObstacleDistance = 80; // First obstacle at 80m

    // Environment themes
    const environments = [
      { name: 'countryside', grassColor: 0x4a8f29, skyColors: ['#4a90d9', '#87CEEB', '#b8d4e8', '#7bc043'], fogColor: 0x7bc043, treeColor: 0x228b22 },
      { name: 'desert', grassColor: 0xc2b280, skyColors: ['#ff7b00', '#ffb347', '#ffe4b5', '#c2b280'], fogColor: 0xc2b280, treeColor: 0x8b4513 },
      { name: 'snow', grassColor: 0xe8e8e8, skyColors: ['#4a6fa5', '#87a9d4', '#d4e5f7', '#e8e8e8'], fogColor: 0xe8e8e8, treeColor: 0x2d5a3d },
      { name: 'night', grassColor: 0x1a2a1a, skyColors: ['#0a0a1a', '#1a1a3a', '#2a2a4a', '#1a2a1a'], fogColor: 0x1a2a1a, treeColor: 0x0a1a0a }
    ];
    let currentEnvIndex = 0;
    let nextEnvChange = 500; // Change environment every 500m

    // Materials (reusable)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.9 });
    const roadLineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x4a8f29, roughness: 1 });
    const curbColors = [
      new THREE.MeshStandardMaterial({ color: 0xcc0000 }),
      new THREE.MeshStandardMaterial({ color: 0xffffff })
    ];
    const powerUpMat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0.8
    });
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xffa500, roughness: 0.5 });
    const coinMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.9, roughness: 0.1 });
    const obstacleMat = new THREE.MeshStandardMaterial({ color: 0xff4444, roughness: 0.6 });
    const missileMat = new THREE.MeshBasicMaterial({ color: 0xff6600 });

    // Ground plane (moves with player)
    const groundGeom = new THREE.PlaneGeometry(600, 600);
    const ground = new THREE.Mesh(groundGeom, grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Generate road segment
    const generateSegment = (index) => {
      // Calculate position based on accumulated angle
      const segmentGroup = new THREE.Group();

      // Add some curves
      const curveAmount = Math.sin(index * 0.08) * 0.04 + Math.sin(index * 0.03) * 0.02;
      roadAngle += curveAmount;

      const startX = roadX;
      const startZ = roadZ;

      roadX += Math.sin(roadAngle) * segmentLength;
      roadZ -= segmentLength; // Always moving forward

      const midX = (startX + roadX) / 2;
      const midZ = (startZ + roadZ) / 2;

      // Road surface
      const roadGeom = new THREE.PlaneGeometry(roadWidth, segmentLength + 0.5);
      const road = new THREE.Mesh(roadGeom, roadMat);
      road.rotation.x = -Math.PI / 2;
      road.rotation.z = roadAngle;
      road.position.set(midX, 0.01, midZ);
      road.receiveShadow = true;
      segmentGroup.add(road);

      // Center dashed line
      if (index % 3 < 2) {
        const lineGeom = new THREE.PlaneGeometry(0.3, segmentLength * 0.6);
        const line = new THREE.Mesh(lineGeom, roadLineMat);
        line.rotation.x = -Math.PI / 2;
        line.rotation.z = roadAngle;
        line.position.set(midX, 0.02, midZ);
        segmentGroup.add(line);
      }

      // Edge curbs
      const curbMat = curbColors[index % 2];
      const perpX = -Math.cos(roadAngle);
      const perpZ = -Math.sin(roadAngle);

      [-1, 1].forEach(side => {
        const curbGeom = new THREE.BoxGeometry(1, 0.12, segmentLength + 0.5);
        const curb = new THREE.Mesh(curbGeom, curbMat);
        curb.position.set(
          midX + perpX * side * (roadWidth / 2 + 0.5),
          0.06,
          midZ + perpZ * side * (roadWidth / 2 + 0.5)
        );
        curb.rotation.y = -roadAngle;
        segmentGroup.add(curb);
      });

      // Trees alongside (occasionally)
      if (index % 4 === 0) {
        [-1, 1].forEach(side => {
          if (Math.random() > 0.3) {
            const tree = createTree();
            const treeOffset = roadWidth / 2 + 8 + Math.random() * 15;
            tree.position.set(
              midX + perpX * side * treeOffset,
              0,
              midZ + perpZ * side * treeOffset
            );
            tree.rotation.y = Math.random() * Math.PI * 2;
            tree.scale.setScalar(0.7 + Math.random() * 0.5);
            scene.add(tree);
            trees.push({ mesh: tree, z: midZ });
          }
        });
      }

      scene.add(segmentGroup);
      roadSegments.push({
        group: segmentGroup,
        index,
        x: midX,
        z: midZ,
        angle: roadAngle
      });

      return { x: midX, z: midZ, angle: roadAngle };
    };

    // Create checkpoint banner
    const createCheckpointBanner = (x, z, angle, checkpointNum) => {
      const bannerGroup = new THREE.Group();

      const bannerMat = new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide
      });

      const bannerGeom = new THREE.PlaneGeometry(roadWidth + 6, 4);
      const banner = new THREE.Mesh(bannerGeom, bannerMat);
      banner.position.set(x, 4, z);
      banner.rotation.y = -angle;
      bannerGroup.add(banner);

      // Poles
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x22c55e });
      const perpX = -Math.cos(angle);
      const perpZ = -Math.sin(angle);

      [-1, 1].forEach(side => {
        const poleGeom = new THREE.CylinderGeometry(0.2, 0.2, 6, 8);
        const pole = new THREE.Mesh(poleGeom, poleMat);
        pole.position.set(
          x + perpX * side * (roadWidth / 2 + 3),
          3,
          z + perpZ * side * (roadWidth / 2 + 3)
        );
        bannerGroup.add(pole);
      });

      scene.add(bannerGroup);
      checkpointBanners.push({ group: bannerGroup, z, num: checkpointNum, passed: false });
    };

    // Create power-up orb (gives flight ability)
    const createPowerUp = (x, z) => {
      const orbGroup = new THREE.Group();

      // Glowing orb
      const orbGeom = new THREE.SphereGeometry(1, 16, 16);
      const orb = new THREE.Mesh(orbGeom, powerUpMat);
      orb.position.y = 2;
      orbGroup.add(orb);

      // Inner core
      const coreGeom = new THREE.SphereGeometry(0.5, 12, 12);
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const core = new THREE.Mesh(coreGeom, coreMat);
      core.position.y = 2;
      orbGroup.add(core);

      // Rotating ring
      const ringGeom = new THREE.TorusGeometry(1.3, 0.1, 8, 24);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
      const ring = new THREE.Mesh(ringGeom, ringMat);
      ring.position.y = 2;
      orbGroup.add(ring);

      orbGroup.position.set(x, 0, z);
      scene.add(orbGroup);
      powerUps.push({ group: orbGroup, z, collected: false, ring, orb });
    };

    // Create ramp (launches car into air)
    const createRamp = (x, z, angle) => {
      const rampGroup = new THREE.Group();

      // Ramp surface
      const rampGeom = new THREE.BoxGeometry(6, 0.3, 8);
      const ramp = new THREE.Mesh(rampGeom, rampMat);
      ramp.rotation.x = -0.3; // Angled up
      ramp.position.set(0, 0.8, 0);
      rampGroup.add(ramp);

      // Side rails
      const railGeom = new THREE.BoxGeometry(0.3, 0.5, 8);
      const railMat = new THREE.MeshStandardMaterial({ color: 0xff6600 });
      [-3, 3].forEach(side => {
        const rail = new THREE.Mesh(railGeom, railMat);
        rail.position.set(side, 1, 0);
        rail.rotation.x = -0.3;
        rampGroup.add(rail);
      });

      // Arrow indicators
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
      for (let i = 0; i < 3; i++) {
        const arrowGeom = new THREE.ConeGeometry(0.4, 0.8, 4);
        const arrow = new THREE.Mesh(arrowGeom, arrowMat);
        arrow.rotation.x = -Math.PI / 2 - 0.3;
        arrow.position.set(0, 0.9 + i * 0.2, -2 + i * 2);
        rampGroup.add(arrow);
      }

      rampGroup.position.set(x, 0, z);
      rampGroup.rotation.y = -angle;
      scene.add(rampGroup);
      ramps.push({ group: rampGroup, x, z, angle, used: false });
    };

    // Create coin
    const createCoin = (x, z, height = 1.5) => {
      const coinGroup = new THREE.Group();
      const coinGeom = new THREE.CylinderGeometry(0.6, 0.6, 0.15, 16);
      const coin = new THREE.Mesh(coinGeom, coinMat);
      coin.rotation.x = Math.PI / 2;
      coinGroup.add(coin);

      // Star on coin
      const starMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
      const starGeom = new THREE.OctahedronGeometry(0.25);
      const star = new THREE.Mesh(starGeom, starMat);
      star.position.z = 0.1;
      coinGroup.add(star);

      coinGroup.position.set(x, height, z);
      scene.add(coinGroup);
      coins.push({ group: coinGroup, z, collected: false, baseY: height });
    };

    // Create coin trail (multiple coins in a row)
    const createCoinTrail = (startX, startZ, angle, count = 5, inAir = false) => {
      const perpX = Math.sin(angle);
      const perpZ = Math.cos(angle);
      for (let i = 0; i < count; i++) {
        const height = inAir ? 6 + Math.sin(i * 0.5) * 2 : 1.5;
        createCoin(
          startX + perpX * i * 4,
          startZ - perpZ * i * 4,
          height
        );
      }
    };

    // Create obstacle (can be destroyed by missiles)
    const createObstacle = (x, z) => {
      const obsGroup = new THREE.Group();

      // Random obstacle type
      const type = Math.floor(Math.random() * 3);
      if (type === 0) {
        // Barrel
        const barrelGeom = new THREE.CylinderGeometry(1, 1, 2, 12);
        const barrel = new THREE.Mesh(barrelGeom, obstacleMat);
        barrel.position.y = 1;
        obsGroup.add(barrel);
      } else if (type === 1) {
        // Crate stack
        const crateGeom = new THREE.BoxGeometry(1.5, 1.5, 1.5);
        const crate1 = new THREE.Mesh(crateGeom, obstacleMat);
        crate1.position.y = 0.75;
        obsGroup.add(crate1);
        const crate2 = new THREE.Mesh(crateGeom, obstacleMat);
        crate2.position.set(0.3, 2.25, 0.3);
        crate2.rotation.y = 0.3;
        obsGroup.add(crate2);
      } else {
        // Barrier
        const barrierGeom = new THREE.BoxGeometry(4, 1.5, 0.5);
        const barrier = new THREE.Mesh(barrierGeom, obstacleMat);
        barrier.position.y = 0.75;
        obsGroup.add(barrier);
      }

      obsGroup.position.set(x, 0, z);
      scene.add(obsGroup);
      obstacles.push({ group: obsGroup, x, z, destroyed: false, health: 1 });
    };

    // Create explosion effect
    const createExplosion = (x, y, z) => {
      const particles = new THREE.Group();
      const particleMat = new THREE.MeshBasicMaterial({ color: 0xff6600 });

      for (let i = 0; i < 12; i++) {
        const size = 0.2 + Math.random() * 0.4;
        const particleGeom = new THREE.SphereGeometry(size, 6, 6);
        const particle = new THREE.Mesh(particleGeom, particleMat);
        particle.userData.velocity = new THREE.Vector3(
          (Math.random() - 0.5) * 20,
          Math.random() * 15,
          (Math.random() - 0.5) * 20
        );
        particles.add(particle);
      }

      particles.position.set(x, y, z);
      scene.add(particles);
      explosions.push({ group: particles, life: 1 });
    };

    // Create missile
    const createMissile = (startPos, direction) => {
      const missileGroup = new THREE.Group();

      // Missile body
      const bodyGeom = new THREE.CylinderGeometry(0.15, 0.15, 1.2, 8);
      const body = new THREE.Mesh(bodyGeom, missileMat);
      body.rotation.x = Math.PI / 2;
      missileGroup.add(body);

      // Nose cone
      const noseGeom = new THREE.ConeGeometry(0.15, 0.4, 8);
      const nose = new THREE.Mesh(noseGeom, missileMat);
      nose.rotation.x = -Math.PI / 2;
      nose.position.z = -0.8;
      missileGroup.add(nose);

      // Flame trail
      const flameMat2 = new THREE.MeshBasicMaterial({ color: 0xffff00, transparent: true, opacity: 0.8 });
      const flameGeom = new THREE.ConeGeometry(0.12, 0.6, 6);
      const flame = new THREE.Mesh(flameGeom, flameMat2);
      flame.rotation.x = Math.PI / 2;
      flame.position.z = 0.9;
      missileGroup.add(flame);

      missileGroup.position.copy(startPos);
      missileGroup.lookAt(startPos.clone().add(direction));
      scene.add(missileGroup);

      missiles.push({
        group: missileGroup,
        velocity: direction.normalize().multiplyScalar(80),
        life: 3
      });
    };

    // Switch environment
    const switchEnvironment = (envIndex) => {
      const env = environments[envIndex];

      // Update ground color
      grassMat.color.setHex(env.grassColor);

      // Update fog
      scene.fog.color.setHex(env.fogColor);

      // Update sky gradient
      const newCanvas = document.createElement('canvas');
      newCanvas.width = 2;
      newCanvas.height = 256;
      const newCtx = newCanvas.getContext('2d');
      const newGradient = newCtx.createLinearGradient(0, 0, 0, 256);
      newGradient.addColorStop(0, env.skyColors[0]);
      newGradient.addColorStop(0.4, env.skyColors[1]);
      newGradient.addColorStop(0.7, env.skyColors[2]);
      newGradient.addColorStop(1, env.skyColors[3]);
      newCtx.fillStyle = newGradient;
      newCtx.fillRect(0, 0, 2, 256);
      const newSkyTexture = new THREE.CanvasTexture(newCanvas);
      scene.background = newSkyTexture;

      // Adjust lighting for night
      if (env.name === 'night') {
        ambient.intensity = 0.2;
        sun.intensity = 0.3;
      } else {
        ambient.intensity = 0.6;
        sun.intensity = 1;
      }
    };

    // Initial road generation
    for (let i = 0; i < 40; i++) {
      generateSegment(i);
    }
    lastSegmentIndex = 39;

    // Create car
    const car = createCar();
    car.position.set(0, 0, -20);
    car.castShadow = true;
    scene.add(car);

    // Resize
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

    // Input
    const keys = { up: false, down: false, left: false, right: false, drift: false };
    let flyJustPressed = false;
    let shootJustPressed = false;
    let rollLeftPressed = false;
    let rollRightPressed = false;
    const handleKeyDown = (e) => {
      if (e.code === "ArrowUp" || e.code === "KeyW") keys.up = true;
      if (e.code === "ArrowDown" || e.code === "KeyS") keys.down = true;
      if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
      if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;
      if (e.code === "Space") keys.drift = true;
      if (e.code === "KeyF" && !e.repeat) flyJustPressed = true;
      if ((e.code === "KeyX" || e.code === "ShiftLeft") && !e.repeat) shootJustPressed = true;
      if (e.code === "KeyQ" && !e.repeat) rollLeftPressed = true;
      if (e.code === "KeyE" && !e.repeat) rollRightPressed = true;
    };
    const handleKeyUp = (e) => {
      if (e.code === "ArrowUp" || e.code === "KeyW") keys.up = false;
      if (e.code === "ArrowDown" || e.code === "KeyS") keys.down = false;
      if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
      if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
      if (e.code === "Space") keys.drift = false;
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    // Game state
    let started = false;
    let countdownStarted = autoStartRef.current;
    let countdownStart = performance.now();
    let lastCountdownNumber = 4;
    let finished = false;
    let speed = 0;
    let heading = Math.PI;
    let lastTime = performance.now();
    let timeStart = 0;
    let totalPausedTime = 0;
    let pauseStartTime = 0;
    let wasPaused = false;
    let checkpointsPassed = 0;
    let driftCharge = 0;
    let distanceTraveled = 0;
    let offRoadTime = 0;
    const maxOffRoadTime = 3; // 3 seconds off-road = game over
    let score = 0;

    // Flight state
    let isFlying = false;
    let flightFuel = 0; // 0-100
    const maxFlightFuel = 100;
    let flightHeight = 0;
    const maxFlightHeight = 15;
    let flightFromPowerUp = 0; // Remaining auto-flight time from power-up
    let flightFromRamp = 0; // Remaining air time from ramp
    let rampLaunchVelocity = 0;
    let wingsDeployed = false;

    // Weapons state
    let missileAmmo = 5;
    const maxMissileAmmo = 10;
    let lastMissileTime = 0;
    const missileCooldown = 500; // ms between shots

    // Stunt state
    let isDoingStunt = false;
    let stuntRotation = 0;
    let stuntType = null; // 'barrel-left', 'barrel-right', 'flip'
    let stuntsCompleted = 0;
    let comboMultiplier = 1;
    let comboTimer = 0;

    // Collectibles
    let coinsCollected = 0;

    triggerStartRef.current = () => {
      if (!countdownStarted) {
        countdownStarted = true;
        countdownStart = performance.now();
      }
    };

    // Find nearest road segment
    const findNearestRoad = (pos) => {
      let minDist = Infinity;
      let nearestSegment = null;

      for (const seg of roadSegments) {
        const dist = Math.hypot(pos.x - seg.x, pos.z - seg.z);
        if (dist < minDist) {
          minDist = dist;
          nearestSegment = seg;
        }
      }

      return { segment: nearestSegment, distance: minDist };
    };

    // Animation loop
    const animate = () => {
      const now = performance.now();

      // Pause handling
      const isPaused = pausedRef.current;
      if (isPaused && !wasPaused) {
        pauseStartTime = now;
        wasPaused = true;
      } else if (!isPaused && wasPaused) {
        totalPausedTime += now - pauseStartTime;
        wasPaused = false;
      }

      if (isPaused) {
        renderer.render(scene, camera);
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      const delta = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Waiting for start
      if (!countdownStarted) {
        updateRef.current?.({
          speed: 0,
          checkpoint: 0,
          distance: 0,
          elapsedMs: 0,
          active: false,
          finished: false
        });
        renderer.render(scene, camera);
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      // Countdown
      if (!started) {
        const elapsed = now - countdownStart;
        const count = Math.ceil((3000 - elapsed) / 1000);

        if (elapsed < 3000) {
          if (count > 0 && count < lastCountdownNumber && audioEnabledRef.current) {
            gameAudio.playCountdown(count);
            lastCountdownNumber = count;
          }
          updateRef.current?.({
            speed: 0,
            checkpoint: 0,
            distance: 0,
            elapsedMs: 0,
            active: false,
            finished: false
          });
          renderer.render(scene, camera);
          rafRef.current = requestAnimationFrame(animate);
          return;
        }

        if (audioEnabledRef.current) {
          gameAudio.playCountdown(0);
          gameAudio.startMusic();
        }
        started = true;
        timeStart = now;
      }

      if (finished) {
        renderer.render(scene, camera);
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      // Physics
      const accel = 30;
      const brake = 35;
      const maxSpeed = 50;
      const drag = keys.drift ? 5 : 9;
      const turnRate = keys.drift ? 3.8 : 3.0;

      if (keys.up) {
        speed = Math.min(speed + accel * delta, maxSpeed);
      } else if (keys.down) {
        speed = Math.max(speed - brake * delta, -maxSpeed * 0.3);
      } else {
        const drop = drag * delta;
        if (Math.abs(speed) <= drop) speed = 0;
        else speed -= Math.sign(speed) * drop;
      }

      // Steering
      const steer = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
      if (steer !== 0 && Math.abs(speed) > 0.5) {
        const speedFactor = Math.min(Math.abs(speed) / maxSpeed, 1);
        heading += steer * turnRate * speedFactor * delta;
      }

      // Drift boost
      if (keys.drift && steer !== 0 && Math.abs(speed) > maxSpeed * 0.4) {
        driftCharge = Math.min(driftCharge + delta, 1.5);
      } else if (!keys.drift && driftCharge > 0.8) {
        speed = Math.min(speed + 18, maxSpeed + 18);
        driftCharge = 0;
        if (audioEnabledRef.current) gameAudio.playObstacleDodge();
      } else if (!keys.drift) {
        driftCharge = Math.max(driftCharge - delta * 2, 0);
      }

      // Flight controls - Toggle with F key
      if (flyJustPressed) {
        flyJustPressed = false; // Reset the flag
        if (!isFlying && flightFuel >= 10) {
          isFlying = true;
          if (audioEnabledRef.current) gameAudio.playObstacleDodge();
        } else if (isFlying) {
          isFlying = false;
        }
      }

      // Update flight state
      const wasFlying = isFlying || flightFromPowerUp > 0 || flightFromRamp > 0;
      const shouldFly = isFlying || flightFromPowerUp > 0 || flightFromRamp > 0;

      // Consume flight fuel when manually flying
      if (isFlying && flightFromPowerUp <= 0 && flightFromRamp <= 0) {
        flightFuel = Math.max(0, flightFuel - delta * 15);
        if (flightFuel <= 0) {
          isFlying = false;
        }
      }

      // Decrease power-up flight time
      if (flightFromPowerUp > 0) {
        flightFromPowerUp -= delta;
      }

      // Handle ramp launch physics
      if (flightFromRamp > 0) {
        flightFromRamp -= delta;
        rampLaunchVelocity -= delta * 15; // Gravity
      }

      // Recharge fuel when on ground
      if (!shouldFly && flightHeight <= 0) {
        flightFuel = Math.min(maxFlightFuel, flightFuel + delta * 5);
      }

      // Flight height control
      if (shouldFly) {
        if (flightFromRamp > 0) {
          // Ramp arc
          flightHeight = Math.max(0, flightHeight + rampLaunchVelocity * delta);
        } else {
          // Manual/power-up flight - W/S controls height
          const targetHeight = keys.up ? maxFlightHeight : (keys.down ? 3 : 8);
          flightHeight = THREE.MathUtils.lerp(flightHeight, targetHeight, delta * 3);
        }
      } else {
        // Descend when not flying
        flightHeight = Math.max(0, flightHeight - delta * 20);
      }

      // Wing deployment animation
      const leftWing = car.children.find(c => c.name === 'leftWing');
      const rightWing = car.children.find(c => c.name === 'rightWing');
      const flames = car.children.filter(c => c.name === 'flame');

      if (shouldFly && !wingsDeployed) {
        wingsDeployed = true;
      } else if (!shouldFly && flightHeight <= 0.1) {
        wingsDeployed = false;
      }

      // Animate wings
      const targetWingScale = wingsDeployed ? 1 : 0;
      if (leftWing) leftWing.scale.x = THREE.MathUtils.lerp(leftWing.scale.x, targetWingScale, delta * 8);
      if (rightWing) rightWing.scale.x = THREE.MathUtils.lerp(rightWing.scale.x, targetWingScale, delta * 8);

      // Show flames when flying
      flames.forEach(flame => {
        flame.visible = shouldFly;
        if (flame.visible) {
          flame.scale.y = 0.8 + Math.random() * 0.4;
        }
      });

      // Missile shooting
      if (shootJustPressed && missileAmmo > 0 && now - lastMissileTime > missileCooldown) {
        shootJustPressed = false;
        lastMissileTime = now;
        missileAmmo--;

        const missileStart = car.position.clone();
        missileStart.y += 0.5;
        const missileDir = new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
        createMissile(missileStart, missileDir);
        if (audioEnabledRef.current) gameAudio.playObstacleDodge();
      } else {
        shootJustPressed = false;
      }

      // Stunt controls (only when flying)
      if (shouldFly && !isDoingStunt) {
        if (rollLeftPressed) {
          rollLeftPressed = false;
          isDoingStunt = true;
          stuntType = 'barrel-left';
          stuntRotation = 0;
        } else if (rollRightPressed) {
          rollRightPressed = false;
          isDoingStunt = true;
          stuntType = 'barrel-right';
          stuntRotation = 0;
        }
      } else {
        rollLeftPressed = false;
        rollRightPressed = false;
      }

      // Execute stunt animation
      if (isDoingStunt) {
        const stuntSpeed = 8; // Radians per second
        stuntRotation += stuntSpeed * delta;

        if (stuntRotation >= Math.PI * 2) {
          // Stunt complete!
          isDoingStunt = false;
          stuntRotation = 0;
          stuntsCompleted++;
          comboMultiplier = Math.min(comboMultiplier + 0.5, 5);
          comboTimer = 3; // Reset combo timer
          const stuntBonus = Math.floor(150 * comboMultiplier);
          score += stuntBonus;
          if (audioEnabledRef.current) gameAudio.playLapComplete();
        }
      }

      // Combo timer decay
      if (comboTimer > 0) {
        comboTimer -= delta;
        if (comboTimer <= 0) {
          comboMultiplier = 1;
        }
      }

      // Movement
      const moveDistance = speed * delta;
      car.rotation.y = heading + Math.PI;
      car.position.x += Math.sin(heading) * moveDistance;
      car.position.z += Math.cos(heading) * moveDistance;
      car.position.y = flightHeight; // Apply flight height

      // Tilt car when flying or doing stunts
      if (isDoingStunt) {
        // Apply stunt rotation
        if (stuntType === 'barrel-left') {
          car.rotation.z = -stuntRotation;
        } else if (stuntType === 'barrel-right') {
          car.rotation.z = stuntRotation;
        }
      } else if (shouldFly) {
        const pitchTarget = keys.up ? 0.2 : (keys.down ? -0.2 : 0);
        car.rotation.x = THREE.MathUtils.lerp(car.rotation.x, pitchTarget, delta * 5);
        const rollTarget = steer * 0.3;
        car.rotation.z = THREE.MathUtils.lerp(car.rotation.z, rollTarget, delta * 5);
      } else {
        car.rotation.x = THREE.MathUtils.lerp(car.rotation.x, 0, delta * 10);
        car.rotation.z = THREE.MathUtils.lerp(car.rotation.z, 0, delta * 10);
      }

      if (speed > 0) {
        distanceTraveled += moveDistance;
        // Accumulate score based on speed
        score += (speed / 100) * delta * 10;
      }

      // Road boundary check (only when on ground)
      const nearest = findNearestRoad(car.position);
      const onRoad = nearest.distance < roadWidth / 2 + 1;
      const effectivelyOnRoad = onRoad || flightHeight > 1; // Flying bypasses road check

      const carBody = car.children[0];
      if (!effectivelyOnRoad) {
        speed *= 0.96;
        carBody.material.color.setHex(0xfacc15);
        offRoadTime += delta;

        // Game over if off-road too long
        if (offRoadTime >= maxOffRoadTime) {
          finished = true;
          if (audioEnabledRef.current) {
            gameAudio.stopMusic();
            gameAudio.playCollision();
            setTimeout(() => gameAudio.playGameOver(), 300);
          }
          finishRef.current?.({
            totalTimeMs: now - timeStart - totalPausedTime,
            checkpointsPassed,
            distance: Math.floor(distanceTraveled),
            score: Math.floor(score),
            reason: "off-road"
          });
        }
      } else {
        if (shouldFly) {
          carBody.material.color.setHex(0x00ccff); // Blue when flying
        } else {
          carBody.material.color.setHex(0x2563eb);
        }
        offRoadTime = Math.max(0, offRoadTime - delta * 2);
      }

      // Generate more road ahead (max 5 segments per frame to prevent freezing)
      const carZ = car.position.z;
      let segmentsGenerated = 0;

      while (segmentsGenerated < 5) {
        const lastSeg = roadSegments[roadSegments.length - 1];
        // Check if we need more road: last segment should be at least visibleDistance ahead
        if (!lastSeg || lastSeg.z > carZ - visibleDistance) {
          lastSegmentIndex++;
          const newSeg = generateSegment(lastSegmentIndex);

          // Check if we need a checkpoint
          if (distanceTraveled >= nextCheckpointDistance - 50) {
            createCheckpointBanner(newSeg.x, newSeg.z, newSeg.angle, checkpointsPassed + 1);
            nextCheckpointDistance += checkpointInterval;
          }

          // Spawn power-ups
          if (distanceTraveled >= nextPowerUpDistance - 50) {
            createPowerUp(newSeg.x, newSeg.z);
            nextPowerUpDistance += 80 + Math.random() * 100; // Random interval 80-180m
          }

          // Spawn ramps
          if (distanceTraveled >= nextRampDistance - 50) {
            createRamp(newSeg.x, newSeg.z, newSeg.angle);
            nextRampDistance += 120 + Math.random() * 150; // Random interval 120-270m
          }

          // Spawn coin trails
          if (distanceTraveled >= nextCoinGroup - 50) {
            const inAir = Math.random() > 0.6; // 40% chance of air coins
            const offset = (Math.random() - 0.5) * 6; // Random offset from center
            createCoinTrail(newSeg.x + offset, newSeg.z, newSeg.angle, 5, inAir);
            nextCoinGroup += 40 + Math.random() * 60; // Random interval 40-100m
          }

          // Spawn obstacles
          if (distanceTraveled >= nextObstacleDistance - 50) {
            const offset = (Math.random() - 0.5) * 8;
            createObstacle(newSeg.x + offset, newSeg.z);
            nextObstacleDistance += 60 + Math.random() * 80; // Random interval 60-140m
          }

          // Check for environment change
          if (distanceTraveled >= nextEnvChange) {
            currentEnvIndex = (currentEnvIndex + 1) % environments.length;
            switchEnvironment(currentEnvIndex);
            nextEnvChange += 500; // Change every 500m
            score += 100; // Bonus for reaching new environment
            if (audioEnabledRef.current) gameAudio.playLapComplete();
          }
          segmentsGenerated++;
        } else {
          break; // Road is far enough ahead
        }
      }

      // Cleanup old segments behind
      while (roadSegments.length > 0 && roadSegments[0].z - carZ > cleanupDistance) {
        const old = roadSegments.shift();
        scene.remove(old.group);
        old.group.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
        });
      }

      // Cleanup old trees
      while (trees.length > 0 && trees[0].z - carZ > cleanupDistance) {
        const old = trees.shift();
        scene.remove(old.mesh);
      }

      // Check checkpoints
      for (const cp of checkpointBanners) {
        if (!cp.passed && Math.abs(car.position.z - cp.z) < 10) {
          cp.passed = true;
          checkpointsPassed++;
          score += 200; // Checkpoint bonus
          if (audioEnabledRef.current) gameAudio.playLapComplete();
          checkpointRef.current?.({ checkpoint: checkpointsPassed });
        }
      }

      // Check power-up collection
      for (const pu of powerUps) {
        if (!pu.collected) {
          const dx = car.position.x - pu.group.position.x;
          const dz = car.position.z - pu.z;
          const dist = Math.sqrt(dx * dx + dz * dz);
          if (dist < 4) {
            pu.collected = true;
            pu.group.visible = false;
            flightFromPowerUp = 8; // 8 seconds of free flight
            flightFuel = Math.min(maxFlightFuel, flightFuel + 30); // Bonus fuel
            score += 100; // Bonus points
            if (audioEnabledRef.current) gameAudio.playObstacleDodge();
          } else {
            // Animate power-up
            pu.ring.rotation.x += delta * 2;
            pu.ring.rotation.y += delta * 3;
            pu.orb.position.y = 2 + Math.sin(now * 0.003) * 0.3;
          }
        }
      }

      // Check ramp collision
      for (const ramp of ramps) {
        if (!ramp.used && flightHeight < 1) {
          const dx = car.position.x - ramp.x;
          const dz = car.position.z - ramp.z;
          const dist = Math.sqrt(dx * dx + dz * dz);
          if (dist < 5 && Math.abs(speed) > 15) { // Must be going fast enough
            ramp.used = true;
            flightFromRamp = 3; // 3 seconds of air time
            rampLaunchVelocity = speed * 0.5 + 10; // Launch upward based on speed
            score += 50; // Bonus points for using ramp
            if (audioEnabledRef.current) gameAudio.playObstacleDodge();
          }
        }
      }

      // Check coin collection
      for (const coin of coins) {
        if (!coin.collected) {
          const dx = car.position.x - coin.group.position.x;
          const dy = car.position.y - coin.group.position.y;
          const dz = car.position.z - coin.z;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (dist < 3) {
            coin.collected = true;
            coin.group.visible = false;
            coinsCollected++;
            score += Math.floor(25 * comboMultiplier);
            // Refill some ammo with coins
            if (coinsCollected % 5 === 0) {
              missileAmmo = Math.min(maxMissileAmmo, missileAmmo + 1);
            }
            if (audioEnabledRef.current) gameAudio.playObstacleDodge();
          } else {
            // Animate coin (spin and bob)
            coin.group.rotation.y += delta * 3;
            coin.group.position.y = coin.baseY + Math.sin(now * 0.004) * 0.3;
          }
        }
      }

      // Check obstacle collision
      for (const obs of obstacles) {
        if (!obs.destroyed) {
          const dx = car.position.x - obs.x;
          const dy = car.position.y;
          const dz = car.position.z - obs.z;
          const dist = Math.sqrt(dx * dx + dz * dz);

          // Collision with car (only if on ground)
          if (dist < 2.5 && dy < 2) {
            // Slow down on obstacle hit
            speed *= 0.5;
            score = Math.max(0, score - 50);
            if (audioEnabledRef.current) gameAudio.playCollision();
          }
        }
      }

      // Update missiles
      for (let i = missiles.length - 1; i >= 0; i--) {
        const missile = missiles[i];
        missile.life -= delta;

        if (missile.life <= 0) {
          scene.remove(missile.group);
          missiles.splice(i, 1);
          continue;
        }

        // Move missile
        missile.group.position.add(missile.velocity.clone().multiplyScalar(delta));

        // Check missile-obstacle collision
        for (const obs of obstacles) {
          if (!obs.destroyed) {
            const dx = missile.group.position.x - obs.x;
            const dz = missile.group.position.z - obs.z;
            const dist = Math.sqrt(dx * dx + dz * dz);
            if (dist < 3) {
              obs.destroyed = true;
              obs.group.visible = false;
              createExplosion(obs.x, 1.5, obs.z);
              score += Math.floor(100 * comboMultiplier);
              scene.remove(missile.group);
              missiles.splice(i, 1);
              if (audioEnabledRef.current) gameAudio.playCollision();
              break;
            }
          }
        }
      }

      // Update explosions
      for (let i = explosions.length - 1; i >= 0; i--) {
        const exp = explosions[i];
        exp.life -= delta * 2;

        if (exp.life <= 0) {
          scene.remove(exp.group);
          explosions.splice(i, 1);
          continue;
        }

        // Animate particles
        exp.group.children.forEach(particle => {
          particle.position.add(particle.userData.velocity.clone().multiplyScalar(delta));
          particle.userData.velocity.y -= 30 * delta; // Gravity
          particle.scale.setScalar(exp.life);
        });
      }

      // Cleanup old coins
      for (let i = coins.length - 1; i >= 0; i--) {
        if (coins[i].z - carZ > cleanupDistance) {
          scene.remove(coins[i].group);
          coins.splice(i, 1);
        }
      }

      // Cleanup old obstacles
      for (let i = obstacles.length - 1; i >= 0; i--) {
        if (obstacles[i].z - carZ > cleanupDistance) {
          scene.remove(obstacles[i].group);
          obstacles.splice(i, 1);
        }
      }

      // Cleanup old power-ups
      for (let i = powerUps.length - 1; i >= 0; i--) {
        if (powerUps[i].z - carZ > cleanupDistance) {
          scene.remove(powerUps[i].group);
          powerUps.splice(i, 1);
        }
      }

      // Cleanup old ramps
      for (let i = ramps.length - 1; i >= 0; i--) {
        if (ramps[i].z - carZ > cleanupDistance) {
          scene.remove(ramps[i].group);
          ramps.splice(i, 1);
        }
      }

      // Cleanup old checkpoint banners
      while (checkpointBanners.length > 0 && checkpointBanners[0].z - carZ > cleanupDistance) {
        const old = checkpointBanners.shift();
        scene.remove(old.group);
      }

      // Move ground with player
      ground.position.x = car.position.x;
      ground.position.z = car.position.z;

      // Camera follow
      const behindDir = new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
      const cameraOffset = behindDir.multiplyScalar(14).add(new THREE.Vector3(0, 6, 0));
      camera.position.lerp(car.position.clone().add(cameraOffset), 0.08);
      camera.lookAt(car.position.clone().add(new THREE.Vector3(0, 1.5, 0)));

      // Update sun position
      sun.position.set(car.position.x + 50, 100, car.position.z - 50);
      sun.target.position.copy(car.position);

      // HUD update
      const adjustedElapsed = started ? now - timeStart - totalPausedTime : 0;
      updateRef.current?.({
        speed: Math.round(Math.abs(speed * 7)),
        checkpoint: checkpointsPassed,
        distance: Math.floor(distanceTraveled),
        score: Math.floor(score),
        elapsedMs: adjustedElapsed,
        offRoad: !effectivelyOnRoad,
        offRoadWarning: offRoadTime > 1,
        active: started,
        finished,
        // Flight HUD data
        flying: shouldFly,
        flightFuel: Math.floor(flightFuel),
        flightHeight: Math.floor(flightHeight),
        flightPowerUp: flightFromPowerUp > 0,
        // New features
        coins: coinsCollected,
        missiles: missileAmmo,
        stunts: stuntsCompleted,
        combo: comboMultiplier > 1 ? comboMultiplier.toFixed(1) : null,
        environment: environments[currentEnvIndex].name,
        doingStunt: isDoingStunt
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
      gameAudio.stopMusic();
    };
  }, []);

  return <div className="three-shell" ref={containerRef} />;
}

function createTree() {
  const tree = new THREE.Group();

  const trunkGeom = new THREE.CylinderGeometry(0.25, 0.4, 2.5, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
  const trunk = new THREE.Mesh(trunkGeom, trunkMat);
  trunk.position.y = 1.25;
  trunk.castShadow = true;
  tree.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x228b22 });
  [0, 1, 1.8].forEach((y, i) => {
    const size = 2.2 - i * 0.5;
    const foliageGeom = new THREE.ConeGeometry(size, 2.2 - i * 0.2, 6);
    const foliage = new THREE.Mesh(foliageGeom, foliageMat);
    foliage.position.y = 2.8 + y;
    foliage.castShadow = true;
    tree.add(foliage);
  });

  return tree;
}

function createCar() {
  const car = new THREE.Group();

  const bodyGeom = new THREE.BoxGeometry(2, 0.6, 4);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2563eb });
  const body = new THREE.Mesh(bodyGeom, bodyMat);
  body.position.y = 0.5;
  body.castShadow = true;
  car.add(body);

  const cockpitGeom = new THREE.BoxGeometry(1.6, 0.5, 1.8);
  const cockpitMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f });
  const cockpit = new THREE.Mesh(cockpitGeom, cockpitMat);
  cockpit.position.set(0, 0.95, -0.2);
  cockpit.castShadow = true;
  car.add(cockpit);

  // Rally number circles
  const circleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-1.01, 1.01].forEach(x => {
    const circleGeom = new THREE.CircleGeometry(0.5, 16);
    const circle = new THREE.Mesh(circleGeom, circleMat);
    circle.position.set(x, 0.5, 0);
    circle.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
    car.add(circle);
  });

  // Wheels
  const wheelGeom = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 16);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
  [[-1, 0.4, 1.3], [1, 0.4, 1.3], [-1, 0.4, -1.3], [1, 0.4, -1.3]].forEach(([x, y, z]) => {
    const wheel = new THREE.Mesh(wheelGeom, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, y, z);
    wheel.castShadow = true;
    car.add(wheel);
  });

  // Roof lights
  const rackGeom = new THREE.BoxGeometry(1.4, 0.1, 0.8);
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
  const rack = new THREE.Mesh(rackGeom, rackMat);
  rack.position.set(0, 1.25, -0.2);
  car.add(rack);

  const lightGeom = new THREE.CylinderGeometry(0.12, 0.12, 0.1, 8);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
  [-0.4, 0, 0.4].forEach(x => {
    const light = new THREE.Mesh(lightGeom, lightMat);
    light.rotation.x = Math.PI / 2;
    light.position.set(x, 1.25, -0.6);
    car.add(light);
  });

  // Deployable wings (initially hidden)
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x00ccff, metalness: 0.8, roughness: 0.2 });

  // Left wing
  const leftWing = new THREE.Group();
  leftWing.name = 'leftWing';
  const leftWingGeom = new THREE.BoxGeometry(4, 0.1, 1.5);
  const leftWingMesh = new THREE.Mesh(leftWingGeom, wingMat);
  leftWingMesh.position.x = -2;
  leftWing.add(leftWingMesh);
  // Wing tip
  const leftTipGeom = new THREE.ConeGeometry(0.3, 1, 4);
  const leftTip = new THREE.Mesh(leftTipGeom, wingMat);
  leftTip.rotation.z = Math.PI / 2;
  leftTip.position.set(-4.5, 0, 0);
  leftWing.add(leftTip);
  leftWing.position.set(0, 0.5, 0);
  leftWing.scale.x = 0; // Hidden initially
  car.add(leftWing);

  // Right wing
  const rightWing = new THREE.Group();
  rightWing.name = 'rightWing';
  const rightWingGeom = new THREE.BoxGeometry(4, 0.1, 1.5);
  const rightWingMesh = new THREE.Mesh(rightWingGeom, wingMat);
  rightWingMesh.position.x = 2;
  rightWing.add(rightWingMesh);
  // Wing tip
  const rightTipGeom = new THREE.ConeGeometry(0.3, 1, 4);
  const rightTip = new THREE.Mesh(rightTipGeom, wingMat);
  rightTip.rotation.z = -Math.PI / 2;
  rightTip.position.set(4.5, 0, 0);
  rightWing.add(rightTip);
  rightWing.position.set(0, 0.5, 0);
  rightWing.scale.x = 0; // Hidden initially
  car.add(rightWing);

  // Jet flames (hidden initially)
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff4400, transparent: true, opacity: 0.8 });
  const flameGeom = new THREE.ConeGeometry(0.3, 1.5, 8);
  [-0.5, 0.5].forEach(x => {
    const flame = new THREE.Mesh(flameGeom, flameMat);
    flame.name = 'flame';
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(x, 0.3, 2.5);
    flame.visible = false;
    car.add(flame);
  });

  return car;
}
