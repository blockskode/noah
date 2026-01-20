import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db } from "../firebase";
import { vehicles } from "../data/vehicles";
import { personas } from "../data/personas";
import { useAuth } from "../context/AuthContext";

export default function SelectVehicle() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedVehicle, setSelectedVehicle] = useState(vehicles[0].id);
  const [selectedPersona, setSelectedPersona] = useState(personas[0].id);
  const [selectedPersonaSeed, setSelectedPersonaSeed] = useState(null);
  const [gameMode, setGameMode] = useState("3d");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadProfile = async () => {
      if (!user) {
        return;
      }

      setError("");
      try {
        const profileRef = doc(db, "profiles", user.uid);
        const snapshot = await getDoc(profileRef);
        if (snapshot.exists()) {
          const data = snapshot.data();
          if (data.selected_vehicle) {
            setSelectedVehicle(data.selected_vehicle);
          }
          if (data.selected_persona) {
            setSelectedPersona(data.selected_persona);
          }
          if (data.selected_persona_seed) {
            setSelectedPersonaSeed(data.selected_persona_seed);
          }
          if (data.game_mode) {
            setGameMode(data.game_mode);
          }
        }
      } catch (err) {
        setError(err.message || "Failed to load profile selections.");
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [user]);

  const activeVehicle = useMemo(
    () => vehicles.find((vehicle) => vehicle.id === selectedVehicle),
    [selectedVehicle]
  );

  const activePersona = useMemo(
    () => personas.find((persona) => persona.id === selectedPersona),
    [selectedPersona]
  );

  const getPersonaAvatarUrl = (persona) => {
    const seed = selectedPersonaSeed || persona?.avatarSeed;
    if (!seed) {
      return null;
    }
    return `https://api.dicebear.com/8.x/open-peeps/svg?seed=${seed}&backgroundColor=${persona.accent2.replace(
      "#",
      ""
    )}`;
  };

  const handleStart = async () => {
    if (!user) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      await setDoc(
        doc(db, "profiles", user.uid),
        {
          user_id: user.uid,
          selected_persona: selectedPersona,
          selected_persona_seed: selectedPersonaSeed,
          selected_vehicle: selectedVehicle,
          game_mode: gameMode,
          updated_at: serverTimestamp()
        },
        { merge: true }
      );
      navigate("/game");
    } catch (err) {
      setError(err.message || "Failed to save vehicle.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/login");
  };

  if (loading) {
    return <div className="page">Loading selections...</div>;
  }

  return (
    <div className="page selection-page">
      <div className="page-header">
        <div>
          <div className="eyebrow">Garage Step 2</div>
          <h1>Choose Your Vehicle</h1>
          <p className="muted">
            Pick your ride. Vehicles are balanced in Phase 1.
          </p>
        </div>
        <button type="button" className="secondary" onClick={handleLogout}>
          Log out
        </button>
      </div>

      <div className="arena">
        <div className="arena-stage">
          <div
            className="hero-card"
            style={{
              background: `linear-gradient(135deg, ${
                activeVehicle?.accent || "#0f766e"
              }, ${activeVehicle?.accent2 || "#ccfbf1"})`
            }}
          >
            <div className="hero-badge">{activeVehicle?.name || "Vehicle"}</div>
            <div className="hero-title">{activeVehicle?.tagline || ""}</div>
            <div className="hero-sprite">
              {activeVehicle ? (
                <img
                  src={activeVehicle.sprite}
                  alt={activeVehicle.name}
                  className="vehicle-hero"
                />
              ) : null}
            </div>
          </div>
          <div className="hero-footer">
            <span>Selected persona</span>
            <span className="chip">{activePersona?.name || "Unknown"}</span>
          </div>
          {activePersona ? (
            <div className="persona-strip">
              <div className="persona-badge">
                <img
                  src={getPersonaAvatarUrl(activePersona)}
                  alt={activePersona.name}
                  className="persona-avatar-pill"
                />
                <div>
                  <div className="persona-name">{activePersona.name}</div>
                  <div className="persona-tagline">{activePersona.tagline}</div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
        <div className="arena-grid">
          {vehicles.map((vehicle) => (
            <button
              key={vehicle.id}
              type="button"
              className={
                selectedVehicle === vehicle.id
                  ? "card-option active"
                  : "card-option"
              }
              onClick={() => setSelectedVehicle(vehicle.id)}
            >
              <div
                className="card-banner"
                style={{
                  background: `linear-gradient(120deg, ${vehicle.accent}, ${vehicle.accent2})`
                }}
              >
                <span className="card-icon vehicle-card-icon">
                  <img
                    src={vehicle.sprite}
                    alt={vehicle.name}
                    className="vehicle-avatar"
                  />
                </span>
              </div>
              <div className="card-meta">
                <div>
                  <h3>{vehicle.name}</h3>
                  <p>{vehicle.tagline}</p>
                </div>
                <span className="chip">{vehicle.category}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {error ? <div className="error">{error}</div> : null}

      <div className="cta-bar">
        <button type="button" className="secondary" onClick={() => navigate("/select/persona")}>
          Back
        </button>
        <button type="button" onClick={handleStart} disabled={saving}>
          {saving ? "Saving..." : "Start race"}
        </button>
      </div>
    </div>
  );
}
