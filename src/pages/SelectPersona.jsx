import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { signOut } from "firebase/auth";
import { auth, db } from "../firebase";
import { personas } from "../data/personas";
import { vehicles } from "../data/vehicles";
import { useAuth } from "../context/AuthContext";

export default function SelectPersona() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedPersona, setSelectedPersona] = useState(personas[0].id);
  const [selectedVehicle, setSelectedVehicle] = useState(vehicles[0].id);
  const [avatarStyle, setAvatarStyle] = useState("open-peeps");
  const [avatarSeeds, setAvatarSeeds] = useState(() =>
    Object.fromEntries(personas.map((persona) => [persona.id, persona.avatarSeed]))
  );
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
          if (data.selected_persona) {
            setSelectedPersona(data.selected_persona);
          }
          if (data.selected_vehicle) {
            setSelectedVehicle(data.selected_vehicle);
          }
          if (data.selected_persona_seed && data.selected_persona) {
            setAvatarSeeds((prev) => ({
              ...prev,
              [data.selected_persona]: data.selected_persona_seed
            }));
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

  const activePersona = useMemo(
    () => personas.find((persona) => persona.id === selectedPersona),
    [selectedPersona]
  );

  const avatarStyles = [
    { id: "adventurer-neutral", label: "Adventurer" },
    { id: "avataaars-neutral", label: "Avataaars" },
    { id: "bottts", label: "Bottts" },
    { id: "lorelei-neutral", label: "Lorelei" },
    { id: "open-peeps", label: "Open Peeps" },
    { id: "pixel-art", label: "Pixel" }
  ];

  const getAvatarUrl = (persona) => {
    const seed = avatarSeeds[persona.id];
    if (!seed) {
      return null;
    }
    return `https://api.dicebear.com/8.x/${avatarStyle}/svg?seed=${seed}&backgroundColor=${persona.accent2.replace(
      "#",
      ""
    )}`;
  };

  const shuffleAvatars = () => {
    setAvatarSeeds((prev) => {
      const next = { ...prev };
      personas.forEach((persona) => {
        const base = persona.avatarSeed || persona.name;
        next[persona.id] = `${base}-${Math.random().toString(36).slice(2, 6)}`;
      });
      return next;
    });
  };

  const renderAvatar = (persona, className, fallback) => {
    const avatarUrl = getAvatarUrl(persona);
    if (avatarUrl) {
      return (
        <img
          src={avatarUrl}
          alt={persona.name}
          className={className}
          loading="lazy"
        />
      );
    }
    return <span className={className}>{fallback}</span>;
  };

  const handleNext = async () => {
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
          selected_persona_seed: avatarSeeds[selectedPersona],
          selected_vehicle: selectedVehicle,
          updated_at: serverTimestamp()
        },
        { merge: true }
      );
      navigate("/select/vehicle");
    } catch (err) {
      setError(err.message || "Failed to save persona.");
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
          <div className="eyebrow">Garage Step 1</div>
          <h1>Pick Your Persona</h1>
          <p className="muted">
            Choose a vibe. Personas are cosmetic in Phase 1.
          </p>
        </div>
        <button type="button" className="secondary" onClick={handleLogout}>
          Log out
        </button>
      </div>

      <div className="avatar-style-bar">
        <span className="muted">Avatar style</span>
        <div className="style-switch">
          {avatarStyles.map((style) => (
            <button
              key={style.id}
              type="button"
              className={avatarStyle === style.id ? "style-pill active" : "style-pill"}
              onClick={() => setAvatarStyle(style.id)}
            >
              {style.label}
            </button>
          ))}
        </div>
        <button type="button" className="secondary" onClick={shuffleAvatars}>
          Shuffle avatars
        </button>
      </div>

      <div className="arena">
        <div className="arena-stage">
          <div
            className="hero-card"
            style={{
              background: `linear-gradient(135deg, ${
                activePersona?.accent || "#0f766e"
              }, ${activePersona?.accent2 || "#ccfbf1"})`
            }}
          >
            <div className="hero-badge">{activePersona?.name || "Racer"}</div>
            <div className="hero-title">{activePersona?.tagline || ""}</div>
            <div className="hero-sprite">
              {renderAvatar(activePersona, "persona-avatar hero-avatar", "")}
            </div>
          </div>
          <div className="hero-footer">
            <span>Track-ready portrait</span>
            <span className="chip">Cosmetic</span>
          </div>
        </div>
        <div className="arena-grid">
          {personas.map((persona) => (
            <button
              key={persona.id}
              type="button"
              className={
                selectedPersona === persona.id
                  ? "card-option active"
                  : "card-option"
              }
              onClick={() => setSelectedPersona(persona.id)}
            >
              <div
                className="card-banner"
                style={{
                  background: `linear-gradient(120deg, ${persona.accent}, ${persona.accent2})`
                }}
              >
                <span className="card-icon">
                  {renderAvatar(persona, "persona-avatar", persona.name.slice(0, 2))}
                </span>
              </div>
              <div className="card-meta">
                <div>
                  <h3>{persona.name}</h3>
                  <p>{persona.tagline}</p>
                </div>
                <span className="chip">{persona.theme.replace(/_/g, " ")}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {error ? <div className="error">{error}</div> : null}

      <div className="cta-bar">
        <button type="button" onClick={handleNext} disabled={saving}>
          {saving ? "Saving..." : "Next: Choose vehicle"}
        </button>
      </div>
    </div>
  );
}
