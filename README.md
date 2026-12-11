# Windward

**[Play Windward in your browser](https://windward-three.vercel.app)**

An original third-person exploration game in Three.js. Cross Sunveil Valley on foot, ride the wind above the aqueducts, and find five shrines in any order. Fly or walk close to a golden beacon to wake its shrine. Each one creates a rising current. After the fifth, hold glide and angle the view up or down to climb or descend freely.

[![The traveler overlooking the river and aqueducts of Sunveil Valley](docs/sunveil-valley.png)](https://windward-three.vercel.app)

## Play

After running `npm run build`, open `dist/index.html` in a browser with WebGL 2 and hardware acceleration. This single file includes the sky, fonts, game and generated audio. Sound starts on your first interaction.

| Action | Desktop |
| --- | --- |
| Move | W A S D |
| Look | Drag with the mouse, or use left and right arrows |
| Look up or down | Drag vertically or use Page Up and Page Down |
| Sprint | Hold Shift |
| Jump or glide | Tap or hold Space |
| Reveal the nearest sleeping shrine and get a midair lift | E |
| Pause and see controls | Esc or P |
| Hide the interface for screenshots | H |
| Fullscreen | F |
| Toggle sound | M |

On a touchscreen, use the left stick and drag the view with your other thumb. Hold the wings to glide or tap the diamond to call the wind.

The game remembers awakened shrines and the sound setting in browser storage when available. It begins on the ridge each time. **Return to ridge** keeps discoveries. **New journey** clears them after confirmation.

## Develop

Use Node.js 22.12 or newer and npm. Run `npm ci`, then `npm run dev`. Run `npm test` to check the movement, progression and collision model. `npm run build` produces the portable HTML file.

The river and elevation field live in `src/land.js`. Terrain tiles and water reflections are in `src/world.js`. The surrounding range uses a continuous height field and baked sunlight in `src/relief.js`, with snow, mist and drifting clouds in `src/mountains.js`. The trees combine a brush atlas drawn at startup in `src/foliage.js`, forked deciduous trees in `src/groves.js`, and instanced close-up branches in `src/firs.js`. See `src/assets/sky-source.txt` for the image prompt. The character and its cloth are built in `src/traveler.js`. Physics and progression are in `src/journey.js`.

For browser testing, `window.render_game_to_text()` returns JSON with coordinates, controls and shrine state. `window.advanceTime(milliseconds)` steps the simulation and renders the result.
