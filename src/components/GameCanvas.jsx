import { useEffect, useRef } from "react";
import Phaser from "phaser";
import RaceScene from "../game/RaceScene";

export default function GameCanvas({ onFinish, onUpdate, onLapComplete, totalLaps, autoStart, paused }) {
  const containerRef = useRef(null);
  const gameRef = useRef(null);
  const finishRef = useRef(onFinish);
  const updateRef = useRef(onUpdate);
  const lapCompleteRef = useRef(onLapComplete);
  const lapsRef = useRef(totalLaps);
  const autoStartRef = useRef(autoStart);
  const pausedRef = useRef(paused);

  useEffect(() => {
    finishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    updateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    lapCompleteRef.current = onLapComplete;
  }, [onLapComplete]);

  useEffect(() => {
    lapsRef.current = totalLaps;
  }, [totalLaps]);

  useEffect(() => {
    autoStartRef.current = autoStart;
    // Signal the scene to start when autoStart becomes true
    if (autoStart && gameRef.current) {
      const scene = gameRef.current.scene.getScene("RaceScene");
      if (scene && scene.triggerStart) {
        scene.triggerStart();
      }
    }
  }, [autoStart]);

  useEffect(() => {
    pausedRef.current = paused;
    if (gameRef.current) {
      const scene = gameRef.current.scene.getScene("RaceScene");
      if (scene) {
        scene.setPaused(paused);
      }
    }
  }, [paused]);

  useEffect(() => {
    if (!containerRef.current) {
      return undefined;
    }

    const config = {
      type: Phaser.AUTO,
      width: 800,
      height: 600,
      parent: containerRef.current,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 800,
        height: 600
      },
      physics: {
        default: "arcade",
        arcade: {
          gravity: { y: 0 },
          debug: false
        }
      },
      scene: []
    };

    const game = new Phaser.Game(config);
    gameRef.current = game;

    game.scene.add("RaceScene", RaceScene, true, {
      onFinish: (...args) => finishRef.current?.(...args),
      onUpdate: (...args) => updateRef.current?.(...args),
      onLapComplete: (...args) => lapCompleteRef.current?.(...args),
      totalLaps: lapsRef.current,
      autoStart: autoStartRef.current
    });

    return () => {
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, []);

  return <div className="game-shell" ref={containerRef} />;
}
