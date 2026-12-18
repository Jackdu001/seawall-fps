# FPS GAME PLAN (for Claude Code)

Read this whole file before you do anything. It is the full plan. The owner (Jack) does not code and will not look things up, so you handle every step yourself, check your own work, and only stop for the few things listed in section 9 "Ask Jack". Every known problem below already has its fix written in. Follow the fix; don't stop to report the problem.

## 0. The 15 steps (tell Jack which step you're on)

This is the whole job as 15 numbered steps. Every time you start a step, tell Jack in one short line, e.g. "Step 7 of 15: robot play, round 2." Write the same line at the top of PROGRESS.md so the next session knows where you are. Steps 7 to 10 repeat as a loop; say the round number.

**On-screen step list (do this first, before step 1):** put all 15 steps below into Claude Code's built-in to-do list (the task or todo list tool this version of Claude Code has), one item per step, each item written in full with its step number, what it does and its tools, exactly as below. Mark the step you're on as in progress. When a step is finished, mark it completed so it shows crossed out, and mark the next one in progress. All 15 items stay in the list the whole time; never delete or merge one. During the step 7 to 10 loop, keep steps 7 to 10 in progress or pending until step 10 ends the loop, and add the round number to step 7's text. In step 14 or 15, if a fix sends you back (restitch or re-mix), set that step back to in progress. The list can be lost when a new session starts or the conversation is compacted: when you start, or whenever the list is missing, rebuild all 15 items from this section and mark the finished ones completed by reading PROGRESS.md.

1. **Setup:** install anything missing, create the project and the shot-checker subagent (6.1, 6.2, 6.2b). Tools: Claude Code, PowerShell, winget, npm, Node.
2. **Jack's two steps:** Chrome set to the NVIDIA GPU (6.3) and the Sketchfab token in `.env` (section 5). Keep working while you wait. Tools: Windows Graphics settings, Sketchfab.
3. **Get the assets:** find 2 or 3 options for each main model and the launch music, put them on `picks.html` for Jack, download his picks plus the filler props, textures, HDRI, and the FULL sound pool (5.1), all at the start. Tools: Sketchfab API, Poly Haven API, Kenney, OpenGameArt/Freesound (CC0 or CC BY only), FFmpeg (sound conversion), Chrome (picks page).
4. **Build the game:** game logic, level, drones, HUD, effects, live sounds (milestones M1 to M4). Tools: Claude Code, JavaScript, three.js, Vite, Web Audio.
5. **Run it:** Vite serves the game; Chrome runs it; WebGL sends the shader programs to the RTX 4070. Tools: Vite, Chrome, WebGL, RTX 4070.
6. **Write the test script:** the `?autotest=1` walk-and-shoot path and the 6 camera spots (7.1). Tool: Claude Code.
7. **Robot play:** `npm run shots`: Playwright runs the script in headed Chrome, saves screenshots, errors and frame times (7.1). Tools: Playwright, Chrome, RTX 4070.
8. **Check:** shot-checker reviews the screenshots fresh and reports up to 3 real problems, or none (7.2). Tool: shot-checker subagent.
9. **Fix:** fix the code, reload, go back to step 7 (7.2, M5). Tool: Claude Code.
10. **Stop and ask:** after 2 PASS in a row, 5 rounds, or only stuck problems left, ask Jack "Keep polishing, or make the trailer?" (M5). Tools: Claude Code, Chrome.
11. **Jack's go-ahead:** nothing below runs until he says to make the trailer (M6).
12. **Render frames:** `?trailer=1`, Playwright steps the game exactly 1/60 s and saves 1,500 PNGs at 1920x1080; the game also logs every sound with its frame number (10.2). Tools: Playwright, Chrome, WebGL, RTX 4070.
13. **Build the soundtrack file:** a Node script turns the sound log into an FFmpeg mix: each pool sound placed at its frame's time (frame number / 60), volume and left/right set, launch music underneath. This makes `trailer_audio.wav` only; it is not attached to the video yet (10.3). Tools: Node, FFmpeg.
14. **Stitch the picture and check it (no sound yet):** FFmpeg joins the 1,500 frames into a silent video. Claude Code checks it first: the video's frame count must equal the number of picture files, and every video frame must match its own numbered picture file in order (frame 1 = picture 1, frame 2 = picture 2). Then shot-checker looks at every 30th frame (50 pictures) for stitch quality: blur, blockiness, black, gray or frozen frames, shots out of order. Any problem: fix, restitch the WHOLE video, and run every step 14 check again (10.4). Tools: FFmpeg, ffprobe, Claude Code, shot-checker.
15. **Add the sound and check it:** only after the picture passes, FFmpeg lays `trailer_audio.wav` onto the checked video without touching the picture, making `trailer.mp4`, 1080p, 60 fps, 25 s. Then the automatic sound checks: the log check, the file check, the sync check (each loud bang within 2 frames of its logged frame), and the level check (effects at least 6 LU above the music, no clipping; if not, lower the music or master and re-mix). A sound problem only re-mixes and re-attaches the sound; the picture stays locked. Then delete the loose frames (10.5). Tools: FFmpeg, ffprobe, Claude Code.

## 1. Goal

Build a short, playable first-person shooter that runs in Google Chrome on Jack's laptop, then keep polishing it over several nights. Only when Jack says he's happy do you make a ~25-second trailer MP4.

Quality bar: it should look like a real game screenshot from a moody sci-fi shooter, not a tech demo. Use only original names, logos and designs (the reference below is for mood, colors and layout only).

## 2. The look (match this closely)

Jack's reference is a set of trailer stills from another hobby FPS. Match its mood and layout with your own designs:

Setting and sky
- An offshore relay station on a sea wall at blue dusk, not pitch night: a deep steel-blue sky with a little light left at the horizon, thick mist and sea fog that hides the far end of the map, dark sea all around.
- Wet concrete and steel deck that reflects the lights (dark, glossy, puddles).
- Tall lattice-steel cranes and gantries, big radar dishes and antenna masts fading into the fog, steel walkways with railings, shipping containers, barriers, crates.
- Bold stenciled markings painted on walls and floors: short codes and numbers in off-white or yellow (for example "R/7", "N-04", "51", "RELAY 07"). Make your own codes.
- Lights: cool blue-white floodlights, a few warm orange work lamps, small red warning beacons blinking on masts and cranes. Light shafts in the fog (volumetric look, faked with soft additive cones).

Player weapon (first-person, bottom right of screen)
- A chunky sci-fi energy rifle: dark gunmetal body, orange-red armor panels, a glowing cyan energy cell or strip on the side, a top sight. Slight sway when walking, kick when firing.
- Firing: a bright yellow-white tracer beam to the hit point, muzzle flash light, sparks at the impact, a small scorch decal.

Enemies
- Red attack drones: a compact red armored body, four glowing orange ring rotors (one at each corner), one glowing red eye/sensor in front, a small hanging gun. They hover, strafe, and fire red-orange bolts.
- When hit: white flash. When killed: explosion with orange fire, dark smoke, sparks and spinning debris, then the wreck drops and smokes on the deck.

HUD (clean, thin, military-sci-fi, white with cyan accents)
- Top left: area code and objective, e.g. "SECTOR / 07" on one line and "Clear the approach" under it. The objective changes later, e.g. "Defend the uplink".
- Bottom left: health number with a "+" icon and a thin dashed bar.
- Bottom right: weapon code and ammo, e.g. "VX-9 / PULSE 30".
- Small center crosshair, hit marker when a shot lands.

Title and captions
- Start screen and trailer end card: one big title word in heavy stencil-style letters with a cracked, worn steel texture, on dark misty background. Make up the title (default "SEAWALL"; Jack can change it).
- Trailer captions in thin spaced caps, e.g. "/// OFFSHORE RELAY 07" over the opening shot.

## 3. Gameplay (keep it small)

- One map: the sea-wall dock, about 60 x 120 meters, with cover (containers, crates, barriers, railings) and one "UPLINK" building at the far end with a big sliding door.
- Player: WASD move, mouse look, Shift sprint, Space jump, left click shoot, R reload, one rifle (30 shots per magazine).
- Enemies: drones only (flying, no walking animation needed). 6 to 10 in total, arriving in two waves. They move between hover points, keep distance, and shoot back.
- Objective: wave 1 "Clear the approach", then reach the uplink door, wave 2 "Defend the uplink" for 60 seconds. Win screen when wave 2 ends, lose screen at 0 health.
- Start screen with the title and "Click to play".

## 4. Jack's machine (facts, don't assume others)

- Windows laptop, Alienware, NVIDIA RTX 4070 Laptop GPU (8 GB). It also has a built-in GPU, so Chrome may use the weak one unless fixed (see 6.3).
- Google Chrome installed.
- Claude Code runs in the Claude desktop app's Code tab (or a terminal), on Jack's Claude subscription.
- Jack works in sessions of about 2 hours.

## 5. Tech choices (decided, don't re-debate)

- Three.js (latest) + Vite, plain JavaScript. Node.js LTS.
- Physics: simple custom capsule-vs-box collision against invisible box colliders placed over each prop. Never collide against the detailed model meshes.
- Shooting: raycast against simple invisible sphere colliders on each drone and the box colliders, not the detailed meshes.
- Rendering: WebGLRenderer, ACES filmic tone mapping, sRGB output, renderer pixel ratio capped at 1 (the laptop screen scaling would otherwise multiply the cost), PCF soft shadows from at most 2 shadow-casting lights, exponential fog, a dusk HDRI for reflections and the sky, EffectComposer with RenderPass, UnrealBloomPass (half resolution), OutputPass, SMAA, plus a light vignette and film grain.
- Wet deck: low roughness with a puddle mask, plus the HDRI reflections and the lights. No screen-space reflections (too slow).
- Rain and fog: instanced rain streaks, a few large soft fog sprites drifting near the ground, and additive cones under floodlights for light shafts.
- Sea: a big plane with two scrolling normal maps and fog over it.
- Randomness: all random numbers come from one seeded random generator (for example mulberry32), so a given seed always gives the same result. Needed for the trailer (section 8).

### Assets

Use Sketchfab and Poly Haven first, then Kenney and Quaternius to fill gaps.

- Poly Haven (polyhaven.com, API at api.polyhaven.com): CC0, no login. Use it for the dusk HDRI, PBR textures (painted metal, rusty steel, wet concrete, asphalt) and any models that fit. Send a custom User-Agent header on API calls (Poly Haven asks for one, e.g. "seawall-fps-hobby"). Use 1k or 2k files only, never 4k or 8k.
- Sketchfab (sketchfab.com): best source for detailed models (cranes, radar dishes, rifle, drones, containers, barriers).
  - Downloads need Jack's free account and API token. Jack's one-time step: make a free account at sketchfab.com, go to Settings > Password & API, copy the API token, and paste it into a file named `.env` in this project folder as `SKETCHFAB_TOKEN=...`. Ask him for this at the start (section 9).
  - Never print, log or commit the token. Add `.env` to `.gitignore` before the first commit.
  - Search: `GET https://api.sketchfab.com/v3/search?type=models&downloadable=true&q=...`. Take only models whose license is CC0 or CC Attribution (CC BY). Skip NonCommercial, NoDerivatives and Editorial.
  - Check the face count in the search result first; prefer models under ~50k triangles.
  - Download: `GET https://api.sketchfab.com/v3/models/{uid}/download` with header `Authorization: Token <token>`. The answer holds short-lived links; use the glb link if present, otherwise the gltf zip. Download right away (links expire), unzip with PowerShell `Expand-Archive` or a Node unzip package, and save under `public/models/<name>/`.
  - If there is no token yet or the API fails, keep working with Poly Haven, Kenney and Quaternius, and swap in Sketchfab models later.
- Kenney (kenney.nl) and Quaternius (quaternius.com): CC0 backups for props, weapons and sound packs.
- Jack picks the main models. Before downloading each main model (rifle, drone, crane, radar dish, container, uplink building), find 2 or 3 good options that pass the license and triangle checks, then build one local page `picks.html` (open it in Chrome for him) showing for each option: the thumbnail from the API result, its name, author, license, triangle count and a link to its Sketchfab page, numbered 1, 2, 3. Ask Jack once for all his picks together (e.g. "rifle 2, drone 1, crane 3"). Small filler props (crates, barriers, railings, textures, HDRI) you pick yourself. While waiting for his picks, keep building with gray placeholder boxes, then swap in his choices. If he says "you pick", choose the closest match to section 2.
- Downloaded models come in random sizes and orientations: after loading, measure each with a bounding box, scale it to its real-world size (a shipping container is about 6 m long, a person 1.8 m) and rotate it upright before placing it.
- If a model's look doesn't match section 2 (wrong colors), recolor its materials in code (e.g. make the drone body red, set the rotor rings and eye to emissive orange/red, add the cyan cell to the rifle).
- If nothing fits after 3 searches, build that object from three.js geometry with PBR materials and bevels (the drone and rifle are simple enough for this), and note it in PROGRESS.md.
- Compress with gltf-transform (textures to 2k max, meshopt) any file over ~20 MB. Keep the whole level's textures under about 1.5 GB of GPU memory.
- Write every asset, its source page, author and license into CREDITS.md (CC BY requires the author's name).
- Audio: see 5.1. In normal play, sounds are played live with the Web Audio API from the same pool. The audio starts on the "Click to play" click (Chrome blocks sound before a click).

### 5.1 Sound pool and launch music (download everything in step 3, at the start)

- Download ALL sounds the game and the trailer need in step 3, before building, into one sound pool. Kenney (kenney.nl, CC0, no account or token) first; if a sound is missing there, use another CC0 source (OpenGameArt with the CC0 filter, Freesound with the CC0 filter). Never use a file that isn't CC0 or CC BY.
- The pool must hold, with 2 to 4 variants of each where available so repeats don't sound copied: rifle shots (energy/laser style), rifle reload, shell casings (metal tinks; the rifle ejects a small spent heat shell on each shot, so add a tiny ejected-shell visual to match), player footsteps on metal and on concrete, bullet impacts (metal and concrete), enemy hits (metal clang on the drone), enemy deaths (drone power-down whine), explosions, drone rotor hum (loop), and background ambience (wind, rain, sea; a loop of at least 30 s).
- Prep every clip the same way with FFmpeg: convert to WAV, 48 kHz, stereo, 16-bit, and trim silence at the start (`silenceremove=start_periods=1:start_threshold=-50dB`) so each sound begins on its first sample. That is what makes frame timing exact later. Save to `audio/pool/` with clear names (e.g. `rifle_shot_01.wav`).
- Write `audio/pool/LIST.md` (file, what it is, source page, author, license) and add every clip to CREDITS.md.
- Check the pool before moving on: every category above has at least 1 file, every file opens with `ffprobe` as 48 kHz stereo. If a category is still empty after 3 searches, make that sound with FFmpeg's own generators (e.g. filtered noise burst for an explosion) and note it in PROGRESS.md; never stall.
- Launch music (trailer only): find 2 or 3 free trailer-style tracks (CC0 or CC BY, e.g. OpenGameArt, Freesound, incompetech), at least 25 s long, and put them on `picks.html` with a play button, title, author, license and source link, numbered like the models. Jack picks with the models. Download only his pick, convert it the same way to `audio/music/launch.wav`, credit it in CREDITS.md (CC BY needs the author's name). If he says "you pick", take the one with the steadiest build-up. If he hasn't picked by the trailer, ask once; the trailer never ships with an unpicked track.


## 6. Setup (do these first, in order)

6.1 Check for and install, using winget, only what is missing:
- `node -v` (need 20+). If missing: `winget install OpenJS.NodeJS.LTS`
- `ffmpeg -version`. If missing: `winget install Gyan.FFmpeg`
- `git --version`. If missing: `winget install Git.Git`
- After a winget install, the current terminal won't see the new command. Open a new terminal or use the full install path. Don't loop on "command not found".
- If PowerShell says "running scripts is disabled" for npm or npx, call `npm.cmd` and `npx.cmd` instead. Don't change the system execution policy.

6.2 Create the project in the current folder: Vite vanilla JS template, add three, playwright (dev dependency, uses Jack's installed Chrome so no browser download is needed), @gltf-transform/cli. Run `git init`. Before the first commit, write `.gitignore` with: node_modules, .env, shots/, trailer_frames/, trailer_check/, dist/, and raw download zips. Commit after every milestone so you can roll back.

6.2b Create the screenshot-checker subagent now, in setup, before the first `npm run shots`. Write the file `.claude/agents/shot-checker.md` in the project folder with exactly this content:

```
---
name: shot-checker
description: Reviews the game's Playwright screenshots and frame-time report against the look and rules in FPS_GAME_PLAN.md, and reports what is wrong. Use after every `npm run shots` and on the trailer check frames. Read-only; never edits files.
tools: Read, Glob, Grep
model: inherit
---
You are a strict visual QA reviewer for a three.js browser FPS. You did not write this game, so judge only what you see.

1. Read FPS_GAME_PLAN.md sections 2 (the look) and 7.2 (checks), and the newest entry in PROGRESS.md.
2. Open every PNG in the folder you were given (default `shots/`), one by one, and the frame-time report and error log next to them.
3. For each screenshot, check: black or pink surfaces (missing textures), objects floating, sinking, oversized or rotated wrong, clipping through walls, z-fighting flicker, scene too dark or washed out, fog missing, wet deck not glossy, HUD missing or overlapping, unreadable text, drones not red with glowing orange rotors, rifle missing its cyan glow, anything that does not match section 2.
4. Report back in this exact form, and nothing else:
   - VERDICT: PASS (no major problems left) or FIX
   - ERRORS: console errors and any frame time over 16.7 ms, or "none"
   - MAJOR: up to 3 real problems a player would notice, worst first, each as: screenshot file name, what is wrong, where in the image, likely cause, suggested fix. Write "none" if there are none.
   - MINOR: up to 5 small nitpicks, one line each, or "none"
Only list a MAJOR problem if a player would clearly notice it. Never invent or stretch a problem to fill the list; "none" is a good answer. If MAJOR is "none" and ERRORS is "none", the VERDICT is PASS.
Be specific. Never say "looks good" about a screenshot you did not open. Do not edit, create or delete any file.
```

- Claude Code loads subagent files when a session starts, so a file written mid-session may not be callable yet. Check right away: if calling `shot-checker` fails, run a general-purpose subagent and paste the file's body (everything under the second `---`) as its prompt. From the next session on, `shot-checker` works by name.
- Commit `.claude/agents/shot-checker.md` with the project so every night's session has it.

6.3 GPU check (important). Chrome on laptops with two GPUs often runs on the weak built-in one.
- Tell Jack to do this one time: Windows Settings > System > Display > Graphics > find Google Chrome (if not listed, Add desktop app and browse to C:\Program Files\Google\Chrome\Application\chrome.exe) > Options > High performance (NVIDIA) > Save. Then fully close and reopen Chrome. Keep the laptop plugged in.
- Verify: read WebGL's UNMASKED_RENDERER string (WEBGL_debug_renderer_info), show it in a debug overlay toggled with F3, and log it. It must mention NVIDIA / RTX 4070. The Playwright-launched Chrome uses the same chrome.exe, so the setting covers it too; check its renderer string in the first screenshot run.

6.4 Claude Code will ask Jack to approve commands. At the first session, tell him once, in one line, that approving them lets you keep going, and that you work best when he lets you run without stopping.

## 7. How you check your own work (the loop)

You cannot see the screen, so build tools that let you:

7.1 Screenshot script: `npm run shots` uses Playwright to launch Jack's real Chrome (`channel: 'chrome'`, headed, not headless, because headless falls back to slow software WebGL), viewport 1920x1080, deviceScaleFactor 1, with flags `--ignore-gpu-blocklist --enable-gpu-rasterization --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows` (so the game keeps running even if the window is behind others). It opens the game with `?autotest=1`, waits for all assets, and saves screenshots to `shots/` plus a frame-time report.
- `?autotest=1` mode: skip the start screen and pointer lock (Playwright can't do pointer lock), place the camera at 6 preset viewpoints that copy the reference framings (dock overview with cranes in fog, walkway with railing, firing at a drone close up, drone exploding, HUD visible in combat, the uplink door), fire once at each, wait 1 second, capture.
- Also run a scripted walk-and-shoot path in autotest mode to test collisions and drone reactions, and log any errors.

7.2 After each milestone: build, run `npm run shots`, then hand the shots to the `shot-checker` subagent (section 6.2b). It reviews every screenshot with fresh eyes and returns a verdict, errors and up to 3 major problems (it may say none). You (the main session) do all the fixing; the subagent never edits. Also open at least the 2 screenshots it ranks worst yourself to confirm its call before you change code; if you disagree, say why in PROGRESS.md and go with what the screenshot actually shows. The checks it runs:
- No console errors, no missing textures (black or pink surfaces), no scale mistakes.
- The look matches section 2: blue dusk with mist (not pitch black, not washed out), glossy wet deck, cranes and dishes fading into fog, stencil markings readable, red drones with glowing orange rotors, cyan glow on the rifle, HUD in the right corners.
- Average frame time under 16.7 ms (60 fps) at 1920x1080 on the NVIDIA GPU. If slower, cut cost in this order: shadow map size, number of shadow lights, bloom resolution, rain count, fog sprite count, texture size, draw calls (merge static meshes, use instancing).
- Write what you saw and what you fixed into PROGRESS.md, with the screenshot file names.
Repeat until shot-checker returns VERDICT: PASS and your own look agrees. MINOR items alone never keep the loop going.
- If shot-checker flags the same problem 3 rounds in a row after your fixes, stop retrying that one, note it in PROGRESS.md as stuck with what you tried, and move to the next problem so the loop never spins on one thing.
- Keep only the newest round of screenshots in `shots/` (overwrite each run) so the checker never reviews stale images.

7.3 If Jack is around he can play it: `npm run dev`, open the localhost link in Chrome. If he isn't, keep going on your own.

## 8. Milestones (in order; commit after each)

M1 Playable gray box (~20 min): dock layout from simple boxes, player movement + collision, gun that shoots (raycast), 3 drones, HUD, start/win/lose screens, waves and objectives.
M2 Look pass (~30 min): dusk HDRI, PBR materials, fog and mist, lights and beacons, light shafts, rain, sea, wet deck, stencil markings (canvas-made decal textures), post-processing, swap boxes for downloaded models.
M3 Feel pass (~25 min): rifle model with sway and kick, tracer beams, muzzle flash light, sparks, smoke, scorch decals, drone hit flash and explosion with debris, sounds and ambience, better drone behavior.
M4 Performance + bug pass (~15 min): hit 60 fps, fix anything the screenshots or the walk test show.
M5 Polish loop (repeats every session, as long as Jack wants): run `npm run shots`, send the shots to `shot-checker`, fix its MAJOR problems (confirm them yourself as in 7.2; for example: blocky model, flat lighting, weak explosion, stutter), check again, commit, log it in PROGRESS.md.
- Stop and ask Jack (the loop never runs forever) when any one of these happens first:
  1. shot-checker returns VERDICT: PASS two rounds in a row, or
  2. 5 polish rounds have run in this session, or
  3. every remaining MAJOR problem is marked stuck (7.2).
- When you stop: run `npm run shots` one last time, write a short "Ready for Jack" note at the top of PROGRESS.md (what improved this session, what still looks weak, the screenshot file names to look at), commit, then tell Jack in plain short words: the game is ready for him to play (`npm run dev`), and ask: "Keep polishing, or make the trailer?"
- Then wait. Do not start another round or the trailer until he answers. If he says keep polishing, run up to 5 more rounds (same stop rules). If he names something to fix, fix that first. Only "make the trailer" (or the same in his own words) starts M6.
M6 Trailer: ONLY when Jack says in his own words that he's happy and wants the trailer. Never make it on your own. See section 10.

Multi-night sessions: Claude Code doesn't run while the laptop is off or the session is closed. Each night Jack opens this folder in Claude Code and says "continue". Start every session by reading this plan and PROGRESS.md, run `npm run shots` to see where things stand, then go straight into the M5 polish loop (with its stop rules: each night ends with the "Keep polishing, or make the trailer?" question, never an endless loop). At the first session, tell Jack once to keep the laptop plugged in with Windows sleep set to "Never" while plugged in.

If you run out of time or hit a usage limit, stop at the end of a milestone or polish round, commit, and make sure PROGRESS.md says exactly where you are and what's next.

## 9. Ask Jack (only these)

- The one GPU setting in 6.3.
- The Sketchfab API token in `.env` (section 5). Ask at the start, then keep working with Poly Haven while you wait.
- Approving Windows install prompts and Claude Code command prompts.
- His picks for the main models and the launch music (sections 5 and 5.1, `picks.html`), asked once, all together.
- His go-ahead before making the trailer.
- Anything that would cost money, need a new login or account, or delete files outside this project folder: ask first, otherwise don't do it.

Everything else: decide sensibly yourself, note the decision in PROGRESS.md, and keep going.

## 10. Trailer (MP4), only after Jack's go-ahead

Length: about 25 seconds at 60 fps (1,500 frames): 6 shots of 3 to 4 seconds each, plus a 3-second title card at the end.

Shot list (matches the reference style):
1. Slow push-in over the misty dock at dusk, cranes and dishes in fog, beacons blinking, caption "/// OFFSHORE RELAY 07".
2. First-person walk along a wet walkway, rifle visible, HUD on, objective "Clear the approach".
3. Red drones rise out of the fog toward the camera, rotors glowing.
4. Firefight: tracer beams, sparks, muzzle flashes.
5. A drone explodes close up: fire, smoke, debris; the wreck hits the deck.
6. The uplink door opens, objective changes to "Defend the uplink", more drones arrive.
7. Title card: the cracked-steel title word on misty dark background.

10.1 Don't screen-record live play (it stutters and drops frames). Render frame by frame, with picture and sound both driven by one frame counter.
- Shot 2 includes footsteps on the walkway; shot 4 includes one rifle reload mid-firefight, so every pool category is heard at least once.
- The trailer camera and every action (walk, fire, reload, drone spawns, kills) come from one scripted timeline in `trailer/timeline.js`, keyed by frame number. Write it so the expected count of each sound type can be read straight from it (needed for check 1 in 10.5).

10.2 Step 12: render the frames and log the sounds
- `?trailer=1` mode: the game exposes `window.trailerStep()`, which advances exactly 1/60 s (camera path, drones, particles, beacons, rain, everything driven by that one clock and the seeded random generator) and renders one frame. Nothing uses real time in this mode.
- Frame counter: starts at 0. Frame 0 is the picture saved as `trailer_frames/00001.png`, frame 1499 is `01500.png`.
- In trailer mode the game plays NO live audio. Instead, at the moment the game code fires, hits, reloads, steps or explodes, it pushes `{frame, sound, file, volume, pan}` to `window.__soundLog`. `file` is the exact pool file it would play (variants picked with the seeded random generator). `volume` (0 to 1) falls off with distance from the camera; `pan` (-1 left to +1 right) comes from the sound's direction relative to the camera. Ambience and the rotor hum loop are not logged; the mix adds them as beds.
- Playwright (headed Chrome, NVIDIA, viewport 1920x1080, deviceScaleFactor 1) calls `trailerStep()`, then takes a PNG screenshot, 1,500 times. Captions and the title card are HTML/CSS over the canvas, so the screenshots include them.
- After the last frame, Playwright saves the log to `trailer_sound_events.json`.
- If the render stops partway (crash, laptop sleep), restart from the last saved frame number: `trailerStep()` must accept a start frame and fast-forward the simulation (without screenshots) so the result is identical.

10.3 Step 13: build the soundtrack file (not attached yet)
- Before mixing, apply the cap: at most 6 of the same sound starting within any 0.1 s (6 frames); drop the extra events from the mix and note the count in PROGRESS.md.
- `trailer/mix.js` (Node) reads the log and writes an FFmpeg filter script file, used with `-filter_complex_script` (this avoids Windows' command-length limit):
  - one input per unique pool file; `asplit` when a file is used more than once;
  - each event: `adelay` = frame / 60 x 1000 ms (rounded to whole ms, `all=1`), `volume` from the log, left/right balance from `pan` with a `pan=stereo|c0=L*c0|c1=R*c1` filter (L and R computed by equal-power panning);
  - all events joined with `amix=inputs=N:normalize=0:duration=longest`;
  - ambience loop and rotor hum (`-stream_loop -1`) under everything at about -18 dB.
- First output the sound effects alone as `trailer_sfx.wav` (used for the sync check), then the music alone at its mix level and fades as `trailer_music.wav` (used for the level check), then the full mix: sound effects + beds + launch music (`audio/music/launch.wav`, about 12 dB lower than the effects, 1 s fade-in, 2 s fade-out, looped with `-stream_loop -1` if shorter than 25 s), then `alimiter=limit=0.89` so nothing clips, then `apad` and `atrim=0:25` so the result is exactly 25.000 s. Output: `trailer_audio.wav`, 48 kHz stereo.

10.4 Step 14: stitch the picture alone, then check the picture
- Picture first, sound last, so a problem is always one or the other and never both at once.
- Stitch with no audio: `ffmpeg -framerate 60 -i trailer_frames/%05d.png -c:v libx264 -pix_fmt yuv420p -crf 18 -r 60 -an trailer_video.mp4`.
- Check A, count (Claude Code): `ffprobe -count_frames` on `trailer_video.mp4` must report exactly as many frames as there are PNGs in `trailer_frames/` (1,500), at 60 fps, 1920x1080, 25 s. Any mismatch: restitch.
- Check B, order (Claude Code): compare every video frame with the PNG of the same number, in order, with FFmpeg's SSIM filter (`ffmpeg -i trailer_video.mp4 -framerate 60 -i trailer_frames/%05d.png -lavfi "[0:v][1:v]ssim=stats_file=trailer_check/ssim.log" -f null -`). Every frame must score at least 0.97 against its own picture. A lower score means a frame is missing, doubled, swapped or damaged at that number (frame 330 holding picture 333 scores low), even when the total count is right.
- Check C, look (shot-checker): extract every 30th frame (50 pictures) to `trailer_check/` and send that folder to `shot-checker`. Tell it these are trailer frames from the stitched video, to check stitch quality (blur, blockiness, black, gray or frozen frames, captions readable for at least 2 seconds) and that the shots follow the shot list order. Look yourself at any frame it flags.
- If any check fails: fix the cause (stitch command, or re-render only the damaged pictures), then restitch the WHOLE video from all 1,500 pictures (never cut or patch single frames inside the MP4; it is compressed and frames depend on each other) and run checks A, B and C again from the start. Only a video that passes all three moves on to step 15.

10.5 Step 15: add the sound, then check the sound
- Attach the soundtrack without re-encoding the picture, so the checked picture can't change: `ffmpeg -i trailer_video.mp4 -i trailer_audio.wav -c:v copy -c:a aac -b:a 192k -ar 48000 -t 25 trailer.mp4`.
- Sound checks (all automatic; you run them yourself):
  1. Log check: `trailer_sound_events.json` is not empty, every frame number is between 0 and 1499, every `file` exists in `audio/pool/`, and the count of each sound type equals what `trailer/timeline.js` planned (minus anything the cap dropped).
  2. File check with `ffprobe` on `trailer.mp4`: 1920x1080, 60 fps, exactly 1,500 video frames, one audio stream, duration 25 s (+/- 0.05 s).
  3. Sync check on `trailer_sfx.wav` (effects only, so music beats can't fool it): find the 5 loudest onsets with FFmpeg (`astats`, `silencedetect` or `ebur128` at 10 ms steps); each must sit within 2 frames (33 ms) of a logged shot or explosion at frame number / 60 seconds. Also save a `showwavespic` waveform image to `trailer_check/` for the record.
  4. Level check (numbers, not ears): `mix.js` also writes the music alone as `trailer_music.wav`. Run `ffmpeg -i <file> -af ebur128=peak=true -f null -` on `trailer_sfx.wav`, `trailer_music.wav` and `trailer_audio.wav`. Pass when the effects' integrated loudness is at least 6 LU above the music's (so music never drowns the effects), the full mix's true peak is at or below -1 dBTP (no clipping), and the full mix's integrated loudness is between -16 and -12 LUFS. If the effects are too quiet against the music, lower the music 3 dB in `mix.js` and re-mix; if the peak is too high, lower the master 2 dB; repeat until it passes.
- If a sound check fails: fix `mix.js` (delay math, a clip's leading silence, volume), re-mix, and re-attach to the same `trailer_video.mp4`, then rerun sound checks 1 to 4. The picture is locked and is not touched.
- If any check (picture or sound) still fails after 3 tries, log what happened in PROGRESS.md and tell Jack in one plain line.
- The PNG frames take about 6 GB. Delete `trailer_frames/` and `trailer_video.mp4` only after every check in 10.4 and 10.5 passes.

## 11. Done means

- `npm run dev` opens a playable game in Chrome, running on the NVIDIA GPU at about 60 fps, looking like section 2.
- You can win and lose.
- `.claude/agents/shot-checker.md` exists, is committed, and its last report on the final build is VERDICT: PASS.
- CREDITS.md lists every downloaded asset with its source, author and license.
- PROGRESS.md has a short summary: what was built, what still looks weak, and the top 3 next improvements.
- After Jack's go-ahead: `trailer.mp4` (1080p, 60 fps, 25 s, with sound and his launch music) in the project folder, and every picture check (10.4) and sound check (10.5) passed.
- `audio/pool/LIST.md` and CREDITS.md list every sound and the music with source, author and license.
- Then tell Jack in plain, short words where the game and the trailer are, and how to start the game.
