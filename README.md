# Lyra Wang

**One particle field. Scroll, and it turns into each project.**

[![The Ring Nebula drawn in particles beside the name Lyra Wang](public/card.jpg)](https://lyrapower.github.io/)

**[Open the site](https://lyrapower.github.io/)** · [中文](https://lyrapower.github.io/?lang=zh)

The same 60,000 particles become:

- the Ring Nebula, in the constellation Lyra
- a galaxy that moves with music, from [Voice Garden](https://github.com/Lyrapower/voice-garden)
- a body you can tap, or see down to the bones, from [RELAE](https://github.com/Lyrapower/bodymap)
- an invoice whose changed digit fails a real SHA-256 check, the idea behind [Contract Gate](https://github.com/Lyrapower/contract-gate)
- the 35-site tetrahedron from [The diamond constant](https://doi.org/10.5281/zenodo.25113187)
- the constellation itself, from its star coordinates

## How it works

Each formation is a row in a float texture. The vertex shader reads two rows and moves every particle between them as you scroll, so there is one draw call and no 3D library. See [`src/forms.ts`](src/forms.ts) for the shapes and [`src/field.ts`](src/field.ts) for the renderer.

There is a pause button, the page stays still when the system asks for reduced motion, and browsers without WebGL2 get a picture instead.

## Run it

```bash
npm install
npm run dev
npm test
```

## License

Code: [MIT](LICENSE). The body points come from Z-Anatomy and BodyParts3D and are CC BY-SA 4.0. Fonts and other credits are in [NOTICE.txt](public/NOTICE.txt).

### Playback cancellation regression

After building, install Python Playwright and its Chromium browser and run
`python3 scripts/audio_race.py`. Set `CHROMIUM_PATH` to use a local Chromium
binary or `SITE_DIST` to test a different build. The test replaces the track
with a silent WAV and delays native resume or decode completion. It checks
rapid replay, stale rejection, explicit stop and page hide. It counts actual
source starts, ended events and connections. Before the fix, replay during
decode started two sources and left one connected after stop. The expected
peak is one, with zero active or connected sources after stop. This does
not establish physical speaker output or iOS Safari behavior.
