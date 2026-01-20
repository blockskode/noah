# Product Requirements Document (PRD)
## Browser-Based Mario-Style Racing Game

---

## 1. Overview

### Product Name
**(Working title)**: Browser Mario-Style Racing Game

### Purpose
To build a fast, fun, browser-based 2D racing game inspired by classic arcade mechanics, where users can log in, choose a vehicle and persona, race on tracks, and persist scores and progress online.

### Target Platform
- Modern web browsers (desktop first)
- Mobile browser support considered in later phases

---

## 2. Goals & Success Criteria

### Primary Goals
- Deliver a smooth, playable 2D racing game in the browser
- Enable user authentication and persistence
- Allow players to customize their experience by selecting:
  - A racing vehicle (car or bike)
  - A persona (character)
- Track scores and display leaderboards

### Success Metrics
- Game loads in under 3 seconds
- Stable gameplay at ~60 FPS
- Users can log in, select persona and vehicle, and race
- Scores persist correctly per user and persona

---

## 3. Non-Goals (Phase 1)

- Real-time multiplayer
- Matchmaking or lobbies
- Advanced character abilities or balancing
- Native mobile apps

---

## 4. User Personas

### Player
- Wants fast access and nostalgic gameplay
- Enjoys light customization (vehicle + character)
- Competes against own best scores or leaderboard

### Admin (Future)
- Monitors usage and scores
- Reviews game balance and engagement

---

## 5. User Stories

### Authentication
- As a user, I want to register and log in
- As a user, I want my progress saved automatically

### Customization
- As a user, I want to choose a racing vehicle (car or bike)
- As a user, I want to select a persona before starting a race
- As a user, I want my selected persona and vehicle remembered

### Gameplay
- As a user, I want to control my vehicle with the keyboard
- As a user, I want to race on a track with collisions
- As a user, I want to see my race result and score

---

## 6. Functional Requirements

### 6.1 Game Mechanics
- 2D top-down racing gameplay
- Keyboard controls (WASD / arrow keys)
- Collision detection with track boundaries
- Lap timing and scoring system
- Restart and reset functionality

### 6.2 Vehicle Selection
- Users can choose between:
  - **Car**
  - **Bike**
- Vehicles may differ visually
- Vehicle stats (speed, handling) are optional and may be uniform in Phase 1

### 6.3 Persona (Character) Selection
- Users can choose a persona before starting a race
- Personas are primarily cosmetic in Phase 1
- Each persona has:
  - Name
  - Sprite / visual representation
  - Optional personality theme

#### Initial Persona List (Phase 1)
- **Tandoki Mario** – playful, classic hero style
- **DD Kong** – heavy, powerful jungle racer
- **Dry Bouger** – skeletal, mysterious racer
- **Punki Kong** – rebellious, high-energy racer
- **Turbo Toad** – fast and lightweight
- **Shadow Luigi** – stealthy and calm
- **Mecha Koopa** – robotic, futuristic persona

(Persona abilities may be introduced in later phases.)

### 6.4 Authentication
- Email + password authentication
- Login / logout via Firebase Authentication
- Session persistence across reloads

### 6.5 Data Persistence
- Save selected persona and vehicle per user
- Save best score per user and track
- Fetch leaderboard data

---

## 7. Non-Functional Requirements

### Performance
- Game loop and physics must run entirely client-side
- React must not manage per-frame state
- Asset loading must be optimized

### Security
- Authentication handled by Firebase Auth
- Firestore rules must restrict writes to owning user
- Leaderboard writes validated or restricted

### Scalability
- Static frontend hosting
- Serverless backend logic
- CDN-backed asset delivery

---

## 8. Technical Architecture

### High-Level Architecture