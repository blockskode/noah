# Firestore Schema
## Browser-Based Mario-Style Racing Game

This document defines the Firestore data schema used by the game.
It is intended to be used as a reference for frontend development, backend validation,
and security rule definition.

---

## Design Principles

- Simple, flat collections
- User-owned documents where possible
- Append-only score records
- Read-optimized leaderboard access
- No server-side joins

---

## Collections Overview

- users
- profiles
- scores
- leaderboards (derived / optional)

---

## users Collection

Purpose:
- Store minimal user identity metadata

Path:
users/{uid}

Fields:
- uid (string)
- email (string)
- created_at (timestamp)

Notes:
- Data is mostly redundant with Firebase Auth
- Used for easy querying and admin views

---

## profiles Collection

Purpose:
- Store user preferences and selections

Path:
profiles/{uid}

Fields:
- user_id (string)
- selected_persona (string)
- selected_persona_seed (string)
- selected_vehicle (string)
- updated_at (timestamp)

Notes:
- One profile per user
- Updated whenever persona or vehicle changes

---

## scores Collection

Purpose:
- Store immutable race results

Path:
scores/{score_id}

Fields:
- user_id (string)
- track_id (string)
- persona (string)
- vehicle (string)
- score (number)
- lap_time (number)
- created_at (timestamp)

Notes:
- Each document represents one completed race
- Scores are never updated, only inserted
- Used to build leaderboards

---

## leaderboards Collection (Optional)

Purpose:
- Store precomputed leaderboard data for fast reads

Path:
leaderboards/{track_id}

Fields:
- track_id (string)
- entries (array of objects)
  - user_id (string)
  - score (number)
  - persona (string)
  - vehicle (string)

Notes:
- Optional optimization
- Can be computed client-side or via Cloud Functions
- Not required for MVP

---

## Example Document Structures

users/{uid}
{
  "uid": "abc123",
  "email": "player@example.com",
  "created_at": "2024-01-01T12:00:00Z"
}

profiles/{uid}
{
  "user_id": "abc123",
  "selected_persona": "tandoki_mario",
  "selected_vehicle": "standard_car",
  "updated_at": "2024-01-01T12:05:00Z"
}

scores/{score_id}
{
  "user_id": "abc123",
  "track_id": "track_01",
  "persona": "tandoki_mario",
  "vehicle": "standard_car",
  "score": 9850,
  "lap_time": 62.4,
  "created_at": "2024-01-01T12:10:00Z"
}

---

## Indexing Recommendations

- Composite index on:
  - track_id + score (descending)
- Composite index on:
  - user_id + created_at

---

## Data Lifecycle

- User documents persist indefinitely
- Profile documents updated frequently
- Score documents append-only
- Leaderboards refreshed periodically

---

End of document.
