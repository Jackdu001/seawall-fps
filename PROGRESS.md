Step 3 of 15: get the assets. picks.html is open for Jack; waiting for his picks. Token works.

# PROGRESS

## Where things stand
- Step 1 (setup): DONE 2026-12-19.
- Step 2 (Jack's two steps): DONE 2026-12-19.
  - Sketchfab token: DONE. `node tools/sketchfab-token-check.js` signs in OK (32-character token; prints only the account name, never the token). `.env` stays git-ignored.
  - GPU: DONE. Before Jack's setting, Chrome used `ANGLE (Intel, Intel(R) Arc(TM) Graphics ... D3D11)`. After it: `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Laptop GPU (0x00002860) Direct3D11 ...)`, checked with `node tools/gpu-check.js` (exit 0 = NVIDIA). Windows sleep set to Never on power; Claude app "Keep computer awake" on.
- Step 3 (assets): IN PROGRESS. picks.html built and opened in Jack's Chrome. Next: get his picks, download them plus filler props, textures, HDRI, full sound pool.

## Step list (15 steps, plan section 0)
On-screen list note: the app's task list holds at most 12 items, so steps 12 to 15 (trailer) share one item until step 12 starts, then the list shifts to show them one per item. All 15 steps are tracked here.

| Step | What | Status |
|---|---|---|
| 1 | Setup | done |
| 2 | Jack's two steps | done |
| 3 | Get the assets | in progress |
| 4 | Build the game (M1 to M4) | pending |
| 5 | Run it | pending |
| 6 | Write the test script | pending |
| 7 | Robot play | pending |
| 8 | Check (shot-checker) | pending |
| 9 | Fix | pending |
| 10 | Stop and ask | pending |
| 11 | Jack's go-ahead | pending |
| 12 | Render frames | pending |
| 13 | Build the soundtrack file | pending |
| 14 | Stitch the picture and check it | pending |
| 15 | Add the sound and check it | pending |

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

- Plan concern noted for later: step 14 check B (SSIM >= 0.97 per frame) may fail on grainy frames from yuv420p/CRF 18 even when frames are in order. If so, try CRF 14 to 16 before treating it as a real fault.
