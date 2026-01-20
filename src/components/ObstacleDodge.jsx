import { useEffect, useRef } from "react";
import * as THREE from "three";
import gameAudio from "../utils/audio";

export default function ObstacleDodge({ onUpdate, onFinish, autoStart = false, paused = false, audioEnabled = true }) {
  const containerRef = useRef(null);
  const rafRef = useRef(null);
  const updateRef = useRef(onUpdate);
  const finishRef = useRef(onFinish);
  const autoStartRef = useRef(autoStart);
  const pausedRef = useRef(paused);
  const triggerStartRef = useRef(null);
  const audioEnabledRef = useRef(audioEnabled);

  useEffect(() => {
    updateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    finishRef.current = onFinish;
  }, [onFinish]);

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
    gradient.addColorStop(0, '#1a1a2e');
    gradient.addColorStop(0.5, '#16213e');
    gradient.addColorStop(1, '#0f3460');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 2, 256);
    const skyTexture = new THREE.CanvasTexture(canvas);
    scene.background = skyTexture;

    const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 1000);
    camera.position.set(0, 3, 8);
    camera.lookAt(0, 1, -10);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(800, 600);
    containerRef.current.appendChild(renderer.domElement);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffffff, 0.8);
    sun.position.set(0, 20, 10);
    scene.add(sun);

    // Road
    const roadGeom = new THREE.PlaneGeometry(12, 500);
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    const road = new THREE.Mesh(roadGeom, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.z = -200;
    scene.add(road);

    // Road lines
    const lineGeom = new THREE.PlaneGeometry(0.2, 500);
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [-4, 0, 4].forEach(x => {
      const line = new THREE.Mesh(lineGeom, lineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(x, 0.01, -200);
      scene.add(line);
    });

    // Side barriers
    const barrierGeom = new THREE.BoxGeometry(0.5, 1, 500);
    const barrierMat = new THREE.MeshStandardMaterial({ color: 0xe63946 });
    [-6.25, 6.25].forEach(x => {
      const barrier = new THREE.Mesh(barrierGeom, barrierMat);
      barrier.position.set(x, 0.5, -200);
      scene.add(barrier);
    });

    // Create car
    const car = createCar();
    car.position.set(0, 0, 0);
    scene.add(car);

    // Obstacles array
    const obstacles = [];
    const obstaclePool = [];

    function createObstacle() {
      const types = ['box', 'cone', 'barrier'];
      const type = types[Math.floor(Math.random() * types.length)];
      let mesh;

      if (type === 'box') {
        const geom = new THREE.BoxGeometry(1.5, 1.5, 1.5);
        const mat = new THREE.MeshStandardMaterial({ color: 0xf4a261 });
        mesh = new THREE.Mesh(geom, mat);
        mesh.position.y = 0.75;
      } else if (type === 'cone') {
        const geom = new THREE.ConeGeometry(0.5, 1.5, 8);
        const mat = new THREE.MeshStandardMaterial({ color: 0xff6b35 });
        mesh = new THREE.Mesh(geom, mat);
        mesh.position.y = 0.75;
      } else {
        const geom = new THREE.BoxGeometry(3, 1, 0.3);
        const mat = new THREE.MeshStandardMaterial({ color: 0xffffff });
        mesh = new THREE.Mesh(geom, mat);
        mesh.position.y = 0.5;
      }

      return { mesh, type, lane: 0 };
    }

    function spawnObstacle(z) {
      let obstacle;
      if (obstaclePool.length > 0) {
        obstacle = obstaclePool.pop();
      } else {
        obstacle = createObstacle();
        scene.add(obstacle.mesh);
      }

      // Random lane: -4, 0, or 4
      const lanes = [-3.5, 0, 3.5];
      obstacle.lane = lanes[Math.floor(Math.random() * lanes.length)];
      obstacle.mesh.position.x = obstacle.lane;
      obstacle.mesh.position.z = z;
      obstacle.mesh.visible = true;
      obstacles.push(obstacle);
    }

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

    // Input
    const keys = { left: false, right: false };
    const handleKeyDown = (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
      if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;
    };
    const handleKeyUp = (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
      if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    // Game state
    let started = false;
    let countdownStarted = autoStartRef.current;
    let countdownStart = performance.now();
    let gameOver = false;
    let lastCountdownNumber = 4;
    let score = 0;
    let speed = 30;
    let distance = 0;
    let lastObstacleZ = -50;
    let lastTime = performance.now();
    let totalPausedTime = 0;
    let pauseStartTime = 0;
    let wasPaused = false;
    let obstaclesPassed = 0;

    triggerStartRef.current = () => {
      if (!countdownStarted) {
        countdownStarted = true;
        countdownStart = performance.now();
      }
    };

    // Animation loop
    const animate = () => {
      const now = performance.now();

      // Handle pause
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
          score: 0,
          distance: 0,
          obstacles: 0,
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
        if (elapsed < 3000) {
          // Play countdown beeps
          const count = Math.ceil((3000 - elapsed) / 1000);
          if (count > 0 && count < lastCountdownNumber && audioEnabledRef.current) {
            gameAudio.playCountdown(count);
            lastCountdownNumber = count;
          }
          updateRef.current?.({
            speed: 0,
            score: 0,
            distance: 0,
            obstacles: 0,
            active: false,
            finished: false
          });
          renderer.render(scene, camera);
          rafRef.current = requestAnimationFrame(animate);
          return;
        }
        // Play GO sound and start music
        if (audioEnabledRef.current) {
          gameAudio.playCountdown(0);
          gameAudio.startMusic();
        }
        started = true;
      }

      if (gameOver) {
        renderer.render(scene, camera);
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      // Car movement (left/right)
      const moveSpeed = 15;
      if (keys.left) car.position.x -= moveSpeed * delta;
      if (keys.right) car.position.x += moveSpeed * delta;
      car.position.x = Math.max(-5, Math.min(5, car.position.x));

      // Increase speed over time
      speed = 30 + distance / 50;

      // Update distance
      distance += speed * delta;

      // Spawn obstacles
      if (distance - lastObstacleZ > 20 + Math.random() * 15) {
        spawnObstacle(-100);
        lastObstacleZ = distance;
      }

      // Move obstacles toward player
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const obs = obstacles[i];
        obs.mesh.position.z += speed * delta;

        // Check collision
        const dx = Math.abs(car.position.x - obs.mesh.position.x);
        const dz = Math.abs(obs.mesh.position.z);
        if (dx < 1.5 && dz < 2) {
          gameOver = true;
          // Play collision and game over sounds
          if (audioEnabledRef.current) {
            gameAudio.stopMusic();
            gameAudio.playCollision();
            setTimeout(() => gameAudio.playGameOver(), 300);
          }
          finishRef.current?.({
            score: Math.floor(score),
            distance: Math.floor(distance),
            obstaclesPassed
          });
        }

        // Remove if passed
        if (obs.mesh.position.z > 10) {
          obs.mesh.visible = false;
          obstacles.splice(i, 1);
          obstaclePool.push(obs);
          obstaclesPassed++;
          score += 10;
          // Play dodge sound
          if (audioEnabledRef.current) {
            gameAudio.playObstacleDodge();
          }
        }
      }

      // Score increases with distance
      score += delta * 5;

      // Update HUD
      updateRef.current?.({
        speed: Math.floor(speed * 3),
        score: Math.floor(score),
        distance: Math.floor(distance),
        obstacles: obstaclesPassed,
        active: true,
        finished: gameOver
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

function createCar() {
  const car = new THREE.Group();

  // Body
  const bodyGeom = new THREE.BoxGeometry(2, 0.6, 4);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3498db });
  const body = new THREE.Mesh(bodyGeom, bodyMat);
  body.position.y = 0.5;
  car.add(body);

  // Cabin
  const cabinGeom = new THREE.BoxGeometry(1.6, 0.5, 2);
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50 });
  const cabin = new THREE.Mesh(cabinGeom, cabinMat);
  cabin.position.set(0, 1, -0.3);
  car.add(cabin);

  // Wheels
  const wheelGeom = new THREE.CylinderGeometry(0.35, 0.35, 0.3, 16);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
  const wheelPositions = [
    [-1, 0.35, 1.2],
    [1, 0.35, 1.2],
    [-1, 0.35, -1.2],
    [1, 0.35, -1.2]
  ];
  wheelPositions.forEach(([x, y, z]) => {
    const wheel = new THREE.Mesh(wheelGeom, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, y, z);
    car.add(wheel);
  });

  // Headlights
  const lightGeom = new THREE.BoxGeometry(0.3, 0.2, 0.1);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });
  [-0.6, 0.6].forEach(x => {
    const light = new THREE.Mesh(lightGeom, lightMat);
    light.position.set(x, 0.5, -2);
    car.add(light);
  });

  return car;
}
