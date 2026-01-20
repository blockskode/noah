# Game Design Rules
## Browser-Based Mario-Style Racing Game

This document defines the core game design principles, gameplay rules, and balancing guidelines.
It is intended to guide implementation while keeping the game fun, fair, and extensible.

---

## 1. Core Design Philosophy

- Easy to learn, hard to master
- Short, replayable racing sessions
- Skill-based outcomes
- Cosmetic customization without unfair advantages
- Clear separation between fun mechanics and technical complexity

---

## 2. Session Design

- Average race duration: 1–3 minutes
- Single track per session (Phase 1)
- Instant restart available
- Minimal downtime between races

---

## 3. Controls & Movement

### Controls
- Keyboard input only (Phase 1)
- Supported keys:
  - Arrow keys or WASD for movement
  - Optional key for restart

### Movement Rules
- Acceleration increases speed gradually
- Turning effectiveness decreases at higher speed
- Deceleration occurs naturally when input stops
- Reverse movement allowed at reduced speed

---

## 4. Collision Rules

- Track boundaries are solid
- Collisions reduce speed but do not end the race
- No damage system in Phase 1
- Collision penalties must feel forgiving, not punishing

---

## 5. Track Design Rules

- Closed-loop circuits
- Clear visual boundaries
- No random obstacles in Phase 1
- Track layout must favor readability over complexity
- One clear racing line per track

---

## 6. Scoring System

### Primary Scoring
- Score is primarily based on lap time
- Faster completion results in higher score

### Optional Bonuses (Phase 1 – Optional)
- Clean lap (no collisions)
- Fast start bonus

### Persistence Rules
- Best score per user per track is saved
- Scores are immutable once written

---

## 7. Persona Rules

### Phase 1
- Personas are cosmetic only
- No gameplay advantages
- Visual differentiation only

### Future Phases
- Abilities must be subtle
- No persona should dominate leaderboard rankings
- Abilities must introduce trade-offs

---

## 8. Vehicle Rules

### Phase 1
- Cars and bikes differ visually and in feel
- Stats are equalized
- No vehicle has a competitive advantage

### Future Phases
- Vehicles may differ in:
  - Acceleration
  - Top speed
  - Handling
- Differences must be balanced and fair

---

## 9. Fairness & Integrity

- Game logic runs client-side
- Scores may be validated server-side
- Rate limiting for score submissions
- No pay-to-win mechanics

---

## 10. Progression Rules (Future)

- Personas and vehicles may be unlockable
- Unlocks must not affect competitiveness
- Progression should reward skill and playtime

---

## 11. User Experience Rules

- Maximum two clicks from login to race start
- Selection screens must be visual and fast
- Immediate feedback on race completion
- Clear indication of personal best scores

---

## 12. Out of Scope

- Multiplayer balancing
- Competitive ranking systems
- Monetization mechanics
- Loot boxes or gambling-like systems

---

End of document.
