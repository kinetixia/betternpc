---
name: residents
description: "Integrate BetterNPC residents, routines, witnesses and optional prerecorded dialogue into a JavaScript game using Ruckus."
---

# Residents

Locate the existing Town instance, fixed simulation tick, player ID and renderer. Read the BetterNPC README and web/index.js for the current API. Keep the existing map origin and units. Use the existing seed and game clock. Connect traffic positions in metres and velocities in metres per second.

Create one Neighbours instance per town. Render only nearby visible people. Avoid drawing a second crowd for the same population. Bind talk to the game's interaction command and keep subtitles available without audio. Only use the help argument for a completed help action.

Save resident state alongside the town and restore it after Town.load. Dispose the old event subscription before replacing a Neighbours instance. Check that walls block sight, a witness remembers the incident across a save, and unavailable audio leaves subtitles visible.

The optional ElevenLabs build uses environment variables on the build machine. Keep credentials and voice generation out of browser bundles. Use only voices authorized for the project. Generating new clips may incur charges.
