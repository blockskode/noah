# Technical Design Document (TDD)
## Browser-Based Mario-Style Racing Game

This document defines the technical design for a browser-based Mario-style racing game.
It is intended to be copied or used directly as a markdown (.md) file.

---

## Purpose

Describe the system architecture, responsibilities, data flow, and constraints for the game.
This document avoids task breakdowns and focuses purely on design and structure.

---

## Technology Stack

Frontend:
- React (UI, routing, authentication state)
- Phaser.js (game engine, rendering, physics)
- HTML5 Canvas

Backend / Platform:
- Firebase Authentication
- Firestore Database
- Firebase Hosting
- Firebase Cloud Functions (optional)

---

## High-Level Architecture

Browser:
- React Application
- Phaser Game Canvas
- Firebase SDK

Firebase:
- Authentication
- Firestore
- Cloud Functions (optional)
- Hosting (CDN)

---

## Frontend Responsibilities

React:
- Login and authentication UI
- Persona selection
- Vehicle selection (car or bike)
- Leaderboard UI
- Passing configuration to Phaser
- Persisting profile data

React must not:
- Run the game loop
- Handle per-frame updates
- Manage physics or rendering

Phaser:
- Game loop
- Input handling
- Physics and collision detection
- Rendering sprites and track
- Score and lap-time calculation
- Emitting game results

---

## Game Flow

1. User logs in
2. User selects persona and vehicle
3. Game starts in Phaser
4. Race is completed
5. Score is calculated
6. Score is saved
7. Leaderboard is updated

---

## Persona System

Personas are cosmetic in Phase 1.

Each persona includes:
- id
- name
- sprite
- theme

Example personas:
- Tandoki Mario
- DD Kong
- Dry Bouger
- Punki Kong
- Turbo Toad
- Shadow Luigi
- Mecha Koopa

---

## Vehicle System

Vehicles:
- Car
- Bike

Phase 1:
- Visual differences only
- No stat advantages

Future:
- Speed, handling, acceleration

---

## Data Model

Users:
- uid
- email
- created_at

Profiles:
- user_id
- selected_persona
- selected_vehicle
- updated_at

Scores:
- user_id
- track_id
- persona
- vehicle
- score
- lap_time
- created_at

---

## Security

- Firebase Authentication required
- Users can only write their own data
- Scores may be validated server-side

---

## Performance

- Client-side gameplay
- Minimal network calls
- Preloaded assets
- Stable 60 FPS target

---

## Constraints

- Browser-only
- Single-player MVP
- No multiplayer
- No native mobile apps

---

End of document.
