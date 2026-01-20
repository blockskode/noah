# Persona & Vehicle Configuration
## Browser-Based Mario-Style Racing Game

This document defines the data-driven configuration for personas (characters) and vehicles.
It is intended to be used directly by the frontend UI and the Phaser game engine.

---

## Purpose

- Define available personas and vehicles
- Enable easy extension without code changes
- Keep gameplay logic and content configuration separate

---

## Persona Configuration

Personas are cosmetic-only in Phase 1.
They do not provide gameplay advantages.

### Persona Attributes
- id: unique identifier
- name: display name
- sprite: sprite asset reference
- theme: visual/personality theme
- abilities: reserved for future use

### Persona List

```json
[
  {
    "id": "tandoki_mario",
    "name": "Tandoki Mario",
    "sprite": "tandoki_mario.png",
    "theme": "classic_playful",
    "abilities": []
  },
  {
    "id": "dd_kong",
    "name": "DD Kong",
    "sprite": "dd_kong.png",
    "theme": "jungle_power",
    "abilities": []
  },
  {
    "id": "dry_bouger",
    "name": "Dry Bouger",
    "sprite": "dry_bouger.png",
    "theme": "dark_skeletal",
    "abilities": []
  },
  {
    "id": "punki_kong",
    "name": "Punki Kong",
    "sprite": "punki_kong.png",
    "theme": "punk_energy",
    "abilities": []
  },
  {
    "id": "turbo_toad",
    "name": "Turbo Toad",
    "sprite": "turbo_toad.png",
    "theme": "lightweight_fast",
    "abilities": []
  },
  {
    "id": "shadow_luigi",
    "name": "Shadow Luigi",
    "sprite": "shadow_luigi.png",
    "theme": "calm_shadow",
    "abilities": []
  },
  {
    "id": "mecha_koopa",
    "name": "Mecha Koopa",
    "sprite": "mecha_koopa.png",
    "theme": "futuristic_mechanical",
    "abilities": []
  }
]
```

---

## Vehicle Configuration

Vehicles are visually and behaviorally distinct.
Stat differences are neutralized in Phase 1.

### Vehicle Attributes
- id: unique identifier
- name: display name
- category: car | bike
- sprite: sprite asset reference
- stats: normalized values
- handling_profile: abstract handling type

### Vehicle List

```json
[
  {
    "id": "standard_car",
    "name": "Standard Car",
    "category": "car",
    "sprite": "car_standard.png",
    "stats": {
      "max_speed": 1.0,
      "acceleration": 1.0,
      "handling": 1.0
    },
    "handling_profile": "balanced"
  },
  {
    "id": "sport_car",
    "name": "Sport Car",
    "category": "car",
    "sprite": "car_sport.png",
    "stats": {
      "max_speed": 1.0,
      "acceleration": 1.0,
      "handling": 1.0
    },
    "handling_profile": "fast"
  },
  {
    "id": "standard_bike",
    "name": "Standard Bike",
    "category": "bike",
    "sprite": "bike_standard.png",
    "stats": {
      "max_speed": 1.0,
      "acceleration": 1.0,
      "handling": 1.0
    },
    "handling_profile": "agile"
  },
  {
    "id": "sport_bike",
    "name": "Sport Bike",
    "category": "bike",
    "sprite": "bike_sport.png",
    "stats": {
      "max_speed": 1.0,
      "acceleration": 1.0,
      "handling": 1.0
    },
    "handling_profile": "agile_fast"
  }
]
```

---

## Design Notes

- All stats are normalized (1.0 baseline)
- Persona abilities are disabled in Phase 1
- Vehicle stats are cosmetic only in Phase 1
- Same config should be consumed by UI and game engine
- New personas and vehicles can be added without code changes

---

End of document.
