Step 15 of 15 DONE: trailer.mp4 is finished (1080p, 60 fps, 25 s, with sound) and passes every check. It is in the project folder (243 MB, kept off GitHub: over the 100 MB file limit).

# PROGRESS

## Where things stand
- Step 1 (setup): DONE 2026-12-19.
- Step 2 (Jack's two steps): DONE 2026-12-19.
  - Sketchfab token: DONE. `node tools/sketchfab-token-check.js` signs in OK (32-character token; prints only the account name, never the token). `.env` stays git-ignored.
  - GPU: DONE. Before Jack's setting, Chrome used `ANGLE (Intel, Intel(R) Arc(TM) Graphics ... D3D11)`. After it: `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Laptop GPU (0x00002860) Direct3D11 ...)`, checked with `node tools/gpu-check.js` (exit 0 = NVIDIA). Windows sleep set to Never on power; Claude app "Keep computer awake" on.
- Step 3 (assets): DONE 2026-12-19. Jack's picks: rifle 1, drone 1 (Buster Drone), crane 1, radar 3, container 3, uplink 1, music 3. Everything downloaded, pool check PASS, all credited.
- Step 4 (build): DONE 2026-12-20. M1 gray box, M2 look pass, M3 feel pass and M4 speed + bug pass all done and tested (flow, pause, bob and stress tests PASS; Jack played and checked the sound and feel).
- Step 5 (run it): DONE 2026-12-20. Vite serves the game, Chrome runs it on the RTX 4070, no console errors.
- Step 6 (test script): DONE 2026-12-20. `?autotest=1` mode with 6 camera spots and a walk-and-shoot route; `npm run shots` writes screenshots and a report to `shots/`.
- Step 7 (robot play): DONE 2026-12-20. `npm run shots` ran clean except one known FAIL (a drone flies through the uplink building); shots ready for step 8.
- Step 8 (check): DONE 2026-12-20. Shot-checker round 1: VERDICT FIX, 3 MAJOR problems, all confirmed by me; added to the step 9 list below.
- Step 9 (fix): round 1 DONE 2026-12-20. All 5 items below fixed and tested; robot run round 2 passes every check. Before/after pictures sent to Jack.
- Steps 7-9 polish loop: 5 rounds DONE 2026-12-20. Rounds 4 and 5 both shot-checker PASS (2 in a row), loop ended.
- Step 10 (polish or trailer?): DONE 2026-12-20. Jack chose the trailer.
- Steps 11-15 (trailer): DONE 2026-12-20. `trailer.mp4` (25 s, 1080p, 60 fps, with sound) passes every picture and sound check. Local only (243 MB, over GitHub's 100 MB limit); all the code that makes it is pushed.
- Nothing left to do. Optional: a small phone copy, and the shot-checker's minor notes in the step 14 log.

## To fix in step 9 (all before any trailer work): all 5 FIXED in round 1, see the log
1. Drone flies through the uplink building (found by the robot in step 6/7; `npm run shots` FAIL).
2. Jack (2026-12-20, voice): walking UP the stairs feels very glitchy. Walking on the deck or on the walkway is fine. Likely cause: each stair step lifts the camera 0.3 m in one frame (the player snaps up a step), so the view jerks 8 times on the way up. Plan: smooth the camera height over a short time when stepping up, and check it with a stair test that measures the camera's height jumps per frame.
3. Jack (2026-12-20, voice): the whole screen is too foggy and too rainy; it makes it feel glitchy. He wants to see further and smoother, with the lights reading better. Plan: thinner fog, fewer and fainter rain streaks, less mist, while keeping the blue-dusk mood (plan section 2 asks for thick fog that hides the far end, so dial it down rather than remove it). Show Jack before/after screenshots. The shot-checker flagged the same thing in round 1 (MAJOR 3: rain too heavy, streaks over the HUD; suggests half the streaks, shorter, opacity 0.25 to 0.35, none in the first 1 to 2 m, a little less haze, keep the distance fog).
4. Shot-checker round 1, MAJOR 1: drones don't match plan section 2. Rotor rings are flat pale cream with black blades and no orange glow; bodies read dark maroon/brown, not red (`02_walkway`, `03_firing_drone`, `05_hud_combat`). Fix: orange glow on the rotor rings strong enough for bloom, a clearer red body.
5. Shot-checker round 1, MAJOR 2: muzzle flash far too big. It covers the lower-right quarter, hides the rifle and its cyan glow, floods nearby surfaces orange and tints the sky (`03`, `05`). Fix: smaller flash sprite, a weaker, shorter-range flash light, fade within 1 to 2 frames.

## To fix after round 3 (Jack, 2026-12-20, voice: "We can do it after round three"): both FIXED in round 4, see the log
1. Wetter floor: more puddles and a glossier wet deck, done without ray tracing (darker, shinier deck, puddles with ripples, cheap reflections), keeping the frame rate.
2. The sea flashes oddly when walking DOWN the east stairs while facing the sea (up the stairs and on the walkway look fine).

## Step list (15 steps, plan section 0)
On-screen list note: the app's task list holds at most 12 items, so steps 12 to 15 (trailer) share one item until step 12 starts, then the list shifts to show them one per item. All 15 steps are tracked here.

| Step | What | Status |
|---|---|---|
| 1 | Setup | done |
| 2 | Jack's two steps | done |
| 3 | Get the assets | done |
| 4 | Build the game (M1 to M4) | done |
| 5 | Run it | done |
| 6 | Write the test script | done |
| 7 | Robot play | done (5 rounds; rounds 2 to 5 all PASS) |
| 8 | Check (shot-checker) | done (round 1: FIX, rounds 2 to 5: PASS) |
| 9 | Fix | done (fixes in rounds 1 to 5; loop ended after 2 PASS in a row) |
| 10 | Stop and ask | done: Jack chose "Keep polishing", then the trailer (2026-12-20) |
| 11 | Jack's go-ahead | done (2026-12-20) |
| 12 | Render frames | done (1,500 frames; 900 to 1499 re-rendered after fixes) |
| 13 | Build the soundtrack file | done |
| 14 | Stitch the picture and check it | done (checks A and B pass; shot-checker check C: FIX, then PASS) |
| 15 | Add the sound and check it | done (26 of 26 sound checks pass) |

## Log

### 2026-12-19, step 1: setup
- Already installed, nothing to install: Node v26.13.0, npm 11.20.0, FFmpeg 9.1 (gyan.dev full build, with ffprobe), git 2.56, Chrome, GitHub CLI (signed in as Jackdu001).
- Project made by hand (not `npm create vite`, which refuses a non-empty folder without prompting): `package.json`, `index.html`, `src/main.js` (spinning-box placeholder that logs the GPU), `src/style.css`.
- Packages: three 0.187, dev: vite 8.4, playwright 1.66 (uses installed Chrome, no browser download), @gltf-transform/cli 4.5. `npm audit` reports 4 moderate issues in dev-only tools; left alone (only run locally, `audit fix --force` could break them).
- `npx vite build` works.
- Subagent file `.claude/agents/shot-checker.md` written with the exact content from plan 6.2b. It was written mid-session, so this session can't call it by name: in step 8 this session runs a general-purpose subagent with the file's body as its prompt. From the next session on, call `shot-checker` by name.
- GitHub: public repo https://github.com/Jackdu001/seawall-fps. Commits signed with the GitHub stand-in email. Push after every step.
- Token safety: `.gitignore` blocks `.env`; hooks in `.githooks/` (git `core.hooksPath`) refuse any commit or push that holds a `.env` file or the token's value. Tested with a fake token in a throwaway repo: all leak attempts blocked, clean push works.
- Folders: `public/models`, `public/textures`, `public/hdri`, `audio/pool`, `audio/music`, `tools`, `trailer`.
- `tools/gpu-check.js`: opens the page in headed Chrome with the plan's flags and prints the WebGL renderer.
### 2026-12-19, step 3: picks page
- `tools/sketchfab-search.js` searches Sketchfab (no token needed for search). Licence filter: the search API gives only a label, so it keeps exactly "CC Attribution" and "CC0 ..." (skips NonCommercial, NoDerivs, ShareAlike, Editorial). First run filtered everything out because it read a field that doesn't exist; fixed.
- 20 queries run. Shortlist: 3 options per model, all CC BY 4.0, all under 50k triangles. Skipped models copied from famous games or films (e.g. a DOOM plasma rifle, a Rainbow Six drone, a Halo base).
- Music from OpenGameArt: Heart of Machine (Alexandr Zhelanov, CC BY 3.0, 3:52), Cinematic Trailer Music (tcarisland, CC BY 4.0, 1:21), Generic trailer music (Emma_MA, CC0, 2:44). Skipped two ISAo tracks with no clear CC licence.
- `tools/make-picks.js` writes `picks.html` + `picks.json`. Checked in real Chrome: all 18 thumbnails load, all 3 tracks reachable (HTTP 200).

### 2026-12-19, step 3: downloads
- Jack's picks (confirmed on the voice call): rifle 1 "Sci-fi rifle M13-Gaus", drone 1 "Buster Drone", crane 1 "Port crane Sokol", radar 3 "Satellite Comms", container 3 "Shipping Container" (Egor Gulyushkin; has a company-style logo to paint over with our own stencil codes), uplink 1 "Sci-fi Bunker", music 3 "Generic trailer music" (Emma_MA, CC0).
- Models via `tools/sketchfab-download.js` (glb, all under 20 MB, no compression needed): rifle 4.0, drone 15.2, crane 15.0, radar 2.3, container 7.9, uplink 13.2 MB. Filler props (my choice): crate "Sci-fi cargo crate" (andreas9343), ammo_box (ul1tka), barrier "Concrete Barrier" (neverfollow81). Railings will be built in code from steel tubes.
- Poly Haven (CC0, 2k): HDRI qwantani_dusk_2_puresky (sky only, no land: suits a sea scene; will be tinted steel-blue in code). Textures: concrete_floor_worn_001, concrete_wall_008, painted_metal_shutter, rusty_metal_02, metal_plate, asphalt_02, metal_grate_rusty (diff, nor_gl, rough, ao each).
- Music: `audio/music/launch.wav`, 161 s after trimming 3 s of leading silence, 48 kHz stereo.
- Sound pool: kenney.nl hides its zip links behind a script, so the same Kenney packs were taken from OpenGameArt (Kenney's own uploads). `tools/oga-search.js` (note: the site ignores the search unless items_per_page is 24). `tools/build-pool.js` builds 46 files in 12 categories (+ drone_shot): 2 to 4 variants each, ambience loop 61.5 s (rain + wind + 8 sea waves). `tools/check-pool.js`: PASS (all 48 kHz, stereo, s16, non-silent).
- Gotcha for step 13 (mix.js): FFmpeg `alimiter` re-raises its output to 0 dBFS by default. Use `alimiter=limit=0.89:level=0`, or the "no clipping" check will fail. Seen here: ambience peak 0.0 dB before the fix, -1.0 dB after.
- shell_tink sources already peak at 0 dB (clipped in the original); play them quietly in game.

### 2026-12-19, step 4: M1 gray box
- Code in `src/`: `config.js` (all tuning), `rng.js` (mulberry32, `?seed=`, default 7), `level.js` (dock 60 x 120 m, 12 containers incl. stacks, crates, barriers, raised east walkway with stairs and railings, UPLINK building with a 6 m sliding door, gray-box cranes and radar masts; every solid = an axis-aligned Box3 collider), `player.js` (cylinder vs boxes, step-up 0.45 m, ceiling check, footstep callback with surface kind), `drones.js` (hover points 10 to 24 m from the player, strafe, line-of-sight check, bolts as projectiles, sphere hit test), `weapon.js` (hitscan vs drone spheres + boxes, 30-round mag, 0.11 s per shot, auto-reload), `hud.js` (HUD corners, crosshair, hit marker, damage vignette, start/win/lose/paused screens, caption, F3 debug), `game.js` (wave1 4 drones -> reach door -> wave2 3+2 drones, 60 s defend -> win; 0 health -> lose), `main.js` (renderer: ACES, sRGB, pixel ratio 1, PCF soft shadows; input with pointer lock; `step(dt)` advances everything by a fixed dt, exposed as `window.__game.step`).
- Checks: `node tools/smoke.js` (screenshot, GPU = RTX 4070, no errors after adding an empty favicon), `node tools/flow-test.js`: wave 1 cleared (4 kills) -> reach -> wave 2 at the door -> win after exactly 60 s (9 kills), door opens; standing still -> lose at 12 s; container blocks the player; stairs lead onto the walkway; no console errors.
- Note: sound files live in `audio/pool/` (plan path), outside `public/`. Vite dev serves them fine; a production build would need a copy step. `npm run dev` is the way to play, so left as is.

### 2026-12-19, step 4: M2 look pass
- New code: `assets.js` (loads all models, PBR sets, HDRI; ~2.3 s), `env.js` (HDRI sky dome tinted steel-blue and faded into the fog colour, PMREM env map from the same sky, FogExp2 0.0145, sea with two scrolling copies of a generated tileable normal map, 9000 rain streaks moved in the vertex shader, 22 mist sprites, 5 floodlights with additive light-shaft cones, 5 warm work lamps, blinking red beacons, wet-deck puddle shader), `decals.js` (canvas stencil codes with bridges and wear; paint patches over the container logo), `props.js` (bounding-box fit of each model into its collider box, cranes/radars on concrete platforms over the sea, bunker model behind the uplink building, drone recolour), `viewmodel.js` (rifle in its own scene and depth pass, sway/kick/look-lag), `post.js` (bloom, OutputPass, SMAA, vignette + grain).
- Shadows: the moon and one floodlight (2 shadow lights, plan limit). three.js r187 removed PCFSoftShadowMap, so PCFShadowMap is used.
- Model notes: the Buster Drone has 2 big fans, not 4 ring rotors; the fan housings glow orange so they read as the plan's ring rotors (Jack picked this model). The uplink "Sci-fi Bunker" model is a long concrete section, so it frames the code-built UPLINK building from behind instead of being the building. The rifle's cyan glow is its own emissive parts plus a small added cell.
- Fixed while checking: a bounding-box bug in `props.js` (a shared temp box) that off-centred some models.
- Checks: `node tools/look.js <dir>` screenshots 7 spots: no console errors, 7 to 9 ms per frame at 1920x1080 on the RTX 4070 (about 1,200 draw calls, 1.1 M triangles). Flow test: all PASS.

- Plan concern noted for later: step 14 check B (SSIM >= 0.97 per frame) may fail on grainy frames from yuv420p/CRF 18 even when frames are in order. If so, try CRF 14 to 16 before treating it as a real fault.

### 2026-12-19/20, step 4: M3 feel pass (DONE 2026-12-20)
- `src/audio.js` and `src/fx.js` used by `main.js`: tracer, muzzle flash (sprite + lights), ejected heat shells, impact sparks + scorch decals + impact sounds, drone hit sparks + clang, kill = explosion (fire, smoke, sparks, debris, light) + death whine + explosion sound, killed drones fall as smoking wrecks (`drones.js` `updateWrecks`), footsteps by surface, reload sound, drone shot sounds, 3 rotor-hum loops, ambience loop. Audio starts on the play click.
- Jack's hand test (2026-12-20): ambience, rifle, reload, shell tink, drone hum, drone shots, hit clang, footsteps all good. He found 4 problems, all fixed and re-checked by him:
  - Containers were see-through: the model file marks its materials as see-through (glTF BLEND), and three.js then stops them hiding what is behind. `props.js` `makeSolid()` makes them solid with alpha as a cut-out (also a crane "Decor" part).
  - Container logo: it is a see-through sticker layer in the model, also on the ends, so decal patches could not hide it. `tools/scrub-container-logo.js` makes the logo areas fully see-through in the model's texture (done once, file marked so a re-run does nothing). Credited in CREDITS.md. Gotcha: editing that texture in a browser canvas wipes the colour of see-through pixels, so it is done with sharp in Node.
  - Explosion too quiet: it faded too much with distance (drones die 10 to 24 m away). Explosions now fade far less, are louder, and have a deeper slowed-down second layer.
  - Head bob too fast (5.5 swings a second, out of step with the footsteps): now one dip per footstep, 2.5 a second at walking pace. `tools/bob-test.js` measures it.
  - Paint patches behind the container codes looked like stickers: now smaller and half see-through.
- Checks: `node tools/look.js` (no console errors, about 7 to 9 ms per frame on the RTX 4070), `node tools/flow-test.js` all PASS.

### 2026-12-20, step 4: M4 speed + bug pass (DONE)
- Bugs fixed:
  - Drone hum kept playing while paused: now fades out on pause and returns on resume. Effects (sparks, smoke) also freeze while paused.
  - Clicking "resume" within about a second of Esc: Chrome refuses to capture the mouse then, and the game used to unpause with no mouse control. Now it stays on the pause screen (`pointerlockerror`), and the refusal no longer logs a console error.
  - Negative time step: after a long pause (e.g. loading), Chrome can give the first frame a timestamp from before the last one; a negative step ran timers backwards and left the muzzle-flash and explosion lights stuck on (orange glare at the start). The step is now clamped to 0 to 0.05 s.
- Speed (stutter) fixes:
  - Effects made and threw away a new material per shot / puff, which also threw away the compiled shader, so the next shot recompiled it (a hitch on every shot). Tracers, smoke/fire puffs, scorch marks and debris now reuse objects made once.
  - Warm-up at load ("Getting ready..." on the start screen): every texture is uploaded and every shader compiled and drawn once before play. Before, the old build showed "Click to play" at 1.7 s but then froze about 5.5 s compiling; now it is ready and smooth at about 9 s.
- New checks: `tools/pause-test.js` (click play, Esc, hum fades, clock stops, resume), `tools/stress-test.js` (frame times at the busiest moments: whole dock in view, non-stop firing, 4 explosions at once, sea view).
- Results on the RTX 4070 at 1920x1080: average 6.6 to 7.3 ms per frame, 95th percentile 8.3 to 10.8 ms, first shot 7.8 ms (was 23), first explosion 8.9 ms (60 fps needs under 16.7). Before M4: 95th percentile 18 to 26 ms, worst frames up to 52 ms.
- Not explained (not sure): in about 4 of 16 stress runs one scene suddenly ran 10x slower across the board (95th percentile 100 to 167 ms); the same scenes run at about 7 ms in all other runs, and nvidia-smi showed nothing else heavy afterwards. Likely outside contention (e.g. the game also open in Jack's Chrome tab at the same time), but not proven. Watch the frame times in step 7's robot runs.

### 2026-12-20, step 5: run it (DONE)
- Vite dev server on port 5173 serves the game (`npm run dev`). Opened in headed Chrome with the plan's flags: ready ("Click to play") about 9 s after opening, warm-up 5.0 s, 71 shader programs compiled, no console errors.
- GPU: `node tools/gpu-check.js` -> `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Laptop GPU ... D3D11)`, OK. Fixed the tool first: it waited for `window.__gpu`, the step-1 placeholder's name; the game reports `window.__game.gpu`, so the old check timed out.
- Idle on the start screen: 852 draw calls, 0.7 M triangles, average 5.0 ms per frame, 95th percentile 8.4 ms.
- `node tools/smoke.js`: walk + fire 3 s, then aim at a drone: state wave1, health 100, rifle reloading, no console errors; screenshot shows rain, dock, containers with our codes, crane, HUD and rifle.
- `npx vite build` works (one 775 kB script file; Vite warns it is over 500 kB, harmless for a local game).

### 2026-12-20, step 6: write the test script (DONE)
- `src/autotest.js` (used only with `?autotest=1`; no start screen, no pointer lock):
  - 6 camera spots copying the reference framings: `01_dock_overview` (top of the east stairs, across the dock to the cranes in fog), `02_walkway` (along the walkway and railings), `03_firing_drone` (shooting a drone 7 m away), `04_drone_explosion` (the kill shot, captured mid-blast), `05_hud_combat` (3 drones in view, health 64, ammo 17, damage edge), `06_uplink_door` (door sliding open, "Defend the uplink", timer). Each spot: reset with seed 7, let the scene run 1 s, fire once, wait 1 s, capture. The 3 action spots capture sooner (2 frames after the shot; 14 frames for the explosion) so the shot or blast is still on screen. Time is stepped by hand here, so captures land on the same moment every run.
  - Walk-and-shoot route on the real frame loop: 14 waypoints from the start, up the east stairs, along the walkway and back, through the container lanes, to the uplink door; shoots drones in sight; waits for wave 1 to clear; defends at the door 25 s (the full 60 s and the win are in `tools/flow-test.js`). Health kept at 35 or more so the route finishes; damage is still counted.
  - It logs: stuck spots (no progress in 2.5 s), the player inside a solid box, off the map, drone shots and hits on the player, robot hits and kills, drones inside solid boxes or below 2 m, every frame time, and any errors.
- `src/drones.js`: drones can be pinned in place (`d.pinned`) for the camera spots; never set in normal play.
- `tools/shots.js` = `npm run shots`: headed Chrome with the plan's flags, 1920x1080, `?autotest=1`; deletes the old `shots/` files, saves the 6 PNGs, `report.md` (checks, frame times, walk log), `errors.log`, `report.json`. Exit code 0 only if every check passes. `shots/` stays local (git-ignored).
- Dry runs (2): load 9.2 s on the RTX 4070, no console errors, route walked to the end (14 of 14 waypoints, never stuck, never inside a box), wave 1 cleared, wave 2 started, 9 kills, 27 hits from 28 shots. Frame times on the route: average 6.6 and 8.3 ms, 95% 8.5 and 12.6 ms, worst 58 ms (2 to 4 frames over 33 ms per run).
- Test bugs fixed during the dry run: the "inside a box" check flagged the player stepping up the stairs (a step edge is meant to be touched; now boxes no taller than a step are skipped); smoke from the explosion spot drifted into the next shot (spots now let old effects burn out).
- Real problem the robot found (for step 9, not fixed yet): a wave-2 drone flew through the uplink building (inside `uplink_lintel` at 34.4 s). Drones don't collide with anything; the wave-2 spawn behind the building (0, 16, -135) sends them through it. `npm run shots` reports it as a FAIL.

### 2026-12-20, step 7: robot play (DONE)
- `npm run shots` (round 1, 2026-12-20 06:30 UTC): loaded in 8.9 s on the RTX 4070; 6 screenshots `shots/01_dock_overview.png` to `06_uplink_door.png`; `errors.log`: none.
- Checks: 13 of 14 PASS. FAIL: drones never inside a solid box (drone 4 in `uplink_lintel` at 34.4 s), the known step 9 problem.
- Walk: all 14 waypoints in 56.6 s, never stuck, never inside a box, wave 1 cleared at 8.4 s, wave 2 at 31.3 s, 9 kills (27 hits from 28 shots), drones fired 4 shots (1 hit, 7 damage). The same seed gives the same walk every run.
- Frame times on the route (8,127 frames): average 6.94 ms, median 8.3, 95% 8.7, 99% 12.6, worst 20.9; 8 frames over 16.7 ms, none over 33.3. The unexplained 10x slowdown from M4 did not show up (GPU was at 31% from something else just before the run, so not sure it is gone for good).
- My own look at the shots: dusk blue, fog, rain, cranes, wet deck, stencil codes, HUD and rifle glow all present. Left for the shot-checker to judge with fresh eyes (step 8); not changed here.

### 2026-12-20, step 8: check (DONE)
- Shot-checker (called by name) reviewed round 1 (`shots/01` to `06`, `report.md`, `errors.log`). VERDICT: FIX.
  - ERRORS: no console errors. Frame times average 6.94 ms, 95% 8.7 ms; it notes 8 spike frames over 16.7 ms (worst 20.9). Plan 7.2's rule is the average, which passes, so I treat the spikes as watch-only. Also the known drone-in-`uplink_lintel` FAIL.
  - MAJOR 1: drones not red with glowing orange rotors (cream rotor rings, dark maroon body). MAJOR 2: muzzle flash far too big, hides the rifle. MAJOR 3: rain too heavy plus thick haze; noisy, not moody (same as Jack's note).
  - MINOR: the uplink door opening barely reads (`06`); dark oval blobs on the lit deck in front of the door (`06`); the deck stencil "N-04" looks doubled or smeared (`05`, `04`); the crane behind the top-left HUD text lowers its contrast; the rifle reads mostly dark blue with little orange-red armour.
  - Worst two by its ranking: `05_hud_combat.png`, `03_firing_drone.png`.
- My check (plan 7.2): opened `05` and `03` myself. I agree with all 3 MAJOR: the rotors are cream/beige with black fan blades and no glow; the flash covers the lower-right quarter and the rifle; the rain streaks run over everything. (In `03` the near drone looks white because the shot just hit it; that is the hit flash, as planned.) MINOR items are logged, not fixed unless cheap (plan: MINOR alone never keeps the loop going).

### 2026-12-20, step 9: fix, round 1 (DONE)
- Before pictures: round-1 shots copied to `shots_before/` (git-ignored) before anything changed. New quick tool `node tools/spots.js <dir> [spot ...]` takes just the camera spots (no walk) for checking a change.
- Each fix got a test that FAILS on the old code first, then PASSES on the fix:
  1. Drone through the uplink building. `src/drones.js`: drones look 0.9 s ahead; if a solid box is in the way they climb over it (or slide sideways past very tall thin things like crane legs), and if one ever gets within 1 m of a box it is pushed back out (sideways or up, never down through a roof). Hover points inside or under a box are lifted above its roof. New `node tools/drone-path-test.js`: 14 drones from every spawn point, player at 4 places incl. the door, 2 seeds. Old code: FAIL (32,386 drone-frames inside a box, first one inside `uplink_right` after 2.6 s). New: PASS (0; drones now fly over the roof). The robot's own check in `npm run shots` is now stricter too (drone body, not just its centre point).
  2. Glitchy stairs (Jack). `src/player.js`: each 0.3 m stair step used to lift the camera in one frame. Now the camera keeps its height for that frame and eases up over about 0.1 to 0.2 s (`eyeLag`), going up and down. New `node tools/stair-test.js` (walk up, sprint up, walk up at 144 Hz, walk down; limit: the camera never moves faster than 7 m/s in one frame). Old: FAIL (18 m/s at 60 Hz, 43 m/s at 144 Hz). New: PASS (4.6 walk, 6.4 sprint, 4.8 at 144 Hz, 4.6 down).
  3. Too foggy and rainy (Jack + shot-checker). `src/env.js`: fog 0.0145 -> 0.011 (the far end still fades out); rain streaks 9000 -> 4200, shorter (0.55 -> 0.38 m), fainter (0.32 -> 0.2), none within 2 m of the eye; mist sprites about half as strong. Before/after pictures (`shots_quick/compare_*.png`) sent to Jack.
  4. Drones not red, rotors not glowing (shot-checker MAJOR 1). `src/props.js`: fan housings lost the cream texture and became deep orange with a glow; a thin over-bright orange rim around each fan blooms as orange (the old bright orange washed out to cream on screen); the body got a soft red self-glow so it reads red in the blue dusk.
  5. Muzzle flash too big (shot-checker MAJOR 2). `src/fx.js`: flash sprite about 2.5x smaller, rifle light 6 -> 1.2 (range 2.5 -> 1.2 m), world light 25 -> 7 (range 14 -> 7 m), and it now fades out over 0.04 s (about 2 frames) instead of staying full strength.
- Checks after the fixes: `node tools/flow-test.js` PASS (win after 60 s defend, lose, door, stairs, container blocks); `npx vite build` OK; `npm run shots` round 2: **14 of 14 PASS**, no console errors, walk 14 of 14 waypoints in 56.6 s, 9 kills, drones never inside a box. Frame times: average 7.17 ms, median 8.3, 95% 12.5, worst 33.4; 17 frames over 16.7 ms, 1 over 33.3 (round 1: 95% 8.7, 8 over, 0 over 33). The plan's rule (average under 16.7) passes; the 95% rose a little. Not sure why (the GPU was at 18% from something else just before the run); watch it in the next round.
- Not fixed yet (MINOR, from round 1): door opening hard to read, dark blobs on the deck at the door, smeared N-04 stencil, crane behind the HUD text, rifle mostly dark blue. Left for the shot-checker round 2 to re-judge.

### 2026-12-20, step 9: Jack's check of round 1
- Jack (voice, after the before/after pictures and playing on localhost:5173): rain is good; drone colours "perfect"; muzzle flash "perfect"; stairs "completely fixed and perfect". Fog: still a little too foggy, dial it down more.
- Fog dialled down again (`src/env.js`): fog 0.011 -> 0.0085 (round 1 was 0.0145), mist sprites fainter again (0.03 to 0.065), and less haze where the sky meets the sea (horizon blend 0.32 -> 0.2). Three-way pictures (round 1 / first fix / now, `shots_quick/fog2_*.png`) sent to Jack. `node tools/spots.js`: no console errors. Waiting on Jack's OK on this fog level.

### 2026-12-20, step 9: fog, third pass
- Jack: the second fog pass looked too close to the first; wants clearly less. Fog 0.0085 -> 0.0055 (round 1 was 0.0145), mist sprites half again (0.015 to 0.035), horizon haze blend 0.2 -> 0.1. Pictures `shots_quick/fog3_*.png` sent. Waiting on Jack's OK.
- Jack (voice): "this right now is good. I like it." Fog level 0.0055 approved. Note: this is clearer than plan section 2's "thick fog that hides the far end"; Jack's call, told him the trade-off.
### 2026-12-20, step 9: fog back to the first-fix level
- Jack (after the compact): "actually I want to go back to round one fog level", then picked "The first fix" (not the original 0.0145).
- `src/env.js`: fog 0.011, horizon blend 0.32, mist opacity 0.04 + 0.05, the same values as commit 699db82. The rain stays at the approved fixed level (4200 streaks, opacity 0.2, none in the first 2 m).
- Check: `node tools/spots.js shots_quick/fog_back` took all 6 spots, no console errors; `01_dock_overview` shows the first-fix look.
### 2026-12-20, step 7: robot play, round 2
- `npm run shots` with the first-fix fog (0.011): **PASS, 14 of 14 checks**, loaded in 8.3 s, no console errors. GPU at 15% before the run.
- Walk: 14 of 14 waypoints in 56.6 s, 8 kills, 24 hits from 25 shots; drones fired 5 shots, 2 hits, 14 damage. No drone inside a box, none below 2 m.
- Frames: average 6.86 ms, median 8.3, 95% 12.5, worst 20.9. 6 frames over 16.7 ms, 0 over 33.3 ms (the earlier round-2 run had 17 and 1). Within the plan's budget.
- 6 screenshots in `shots/` (local only) for step 8.
### 2026-12-20, shot-checker model
- Jack (voice, during step 8 round 2): "from starting next round, the sub-agent for the shot checker sub-agent should use Sonnet instead." `.claude/agents/shot-checker.md` now says `model: sonnet` (was `inherit`, which meant Opus 5.5). Round 2 was already running on Opus; round 3 on uses Sonnet 5.5. I still check its findings against the pictures myself.
### 2026-12-20, step 8: shot-checker, round 2
- Fresh shot-checker (still on Opus 5.5; switched to Sonnet from round 3). **VERDICT: PASS.** No MAJOR problems: drones red with orange glowing rims, no clipping, small muzzle flash, light rain, and the far end still fades with Jack's fog.
- Frame times: 6 spikes over 16.7 ms (worst 20.9), counted as something to watch, not a failure.
- MINOR (I checked 05 and 06 myself: 1, 2 and 3 are really there):
  1. The "N-04" deck stencil is smeared or doubled (reads like "N-0B4E") in 03, 04, 05. Likely two overlapping decals or z-fighting.
  2. The uplink door opening barely reads (same dark tone as the wall), and a dark oval blob sits on the lit deck right of ">>> UPLINK" (06).
  3. The tracer beam starts about 100 px short of the rifle's muzzle, with a hard square end (03, 05).
  4. Crane parts sit behind the top-left HUD text (03, 04); still readable.
  5. The rifle reads mostly dark blue; little orange-red, small cyan strip. Also no clear dark smoke in the 04 explosion (not sure; could be capture timing).
- M5 loop: round 1 FIX, round 2 PASS. One more PASS round in a row is needed before step 10.
### 2026-12-20, step 9: fix, round 2 (Jack: "Fix them first")
Fixed MINOR items 1 to 3 from the round-2 check first; then Jack said "Fix them now" for items 4 and 5 too (see below).
- **Smeared "N-04" floor text.** Cause: the stencil gap cut through the middle of every letter in `0468ABDOPQR9`, so a cut "4" read as two letters ("N-0B4E"). Fix (`src/decals.js`): only `0ADOPQR` get a gap, and it is thinner (0.04 of the letter size, was 0.06). It now reads "N-04".
- **Door hard to see.** Fix (`src/decals.js`, `addDoorFrame`): yellow-black hazard posts and a beam around the opening, an amber light bar above it, and a glowing equipment-rack panel on the inside back wall that shows once the door slides open. All glow comes from the materials, so no new lights and no extra shader cost.
- **Dark blob by the door.** It is a rain puddle (`makeWet` in `src/env.js`): very dark and mirror-smooth, so under the lamp it read as a black hole. Puddles are now less dark (0.42 of the deck colour, was 0.28) and a little less smooth (0.07, was 0.035), so they still look wet but not black.
- **Gun beam started in mid-air.** Cause: the rifle is drawn with a 58 degree camera and the world with a 72 degree one, so the muzzle point landed about 100 px off on screen. Fix (`src/main.js`): find where the muzzle shows in the rifle view and start the beam on that line, 1.2 m out. The beam also tapers to a thin end at the gun (`src/fx.js`).
- Checks: new `tools/closeup.js` (screenshots from any spot) and `tools/spots.js` show all three fixed, no console errors. `node tools/flow-test.js` PASS 8 of 8. `npx vite build` OK. Comparisons in `shots_quick/r2fix/compare_*.png` (local only).
- **Crane behind the top-left text** (Jack: "Fix them now", before round 3). Fix (`src/style.css`): a soft dark wash fades out from the top-left corner behind the text, plus a stronger text shadow. Subtle: no visible box.
- **Rifle mostly dark blue.** Cause: the model's light-grey plates reflect the blue dusk. Fix (`src/viewmodel.js`, shader tweak): light grey texels are tinted orange-red and made less metallic, so the plates and trim read orange-red. The model's green glowing lines and scope dots now show as cyan. Tried a longer cyan strip on the near side: first it washed the gun out with glow, then it floated beside the gun (the model is not centred), so the strip stays where it was.
- Checks: `tools/spots.js` before/after pictures (`shots_quick/rifle4/`, local only), no console errors. `node tools/flow-test.js` PASS. `npx vite build` OK.
### 2026-12-20, step 7: robot play, round 3
- `npm run shots` with all round-2 fixes: **PASS, 14 of 14 checks**, loaded in 9.5 s, no console errors. Walk: 14 of 14 waypoints in 56.6 s, 8 kills, 25 hits from 25 shots; drones fired 3 shots, 1 hit, 7 damage.
- Frames: average 8.75 ms, median 8.3, 95% 16.6, worst 29.2. **268 frames over 16.7 ms** (round 2: 6), 0 over 33.3 ms. Still inside the plan's budget, but close.
- Cause check: the GPU was 9 to 60% busy with nothing of ours running (other apps, maybe the game tab on 5173). A second run of the same code: 207 over. The code from before fix round 2 (`9619f8a`), run right after: 303 over, 3 over 33.3 ms. So the slow frames come from the machine being busier, not from the round-2 changes. The median 8.3 ms means a missed frame here is still 60 fps.
- `shots/` holds the first round-3 run (current code), restored after the comparison runs.
### 2026-12-20, step 8: shot-checker, round 3
- Fresh shot-checker on Sonnet 5.5. **VERDICT: PASS**, no MAJOR problems. All round-2 fixes confirmed in the pictures (N-04, door frame and inside panel, tracer from the rifle tip, orange-red rifle trim with cyan glow, HUD wash not noticeable). Frame times pass the plan's rule (average 8.75 ms); spikes noted.
- MINOR (I checked 01 and 06 myself):
  1. "N-04" still a little soft at a low angle in 05 (much better than before).
  2. "RELAY 07" over the door a bit worn/blurry; readable.
  3. The wet deck shows gloss only in the lamp pools; the dark areas look flat. Same thing Jack asked for (wetter floor), already on the "after round 3" list.
  4. The drone being hit flashes white-pink in 03 (the hit flash, correct).
  5. The floodlight over the door blooms large; fits the look.
- M5 loop: round 1 FIX, round 2 PASS, round 3 PASS: **2 PASS rounds in a row, the loop stops.** Next is step 10.
### 2026-12-20, step 10: stop and ask
- Asked "Keep polishing, or make the trailer?". Jack: "Keep polishing". So: fix the two queued items (sea flashing on the stairs, wetter floor), then run the robot (step 7) and the shot-checker (step 8) again. The trailer (steps 11 to 15) still needs Jack's own go-ahead.
### 2026-12-20, step 9: fix, round 4 (after Jack chose "Keep polishing")
- **Sea flashing on the stairs.** Cause: two seas at the same height. The gray placeholder sea from M1 lives in `level.group`, so `scene.remove(level.sea)` in `src/main.js` did nothing; the real (Env) sea sat on top of it at y = -2.2 and the two z-fought. Which one won flipped as the eye height changed, so walking down the stairs the sea switched between dark ripples and flat gray haze from frame to frame. Fix: `level.sea.removeFromParent()`.
  - Test (test-first): new `tools/stairs-sea.js` walks down the east stairs at 60 Hz facing the sea, saves every frame and checks there is exactly one sea surface. Old code: **FAIL, 2 surfaces**, and the ripple contrast near the horizon jumped between about 6 and 14 from frame to frame. New code: **PASS, 1 surface**, contrast changes smoothly (12 to 19 over the walk).
  - My first guess (glinting ripples) was wrong: I had softened the sea's ripples first, measured almost no change, then found the real cause and undid the softening, so the sea looks as before.
- **Wetter floor** (`makeWet` in `src/env.js`, no ray tracing, no extra render passes):
  - About twice as much deck under puddles (mask threshold 0.30 to 0.52, was 0.40 to 0.60).
  - Glossier deck between puddles (roughness x0.42, was x0.55) and puddles 0.06 (was 0.07); deck colour x0.58 (was 0.62).
  - Stronger sky reflection: x1.3 on the deck, x2.8 in puddles, so puddles show as shiny patches away from the lamps too.
  - Rain-drop ripple rings in the puddles (bend the surface only; fade out beyond about 6 to 24 m so they don't shimmer far away).
- Checks: `tools/spots.js` and `tools/closeup.js` pictures (`shots_quick/wet3/`, local only), no console errors. `node tools/flow-test.js` PASS, `node tools/stair-test.js` PASS, `npx vite build` OK.

### 2026-12-20, step 7: robot play, round 4
- `npm run shots`: **PASS, 14 of 14 checks**, loaded in 9.9 s, no console errors. Walk: 14 of 14 waypoints, 9 kills, 27 hits from 28 shots; drones fired 5 shots, 3 hits, 21 damage.
- Frames: average 7.2 ms, median 8.3, 95% 12.5, worst 35.7. 41 frames over 16.7 ms, 1 over 33.3 ms. GPU was at 9% before the run (round 3 had 34% and 268 slow frames), which fits the earlier finding that the spikes came from other GPU load. The wet deck did not slow the game down.
### 2026-12-20, step 9: locked-door message (Jack, while playing round 4)
- Jack (voice): walking to the uplink door, it "doesn't open". Not a bug: by design the door stays locked until all 4 wave-1 drones are down ("Clear the approach"), then it opens when you walk up ("Reach the uplink"). But the game never said so. Jack: "Add the door hint".
- Fix:
  - `src/game.js`: during wave 1, within 13 m of the door, a message under the crosshair says "Door locked /// clear the approach: N drones left"; it hides when you walk away or when wave 1 is cleared.
  - The light bar over the door is deep red while locked (softer glow, so it doesn't wash out to pink) and turns amber when it unlocks.
  - `src/hud.js` and `src/style.css`: new `notice` element (red-orange text on a faint dark strip, fades in and out). `src/decals.js` keeps a handle to the light bar.
- Test (test-first): 3 new checks in `tools/flow-test.js`. Old code: all 3 FAIL. New code: PASS (shut in wave 1 with message and red bar; message hides away from the door; after wave 1, message gone and bar amber). Whole flow test 11 of 11 PASS, `npx vite build` OK. `tools/closeup.js` can now keep wave 1's drones (`name+drones`).

### 2026-12-20, step 7: robot play, round 4 again (after the locked-door message)
- `npm run shots`: **PASS, 14 of 14 checks**, loaded in 9.7 s, no console errors. Walk: 14 of 14 waypoints, 7 kills, 23 hits from 25 shots; drones fired 3 shots, 0 hits.
- Frames: average 6.64 ms, median 8.2, 95% 8.7, 99% 12.6, worst 20.7. 3 frames over 16.7 ms, 0 over 33.3 ms.
- My look at the pictures: `06_uplink_door` shows the door open with the amber bar and no locked message (right for wave 2). Shots ready for step 8.

### 2026-12-20, step 8: shot-checker, round 4 (Sonnet, fresh)
- **VERDICT PASS**: no BLOCKER or MAJOR. Report PASS 14 of 14, no errors. Sea calm with no double surface (`02`), wet deck reflects lights, door open with amber bar and no locked message in wave 2 (`06`).
- MINOR 1 (`01`, `05`): some wet patches look like flat pale blotches with soft edges; on the left of `01` they read a little like snow or foam. Suggested fix: darker puddle tint, crisper edges, more reflection. Checked by me in `01`: true.
- MINOR 2 (`03`): the deck near the player is dark and flat with few visible ripples. Suggested fix: a little brighter ripples close up.
- Not sure (checker): no robot shot shows the wave-1 locked door. Already checked in step 9 with `tools/closeup.js` (`shots_quick/doorhint2/locked.png`: red bar and message shown) and the flow test (3 checks PASS), so not a gap.

### 2026-12-20, step 9: fix, round 5 (Jack: "keep polishing and implement the fixes")
- Both MINOR notes from shot-checker round 4, in `src/env.js` (wet deck shader):
  - Pale snowy puddles: the puddle edge band is now narrow (mask 0.35-0.41, was 0.30-0.52), so the edges are crisp; puddles darker (diffuse 0.34, was 0.42) and less washed out by the sky reflection (x2.2, was x2.8).
  - Dark flat deck up close: rain rings 1.6x stronger within about 3 m, fading to normal by 10 m, and a faint film of rings on the wet deck between puddles (0.25, puddles 0.5).
  - First try (puddles 0.26, sky x1.7) went too far: the puddles nearly vanished. Settled on the middle values.
- Checks: `node tools/spots.js` before/after (`shots_quick/r5_before`, `r5_b`, `r5_cmpb_*.png`, local only), no console errors. `node tools/flow-test.js` PASS, `node tools/stair-test.js` PASS, `node tools/stairs-sea.js` PASS (1 sea surface), `npx vite build` OK.

### 2026-12-20, step 7: robot play, round 5
- `npm run shots`: **PASS, 14 of 14 checks**, loaded in 9 s, no console errors. Walk: 14 of 14 waypoints, 7 kills, 21 hits from 23 shots; drones fired 5 shots, 2 hits, 14 damage.
- Frames: average 6.1 ms, median 4.3, 95% 8.4, 99% 12.5, worst 20.8. 3 frames over 16.7 ms, 0 over 33.3 ms. The puddle change did not slow the game down.
- My look: `01` puddles darker with crisp edges (no longer snow-like), `03` rain rings visible in the puddles near the player.

### 2026-12-20, step 8: shot-checker, round 5 (Sonnet, fresh)
- **VERDICT PASS**: no BLOCKER or MAJOR. Report PASS 14 of 14, no errors. Puddles darker and crisper; ripple rings visible near the player and faint between puddles, not overdone. `06`: door open, amber bar, no locked message.
- MINOR (`01`): the mid-distance puddles on the left are still a bit lighter than the deck, so they read more as stains than dark water (the others, in `03` to `06`, read as dark wet patches). Optional fix: fade the puddles' sky reflection with distance. Checked by me in `01`: true.
- Not problems (checker): speckled puddle edges in `03`/`05` look like wet texture; faint rings in `06` are as intended.
- Polish loop: round 4 and round 5 both PASS, and round 5 is the plan's limit, so the loop ends here.

### 2026-12-20, step 10/11: Jack's go-ahead for the trailer
- Asked "Keep polishing, or make the trailer?" after round 5. Jack (voice, own words): "I'm giving you go ahead to start making the trailer", and asked that each piece be committed and logged as it finishes, so if the usage limit stops the work, the next session can reread this file and carry on.
- Jack was going to bed with about 30% of the 5-hour limit left, so expect the work to stop partway. To resume: read the latest "trailer" entries below and continue from the first step not marked DONE.

### 2026-12-20, step 12 (part 1 DONE): trailer mode and timeline
- `?trailer=1` (`src/trailer.js`, hooked into `src/main.js`): no frame loop and no live sound. `window.trailerStep()` advances exactly 1/60 s and renders one frame; `trailerStep(n)` first fast-forwards to frame n (same simulation, so a stopped render can restart). CSS fades are switched off in this mode (they ran on the real clock) and captions and fades are set per frame instead.
- Sound log: `src/audio.js` has a log-only mode (`loadList()`): same variant choice, volume and pan maths as live play, pushed to `window.__soundLog` as `{frame, sound, file, volume, pan, rate}`.
- `trailer/timeline.js`: the 7 shots of plan section 10 keyed by frame (dock push-in 0-239, walkway 240-449, drones rise 450-659, firefight 660-899 with one reload, close-up kill 900-1109, uplink door 1110-1319, title card 1320-1499) and the planned sound counts (21 rifle shots, 1 reload, 1 kill).
- Drone bolts within 4 m of the camera are hidden in trailer mode (they showed as big flat orange smears).
- `tools/trailer-render.js`: all frames to `trailer_frames/`, or `--preview f1,f2` to `shots_quick/trailer_preview/`. Checks: previews of every shot look right (`shots_quick/trailer_sheet*.png`, local only), no console errors, the same frame rendered in two separate runs is byte-identical. `npx vite build` OK.

### 2026-12-20, steps 13 to 15: scripts written (not run yet)
- `trailer/mix.js` (step 13): reads `trailer_sound_events.json`, applies the cap (max 6 of a sound within 6 frames), builds FFmpeg filter scripts (`trailer_check/mix_*.txt`, run with `-filter_complex_script`): each event placed with `adelay` at frame/60, its volume, equal-power pan and pitch; beds (ambience, rotor hum during shots 3 to 6) at -18 dB; launch music at -12 dB with 1 s fade-in, 2 s fade-out; limiter 0.89; exactly 25 s. Writes `trailer_sfx.wav`, `trailer_music.wav`, `trailer_audio.wav` (git-ignored). Options `--music-db` and `--master-db` for the level-check loop.
- `tools/trailer-check.js picture` (step 14): checks A (count, 60 fps, 1920x1080, 25 s) and B (SSIM of every video frame against its own PNG >= 0.97), and extracts every 30th frame to `trailer_check/frames/` for the shot-checker (check C).
- `tools/trailer-check.js sound` (step 15): sound checks 1 (log vs the counts planned in `trailer/timeline.js`), 2 (file), 3 (5 loudest onsets in the effects within 2 frames of a logged shot or explosion; waveform picture saved) and 4 (effects >= 6 LU above music, true peak <= -1 dBTP, mix -16 to -12 LUFS).
- Order still to run: render -> `node trailer/mix.js` -> stitch (`ffmpeg -framerate 60 -i trailer_frames/%05d.png -c:v libx264 -pix_fmt yuv420p -crf 18 -r 60 -an trailer_video.mp4`) -> picture checks + shot-checker -> attach sound (`ffmpeg -i trailer_video.mp4 -i trailer_audio.wav -c:v copy -c:a aac -b:a 192k -ar 48000 -t 25 trailer.mp4`) -> sound checks -> delete the loose frames.

### 2026-12-20, step 12 (DONE): frames rendered
- `node tools/trailer-render.js`: 1,500 PNGs in `trailer_frames/` (3.6 GB, git-ignored), 1,107 s on the RTX 4070, no console errors.
- Sound log `trailer_sound_events.json`: 85 events. rifle_shot 21, shell_tink 21, rifle_reload 1, enemy_death 1, explosion 2 (all as planned), enemy_hit 21, drone_shot 6, footstep_metal 5, footstep_concrete 3, impact_metal 2, impact_concrete 2 (every pool category heard).

### 2026-12-20, step 13 (DONE): soundtrack mixed
- `node trailer/mix.js`: 85 events, 0 dropped by the cap. `trailer_sfx.wav`, `trailer_music.wav`, `trailer_audio.wav`, each exactly 25.000 s, 48 kHz stereo.
- Three FFmpeg problems fixed on the way: this FFmpeg (8) no longer has `-filter_complex_script` (now `-/filter_complex <file>`); the plan's one-input-per-file + `asplit` graph stalled for good at about 19 s of output (twice), so each event now has its own input (same mix); endless `-stream_loop` inputs stalled the full mix near the end, so the ambience and music (both longer than 25 s) are read once and the 5 s rotor hum loops inside the graph (`aloop`); padding is `apad=whole_dur=25` plus `-t 25`.

### 2026-12-20, step 14: stitched, checks A and B PASS
- Stitched with crf 12 (`ffmpeg -framerate 60 -i trailer_frames/%05d.png -c:v libx264 -preset slow -pix_fmt yuv420p -crf 12 -r 60 -an trailer_video.mp4`, 242 MB). The plan's crf 18 failed check B (frames scored 0.94 to 0.96 against their PNGs, limit 0.97): the film grain and rain are fine noise that compression smooths away. Order was right all along: each frame scored 0.947 against its own PNG and 0.907 against the next one. Kept the check at 0.97 and raised the quality instead (crf 14 still failed at 0.962).
- `node tools/trailer-check.js picture`: ALL PASS. 1,500 frames = 1,500 PNGs, 60 fps, 1920x1080, 25.000 s; every frame SSIM >= 0.97 (lowest 0.975 at frame 324). 50 frames extracted to `trailer_check/frames/` for check C.

### 2026-12-20, step 14: shot-checker check C -> VERDICT FIX, fixed
- Check C (50 frames from the stitched video): stitch quality fine (no blur, blocks, gray or frozen frames; captions on screen over 2 s; shots in plan order). 2 MAJOR, both confirmed by me:
  1. Title card lettering was plain gray sans-serif; plan section 2 wants heavy stencil letters in cracked, worn steel. Fix (`src/hud.js`, `src/style.css`): Stencil font with a steel picture drawn on a canvas (brushed grain, wear patches, scratches, branching cracks; own seeded generator) clipped to the letters. Also changes the game's start, win and lose screens to match.
  2. A round near-black disc hung in the sky after the close-up explosion (dark smoke sprites stacking). Fix (`src/fx.js`): clumpy soft-edged smoke texture, dark blue-grey that sits in the fog (was near-black), a bit fainter. Also applies in the game.
- Also fixed from its minor notes: the defend timer showed "00:60" (now "01:00", mm:ss; a real game bug); a faint rifle ghost showed under the title card (rifle hidden there).
- Frames 0-899 are not affected (checked: frames 501 and 900 re-rendered match the old ones to 90+ dB PSNR, a few pixels 1 level apart), so only frames 900-1499 are re-rendered.

### 2026-12-20, step 15 prep: soundtrack levels tuned (picture not attached yet)
- First mix: effects -15.8 LUFS, music -25.8, mix -18.8 LUFS, peak -0.7 dBTP: mix too quiet and peak over -1. Two causes: the limiter's auto-level turned the whole mix down (now `level=0`), and the loudness measure skips near-silence, so the effects alone measure loud while the full mix (music and beds fill the gaps) measures quieter.
- Now in `trailer/mix.js` defaults: music -9 dB, master +4 dB, limiter 0.75. Result: effects -15.8, music -22.8 (effects 7 LU above, need 6), mix -15.5 LUFS (need -16 to -12), true peak -1.6 dBTP (need <= -1).

### 2026-12-20, step 14 (DONE): re-render and re-check
- Frames 900-1499 re-rendered with the fixes (669 s, no console errors; sound log unchanged, 85 events). Re-stitched at crf 12. `node tools/trailer-check.js picture`: ALL PASS (lowest SSIM 0.975).
- Shot-checker check C, second pass: **VERDICT PASS**. Title, smoke and timer fixes all confirmed. Optional MINOR notes left as they are: smoke still one soft smudge rather than clumpy; the wave-2 drones show only in the last half second of shot 6 and one overlaps the HUD corner; a crate drifts behind the shot-1 caption; shell casings look flat orange; the title sub-line is low contrast.

### 2026-12-20, step 15 (DONE): sound attached and checked
- `ffmpeg -i trailer_video.mp4 -i trailer_audio.wav -c:v copy -c:a aac -b:a 192k -ar 48000 -t 25 trailer.mp4` (picture not re-encoded).
- `node tools/trailer-check.js sound`: **ALL PASS, 26 checks**. Log: counts as planned (21 shots, 21 shells, 1 reload, 1 kill, 2 explosion layers, 0 dropped by the cap), every category heard. File: 1920x1080, 60 fps, 1,500 frames, one audio stream, 25.000 s. Sync: the 5 loudest onsets (11.40, 12.10, 12.45, 13.50, 15.50 s) each sit 0 ms from a logged shot or explosion. Levels: effects 7.0 LU above the music, true peak -1.6 dBTP, mix -15.5 LUFS.
- Loose frames deleted (1,500 PNGs, 3.85 GB). `node tools/trailer-render.js` remakes them in about 18 minutes if ever needed.
- Kept locally (git-ignored): `trailer.mp4` (243 MB, the result), `trailer_video.mp4` (the checked silent picture), the three WAVs, `trailer_sound_events.json`, `trailer_check/` (SSIM log, 50 check frames, waveform picture).
