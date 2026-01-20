---

## 9. Technology Stack (Final)

### Frontend
- Framework: **React (Vite)**
- Game Engine: **Phaser.js**
- Rendering: HTML5 Canvas
- UI State: React Context

### Backend / Platform
- Authentication: **Firebase Authentication**
- Database: **Firestore**
- Server Logic: **Firebase Cloud Functions (optional)**
- Hosting: **Firebase Hosting**

---

## 10. Frontend Design Principles

- React manages:
  - Routing (`/login`, `/select`, `/game`, `/leaderboard`)
  - Authentication state
  - Vehicle & persona selection UI
- Phaser manages:
  - Rendering
  - Physics
  - Input handling
  - Game loop

**Strict separation between UI logic and gameplay logic**

---

## 11. Data Model (Initial)

### users (collection)
- uid
- email
- created_at

### profiles (collection)
- user_id
- selected_persona
- selected_vehicle
- updated_at

### scores (collection)
- user_id
- track_id
- persona
- vehicle
- score
- created_at

---

## 12. Security & Validation Strategy

### Firestore Rules
- Users can only update their own profile
- Users can only submit their own scores
- Leaderboard writes may be restricted

### Optional Cloud Function
- Validate score submissions
- Enforce basic sanity rules (max score, rate limits)

---

## 13. Deployment Strategy

- Firebase Hosting for frontend
- Environment-based Firebase configuration
- One-command deploy for MVP

---

## 14. Phased Delivery Plan

### Phase 1 – MVP
- Core racing gameplay
- Vehicle selection (car / bike)
- Persona selection (cosmetic)
- Firebase authentication
- Save and retrieve scores
- Single track

### Phase 2 – Engagement
- Leaderboard UI
- Additional personas
- Sound effects
- UI polish

### Phase 3 – Advanced
- Persona abilities
- Vehicle stat differentiation
- Multiplayer exploration
- Advanced validation

---

## 15. Risks & Mitigations

| Risk | Mitigation |
|----|----|
| Feature creep | Persona effects deferred |
| Performance issues | Phaser-only game loop |
| Cheating | Cloud Function validation |
| Balancing complexity | Cosmetic-only Phase 1 |

---

## 16. Open Questions

- Should personas affect gameplay later?
- Unlockable personas or free selection?
- Mobile control scheme?
- Guest mode before login?

---

## 17. Appendix

- Persona artwork licensing TBD
- Sound and music sourcing TBD
- Analytics and telemetry TBD

---