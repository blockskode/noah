import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { addDoc, collection, doc, getDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import ThreeRace from "../components/ThreeRace";
import ObstacleDodge from "../components/ObstacleDodge";
import RallyRace from "../components/RallyRace";
import { personas } from "../data/personas";
import { vehicles } from "../data/vehicles";
import gameAudio from "../utils/audio";

const GAME_TYPES = [
  { id: "race", name: "Race", icon: "🏎️" },
  { id: "rally", name: "Rally", icon: "🌲" },
  { id: "obstacle", name: "Dodge", icon: "🚧" }
];

export default function Game() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [status, setStatus] = useState("ready");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [raceKey, setRaceKey] = useState(0);
  const [gameType, setGameType] = useState("race");
  const [raceStarted, setRaceStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [lapTimes, setLapTimes] = useState([]);
  const [lapMessage, setLapMessage] = useState(null);
  const [liveScore, setLiveScore] = useState(0);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [hud, setHud] = useState({
    speed: 0,
    lap: 1,
    totalLaps: 3,
    elapsedMs: 0,
    lapElapsedMs: 0,
    active: false,
    finished: false
  });

  const totalLaps = 3;

  useEffect(() => {
    const loadProfile = async () => {
      if (!user) {
        return;
      }
      const snapshot = await getDoc(doc(db, "profiles", user.uid));
      if (!snapshot.exists()) {
        navigate("/select");
        return;
      }
      setProfile(snapshot.data());
    };

    loadProfile();
  }, [navigate, user]);

  const personaName = useMemo(() => {
    if (!profile) {
      return "";
    }
    return personas.find((item) => item.id === profile.selected_persona)?.name;
  }, [profile]);

  const vehicleName = useMemo(() => {
    if (!profile) {
      return "";
    }
    return vehicles.find((item) => item.id === profile.selected_vehicle)?.name;
  }, [profile]);

  const handleFinish = async ({ lapTimeMs, totalTimeMs }) => {
    if (!user || !profile) {
      return;
    }

    setStatus("saving");
    setError("");

    // Add time bonus to accumulated score (faster = bigger bonus)
    const timeBonus = Math.max(0, Math.round(500 / (totalTimeMs / 1000)));
    const finalScore = Math.floor(liveScore) + timeBonus;

    try {
      await addDoc(collection(db, "scores"), {
        user_id: user.uid,
        track_id: "track_01",
        persona: profile.selected_persona,
        vehicle: profile.selected_vehicle,
        score: finalScore,
        lap_time: Number((lapTimeMs / 1000).toFixed(2)),
        created_at: serverTimestamp()
      });
      setResult({ lapTimeMs, totalTimeMs: totalTimeMs || lapTimeMs, score: finalScore });
      setStatus("finished");
    } catch (err) {
      setError(err.message || "Failed to save score.");
      setStatus("error");
    }
  };

  const handleLapComplete = ({ lap, lapTimeMs }) => {
    setLapTimes((prev) => {
      const newTimes = [...prev, { lap, timeMs: lapTimeMs }];
      // Check if this is the best lap
      const bestTime = Math.min(...newTimes.map(t => t.timeMs));
      const isBest = lapTimeMs === bestTime && newTimes.length > 1;

      // Show positive feedback
      const messages = isBest
        ? ["New Best Lap!", "Amazing!", "Incredible!"]
        : ["Nice Lap!", "Keep Going!", "Great Work!", "Awesome!"];
      const msg = messages[Math.floor(Math.random() * messages.length)];
      setLapMessage({ text: msg, isBest, timeMs: lapTimeMs });

      // Clear message after 2 seconds
      setTimeout(() => setLapMessage(null), 2000);

      return newTimes;
    });
  };

  const handleRestart = () => {
    setResult(null);
    setLapTimes([]);
    setLapMessage(null);
    setLiveScore(0);
    setStatus("ready");
    setRaceStarted(false);
    setPaused(false);
    setRaceKey((prev) => prev + 1);
  };

  const handleStartRace = () => {
    // Initialize audio on user interaction (required by browser autoplay policy)
    gameAudio.init();
    gameAudio.resume();
    setRaceStarted(true);
    setPaused(false);
  };

  const handleStop = () => {
    setPaused(true);
  };

  const handleResume = () => {
    setPaused(false);
  };

  const handleRaceAgain = () => {
    handleRestart();
  };

  const handleObstacleFinish = async ({ score, distance, obstaclesPassed }) => {
    if (!user || !profile) {
      return;
    }

    setStatus("saving");
    setError("");

    try {
      await addDoc(collection(db, "scores"), {
        user_id: user.uid,
        track_id: "obstacle_dodge",
        persona: profile.selected_persona,
        vehicle: profile.selected_vehicle,
        score,
        distance,
        obstacles_passed: obstaclesPassed,
        created_at: serverTimestamp()
      });
      setResult({ score, distance, obstaclesPassed });
      setStatus("finished");
    } catch (err) {
      setError(err.message || "Failed to save score.");
      setStatus("error");
    }
  };

  const handleRallyFinish = async ({ totalTimeMs, checkpointsPassed, distance, reason }) => {
    if (!user || !profile) {
      return;
    }

    setStatus("saving");
    setError("");

    // Score based on distance and checkpoints
    const distanceScore = Math.floor(distance / 10);
    const checkpointBonus = checkpointsPassed * 200;
    const finalScore = distanceScore + checkpointBonus;

    try {
      await addDoc(collection(db, "scores"), {
        user_id: user.uid,
        track_id: "rally_countryside",
        persona: profile.selected_persona,
        vehicle: profile.selected_vehicle,
        score: finalScore,
        total_time: Number((totalTimeMs / 1000).toFixed(2)),
        distance,
        checkpoints_passed: checkpointsPassed,
        created_at: serverTimestamp()
      });
      setResult({ totalTimeMs, checkpointsPassed, distance, score: finalScore, reason });
      setStatus("finished");
    } catch (err) {
      setError(err.message || "Failed to save score.");
      setStatus("error");
    }
  };

  const handleRallyCheckpoint = ({ checkpoint, totalCheckpoints }) => {
    // Optional: could show checkpoint message
  };

  const handleSwitchGame = (newType) => {
    setGameType(newType);
    handleRestart();
  };

  const handleToggleMusic = () => {
    const enabled = gameAudio.toggleMusic();
    setMusicEnabled(enabled);
  };

  const handleToggleSfx = () => {
    const enabled = gameAudio.toggleSfx();
    setSfxEnabled(enabled);
  };

  const handleHudUpdate = (nextHud) => {
    setHud((prevHud) => {
      // Accumulate points based on speed (faster = more points, very gradual)
      if (nextHud.active && !nextHud.finished) {
        const speedBonus = nextHud.speed / 500; // Very slow accumulation
        setLiveScore((prev) => prev + speedBonus);
      }
      return nextHud;
    });
  };

  // Get best lap time
  const bestLapMs = useMemo(() => {
    if (lapTimes.length === 0) return null;
    return Math.min(...lapTimes.map(t => t.timeMs));
  }, [lapTimes]);

  if (!profile) {
    return <div className="page">Loading race...</div>;
  }

  return (
    <div className="page game-page">
      <div className="page-header">
        <div>
          <h1>{gameType === "race" ? "Race Track" : gameType === "rally" ? "Countryside Rally" : "Obstacle Dodge"}</h1>
          <p className="muted">
            {personaName || "Unknown"} on {vehicleName || "Unknown"}
          </p>
        </div>
        <div className="game-switcher">
          <span className="game-switcher-label">Choose a game:</span>
          <div className="game-switcher-buttons">
            {GAME_TYPES.map((gt) => (
              <button
                key={gt.id}
                type="button"
                className={`game-switch-btn ${gameType === gt.id ? "active" : ""}`}
                onClick={() => handleSwitchGame(gt.id)}
              >
                <span className="game-switch-icon">{gt.icon}</span>
                <span className="game-switch-name">{gt.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="game-layout">
        <div className="game-panel">
          <div className="hud">
            {gameType === "race" && (
              <>
                <div className="hud-item">
                  <span className="hud-label">Laps</span>
                  <span className="hud-value">{lapTimes.length}</span>
                </div>
                <div className="hud-item">
                  <span className="hud-label">Speed</span>
                  <span className="hud-value">{hud.speed}</span>
                </div>
                <div className="hud-item">
                  <span className="hud-label">Time</span>
                  <span className="hud-value">{(hud.elapsedMs / 1000).toFixed(2)}s</span>
                </div>
                <div className="hud-item">
                  <span className="hud-label">Lap Time</span>
                  <span className="hud-value">{(hud.lapElapsedMs / 1000).toFixed(2)}s</span>
                </div>
                {bestLapMs && (
                  <div className="hud-item hud-best">
                    <span className="hud-label">Best</span>
                    <span className="hud-value">{(bestLapMs / 1000).toFixed(2)}s</span>
                  </div>
                )}
                <div className="hud-item hud-score">
                  <span className="hud-label">Score</span>
                  <span className="hud-value">{Math.floor(liveScore)}</span>
                </div>
              </>
            )}
            {gameType === "rally" && (
              <>
                <div className="hud-item hud-score">
                  <span className="hud-label">Score</span>
                  <span className="hud-value">{hud.score || 0}</span>
                </div>
                <div className="hud-item">
                  <span className="hud-label">Coins</span>
                  <span className="hud-value hud-coins">{hud.coins || 0}</span>
                </div>
                <div className="hud-item">
                  <span className="hud-label">Missiles</span>
                  <span className="hud-value">{hud.missiles || 0}</span>
                </div>
                <div className="hud-item">
                  <span className="hud-label">Speed</span>
                  <span className="hud-value">{hud.speed || 0}</span>
                </div>
                <div className={`hud-item ${hud.flying ? 'hud-flying' : ''}`}>
                  <span className="hud-label">Fuel</span>
                  <div className="fuel-bar">
                    <div
                      className={`fuel-fill ${hud.flightPowerUp ? 'powered' : ''}`}
                      style={{ width: `${hud.flightFuel || 0}%` }}
                    />
                  </div>
                </div>
                {hud.combo && (
                  <div className="hud-item hud-combo">
                    <span className="hud-label">Combo</span>
                    <span className="hud-value">x{hud.combo}</span>
                  </div>
                )}
                {hud.doingStunt && (
                  <div className="hud-item hud-stunt">
                    <span className="hud-value">STUNT!</span>
                  </div>
                )}
                {hud.flying && !hud.doingStunt && (
                  <div className="hud-item hud-flight-active">
                    <span className="hud-value">FLYING!</span>
                  </div>
                )}
                {hud.offRoadWarning && !hud.flying && (
                  <div className="hud-item hud-warning">
                    <span className="hud-value">OFF ROAD!</span>
                  </div>
                )}
                {hud.environment && (
                  <div className="hud-item hud-env">
                    <span className="hud-value">{hud.environment.toUpperCase()}</span>
                  </div>
                )}
              </>
            )}
            {gameType === "obstacle" && (
              <>
                <div className="hud-item">
                  <span className="hud-label">Dodged</span>
                  <span className="hud-value">{hud.obstacles || 0}</span>
                </div>
                <div className="hud-item">
                  <span className="hud-label">Speed</span>
                  <span className="hud-value">{hud.speed || 0}</span>
                </div>
                <div className="hud-item">
                  <span className="hud-label">Distance</span>
                  <span className="hud-value">{hud.distance || 0}m</span>
                </div>
                <div className="hud-item hud-score">
                  <span className="hud-label">Score</span>
                  <span className="hud-value">{hud.score || 0}</span>
                </div>
              </>
            )}
            <div className="hud-spacer" />
            <div className="audio-controls">
              <button
                type="button"
                className={`audio-btn ${musicEnabled ? "" : "muted"}`}
                onClick={handleToggleMusic}
                title={musicEnabled ? "Mute music" : "Unmute music"}
              >
                {musicEnabled ? "♪" : "♪̸"}
              </button>
              <button
                type="button"
                className={`audio-btn ${sfxEnabled ? "" : "muted"}`}
                onClick={handleToggleSfx}
                title={sfxEnabled ? "Mute sounds" : "Unmute sounds"}
              >
                {sfxEnabled ? "🔊" : "🔇"}
              </button>
            </div>
            {raceStarted && hud.active && !paused && (
              <button type="button" className="hud-stop" onClick={handleStop}>
                ⏸ Stop
              </button>
            )}
            {paused && (
              <button type="button" className="hud-resume" onClick={handleResume}>
                ▶ Resume
              </button>
            )}
            <button type="button" className="hud-restart" onClick={handleRestart}>
              ↻ Restart
            </button>
          </div>
          {lapMessage && (
            <div className={`lap-message ${lapMessage.isBest ? "best" : ""}`}>
              <span className="lap-message-text">{lapMessage.text}</span>
              <span className="lap-message-time">{(lapMessage.timeMs / 1000).toFixed(2)}s</span>
            </div>
          )}
          {!raceStarted && (
            <div className="start-overlay">
              <button type="button" className="start-btn" onClick={handleStartRace}>
                {gameType === "obstacle" ? "Start Game" : "Start Race"}
              </button>
              <p className="start-hint">
                {gameType === "race" && "Complete 3 laps on the circuit"}
                {gameType === "rally" && "Race through the countryside to the finish"}
                {gameType === "obstacle" && "Use ← → or A/D to dodge obstacles"}
              </p>
            </div>
          )}
          {gameType === "obstacle" && (
            <ObstacleDodge
              key={raceKey}
              onUpdate={setHud}
              onFinish={handleObstacleFinish}
              autoStart={raceStarted}
              paused={paused}
              audioEnabled={musicEnabled || sfxEnabled}
            />
          )}
          {gameType === "rally" && (
            <RallyRace
              key={raceKey}
              onUpdate={setHud}
              onFinish={handleRallyFinish}
              onCheckpoint={handleRallyCheckpoint}
              autoStart={raceStarted}
              paused={paused}
              audioEnabled={musicEnabled || sfxEnabled}
            />
          )}
          {gameType === "race" && (
            <ThreeRace
              key={raceKey}
              onUpdate={handleHudUpdate}
              onFinish={handleFinish}
              onLapComplete={handleLapComplete}
              totalLaps={totalLaps}
              autoStart={raceStarted}
              paused={paused}
              audioEnabled={musicEnabled || sfxEnabled}
            />
          )}
        </div>
        <div className="info-panel">
          <h2>How to play</h2>
          {gameType === "race" && (
            <>
              <p>Use WASD or arrow keys to drive.</p>
              <p>Space to drift.</p>
            </>
          )}
          {gameType === "rally" && (
            <>
              <p><strong>WASD/Arrows</strong> - Drive</p>
              <p><strong>Space</strong> - Drift boost</p>
              <p><strong>F</strong> - Fly (uses fuel)</p>
              <p><strong>X/Shift</strong> - Fire missile</p>
              <p><strong>Q/E</strong> - Barrel roll (while flying)</p>
              <p className="muted">Collect coins, destroy obstacles!</p>
              <p className="muted">Environment changes every 500m!</p>
            </>
          )}
          {gameType === "obstacle" && (
            <>
              <p>Use ← → or A/D to dodge obstacles.</p>
              <p>Speed increases over time!</p>
              <p className="muted">Survive as long as you can</p>
            </>
          )}

          {gameType === "race" && lapTimes.length > 0 && !result ? (
            <div className="lap-times">
              <h3>Lap Times</h3>
              {lapTimes.slice(-5).map((lt) => (
                <div key={lt.lap} className="lap-time-row">
                  <span>Lap {lt.lap}</span>
                  <span className="lap-time-value">{(lt.timeMs / 1000).toFixed(2)}s</span>
                </div>
              ))}
              {lapTimes.length > 5 && (
                <div className="lap-time-row muted">
                  <span>+{lapTimes.length - 5} more</span>
                </div>
              )}
            </div>
          ) : null}

          {status === "saving" ? <p className="muted">Saving score...</p> : null}
          {error ? <div className="error">{error}</div> : null}

          {result && gameType === "race" ? (
            <div className="result">
              <h3>🏁 Race Complete!</h3>
              <div className="result-stats">
                {lapTimes.length > 5 && (
                  <div className="lap-time-row muted">
                    <span>+{lapTimes.length - 5} earlier laps</span>
                  </div>
                )}
                {lapTimes.slice(-5).map((lt) => (
                  <div key={lt.lap} className="lap-time-row">
                    <span>Lap {lt.lap}</span>
                    <span className="lap-time-value">{(lt.timeMs / 1000).toFixed(2)}s</span>
                  </div>
                ))}
                <div className="lap-time-row total">
                  <span>Total</span>
                  <span className="lap-time-value">{(result.totalTimeMs / 1000).toFixed(2)}s</span>
                </div>
                <div className="lap-time-row score">
                  <span>Score</span>
                  <span className="lap-time-value">{result.score}</span>
                </div>
              </div>
              <button type="button" onClick={handleRaceAgain}>
                Race again
              </button>
            </div>
          ) : null}

          {result && gameType === "obstacle" ? (
            <div className="result">
              <h3>💥 Game Over!</h3>
              <div className="result-stats">
                <div className="lap-time-row">
                  <span>Distance</span>
                  <span className="lap-time-value">{result.distance}m</span>
                </div>
                <div className="lap-time-row">
                  <span>Obstacles Dodged</span>
                  <span className="lap-time-value">{result.obstaclesPassed}</span>
                </div>
                <div className="lap-time-row score">
                  <span>Score</span>
                  <span className="lap-time-value">{result.score}</span>
                </div>
              </div>
              <button type="button" onClick={handleRaceAgain}>
                Try again
              </button>
            </div>
          ) : null}

          {result && gameType === "rally" ? (
            <div className="result">
              <h3>{result.reason === "off-road" ? "💥 Off Road!" : "🏁 Rally Complete!"}</h3>
              <div className="result-stats">
                <div className="lap-time-row">
                  <span>Distance</span>
                  <span className="lap-time-value">{result.distance}m</span>
                </div>
                <div className="lap-time-row">
                  <span>Checkpoints</span>
                  <span className="lap-time-value">{result.checkpointsPassed}</span>
                </div>
                <div className="lap-time-row total">
                  <span>Total Time</span>
                  <span className="lap-time-value">{(result.totalTimeMs / 1000).toFixed(2)}s</span>
                </div>
                <div className="lap-time-row score">
                  <span>Score</span>
                  <span className="lap-time-value">{result.score}</span>
                </div>
              </div>
              <button type="button" onClick={handleRaceAgain}>
                Race again
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
