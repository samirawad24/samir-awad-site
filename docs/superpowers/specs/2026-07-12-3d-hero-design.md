# 3D Immersive Hero — Design Spec

**Date:** 2026-07-12
**Project:** samir-awad-site (Samir's web development brand portfolio)
**Status:** Approved by Samir (design sections 1–3, this session)

## Goal

Replace the hero's animated CSS orbs with an interactive Three.js scene that opens by forming Samir's initials "SA" out of particles, then disperses into floating crystal shapes that react to the visitor's cursor. Purpose: make the brand site itself the proof that Samir builds impressive websites.

## Scope

- Hero section only. All other sections keep their current design.
- Existing hero layout (kicker, headline, sub, CTAs) is unchanged; the 3D lives behind the text.
- No changes to `script.js`, existing sections, or the six format demo pages.

## The Scene

**Opening formation (~2.5–3 s):**
- 1,500–2,500 small particles (2–3 px, tuned during build) fly in and assemble into the letterforms "SA" floating in 3D space.
- Letterforms carry a blue (#5b7cff) → mint (#38e8c6) gradient.
- Hero headline fades in after the formation starts so the two moments don't compete.
- Formation plays on every fresh page load.

**Break-apart:**
- After holding "SA" for 1.5 s (default; configurable) — or immediately on first mouse move / scroll — particles disperse.
- Most fade into subtle ambient dust; 8–12 grow into floating crystal shapes (icosahedrons / octahedrons, glass-like, wireframe edges, brand-color tints).

**Steady state:**
- Crystals drift and rotate on individual paths (scene is alive with no input).
- Whole scene tilts/shifts gently with cursor position (depth feel).
- Hover reaction: a crystal near the cursor glows brighter, scales up ~15%, spins faster; eases back on leave.
- Soft dark gradient overlay keeps headline text fully readable.

## Architecture

- **`hero3d.js`** (new file, ES module): entire scene — setup, letterform sampling, particle system, crystals, interaction, teardown. `script.js` untouched.
- **Three.js via CDN, pinned version.** No build step; deploys to GitHub Pages as-is.
- **One `<canvas>` inside the existing `.hero-bg` div.** Current CSS orbs remain in the HTML as the fallback layer beneath the canvas.
- **Letterforms generated in code:** "SA" drawn to an offscreen 2D canvas, pixel positions sampled to place particles. No image or model assets; letters/font changeable in one line.
- **Config block at the top of `hero3d.js`:** particle count, sizes, colors, formation hold time, crystal count, hover glow strength, mobile multipliers.

## Performance & Fallbacks

- **Mobile / touch devices:** ~50% particle count; no cursor tracking — shapes drift on their own and react to touch; simplified crystals if needed for frame rate.
- **Auto-pause:** rendering fully stops when the hero is scrolled off-screen (IntersectionObserver), all devices.
- **Fallback (no WebGL, WebGL failure, or `prefers-reduced-motion`):** canvas is not started/removed; visitors see the current animated-orb hero. No broken states.
- **Load order:** page renders text-first; 3D initializes after. Headline never waits on the scene.

## Verification (definition of done)

1. Chrome desktop: SA forms, holds, disperses; crystals drift; hover glow/scale/spin works; scene tilts with cursor.
2. 375 px mobile viewport: reduced scene runs smoothly; touch reaction works; no horizontal overflow.
3. No console errors on load or during interaction.
4. Scrolling the full page stays smooth; rendering pauses when hero is off-screen (verify via DevTools performance/paint indicators).
5. With WebGL disabled: orb fallback shows, page fully usable.
6. `prefers-reduced-motion: reduce`: static/orb hero, no formation animation.

## Revision 2026-07-12 (after first build review)

Samir reviewed the built version and rejected the crystals ("too corny"). Approved replacement:

- **Crystals removed entirely** (meshes, hover raycast, touch pulse).
- **After the SA holds and explodes**, ~400 of the particles regroup into a **comet** — bright head, trailing tail — that sweeps one loop around the hero and **dives onto the "View Examples" button**, converging on it and fading while the button pulses with a mint glow (3 pulses, CSS animation). Motion directs attention to the conversion action.
- Remaining particles fade to ambient dust as before. Cursor tilt on the scene stays; crystal hover reactions are gone (nothing left to hover).
- Comet landing must track the button's actual on-screen position (computed from its DOM rect, re-derived on resize), not hardcoded coordinates.

## Out of Scope (YAGNI)

- Scroll parallax of the 3D into other sections (declined).
- 3D tilt on service/format cards (declined).
- Click bursts (declined).
- Any changes to copy, other sections, or format demo pages.
