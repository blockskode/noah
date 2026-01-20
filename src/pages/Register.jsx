import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";

export default function Register() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setWorking(true);

    try {
      await createUserWithEmailAndPassword(auth, email, password);
      navigate("/select/persona");
    } catch (err) {
      setError(err.message || "Registration failed.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="page">
      <div className="card">
        <h1>Create account</h1>
        <p className="muted">Register to save your racing profile.</p>
        <form onSubmit={handleSubmit} className="stack">
          <label className="field">
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label className="field">
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={6}
              required
            />
          </label>
          <label className="field">
            Re-enter password
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              minLength={6}
              required
            />
          </label>
          {error ? <div className="error">{error}</div> : null}
          <button type="submit" disabled={working}>
            {working ? "Working..." : "Create account"}
          </button>
        </form>
        <button type="button" className="link" onClick={() => navigate("/login")}>
          Already have an account? Log in
        </button>
      </div>
    </div>
  );
}
