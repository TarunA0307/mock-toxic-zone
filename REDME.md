# Toxic Zone

- **Game ID:** G0165
- **Title:** Toxic Zone
- **Category:** Survival
- **Difficulty:** Easy

## Objective

Cross 5 contaminated sectors before your respirator filter fails or the sector countdown timer reaches zero. Avoid toxic zones, drifting purple gas clouds, active floor vents, and patrolling leaking barrels. Collect blue filter canisters (`+35%` filter, `+100` score) to sustain your air supply, and reach the green extraction airlock. In Level 5, collect the golden Access Card first to unlock the exit airlock.

## Controls

- **Move:** `WASD` or `Arrow Keys`
- **Careful Walk (50% speed):** Hold `Shift`
- **Pause / Resume:** `P` or `Escape` (also auto-pauses when the browser loses focus)
- **Restart Current Level:** `R` (or click `RESTART` in the HUD)
- **Mute / Unmute Audio:** `M`
- **Menu & Overlay Buttons:** Left Mouse Click (or `Space` / `Enter` on overlays)

## Levels

1. **Tutorial Chamber (90s):** A structured training chamber with two small static green toxic pools, two filter canisters, and step-by-step action hints for movement, careful walking, toxic exposure, canister collection, and extraction.
2. **Crosswind Yard (90s):** Combines static green toxic zones with three drifting purple gas clouds (`20%/s` drain) sweeping horizontally and vertically across the main routes, plus three canisters and two clean-air safe pockets for timing crossings.
3. **Vent Corridor (90s):** Features concrete walls forming narrow lanes and five staggered floor vents that cycle ON for `3s` and OFF for `2.5s` (flashing orange `1s` before activating), with three canisters and a safe starting pocket.
4. **Barrel Warehouse (100s):** Adds four patrolling leaking barrels (`-15%` filter, safe knockback, and `1s` blinking protection) alongside two static toxic zones and four canisters.
5. **Core Reactor (120s):** Combines static toxic zones, drifting purple clouds, timed floor vents, and patrolling barrels. The exit airlock starts locked (`NEED ACCESS CARD`) until you retrieve the Access Card from the far corner, supported by five canisters and two clean safe pockets.

## How to Run

1. Open `index.html` directly in any modern web browser, **or**
2. Serve the folder with any static HTTP server (for example `python -m http.server` or `npx serve .`) and open the served URL.
3. Click anywhere on the canvas to unlock Web Audio API sound effects and press **START** to begin.
