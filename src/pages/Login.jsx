import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setWorking(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);

      navigate("/select/persona");
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="page">
      <div className="card">
        <h1>Start Racing</h1>
        <p className="muted">Log in to pick your persona and vehicle.</p>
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
              required
            />
          </label>
          {error ? <div className="error">{error}</div> : null}
          <button type="submit" disabled={working}>
            {working ? "Working..." : "Log in"}
          </button>
        </form>
        <button
          type="button"
          className="link"
          onClick={() => navigate("/register")}
        >
          Need an account? Register
        </button>
      </div>
    </div>
  );
}
