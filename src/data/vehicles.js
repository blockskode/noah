import carStandard from "../assets/vehicles/car_standard.svg";
import carSport from "../assets/vehicles/car_sport.svg";
import bikeStandard from "../assets/vehicles/bike_standard.svg";
import bikeSport from "../assets/vehicles/bike_sport.svg";

export const vehicles = [
  {
    id: "standard_car",
    name: "Standard Car",
    category: "car",
    sprite: carStandard,
    tagline: "Balanced street racer",
    accent: "#0ea5e9",
    accent2: "#bae6fd",
    stats: {
      max_speed: 1,
      acceleration: 1,
      handling: 1
    },
    handling_profile: "balanced"
  },
  {
    id: "sport_car",
    name: "Sport Car",
    category: "car",
    sprite: carSport,
    tagline: "Track-day rocket",
    accent: "#f43f5e",
    accent2: "#ffe4e6",
    stats: {
      max_speed: 1,
      acceleration: 1,
      handling: 1
    },
    handling_profile: "fast"
  },
  {
    id: "standard_bike",
    name: "Standard Bike",
    category: "bike",
    sprite: bikeStandard,
    tagline: "Lean, mean, clean",
    accent: "#22c55e",
    accent2: "#dcfce7",
    stats: {
      max_speed: 1,
      acceleration: 1,
      handling: 1
    },
    handling_profile: "agile"
  },
  {
    id: "sport_bike",
    name: "Sport Bike",
    category: "bike",
    sprite: bikeSport,
    tagline: "Apex slicer",
    accent: "#f59e0b",
    accent2: "#fef3c7",
    stats: {
      max_speed: 1,
      acceleration: 1,
      handling: 1
    },
    handling_profile: "agile_fast"
  }
];
