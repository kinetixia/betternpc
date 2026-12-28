---
name: residents
description: "Integrate BetterNPC residents, routines, witnesses and optional prerecorded dialogue into a JavaScript game using Ruckus."
---

# Residents

Locate the existing Town instance, fixed simulation tick, player ID and renderer. Read the BetterNPC README and web/index.js for the current API. Keep the existing map origin and units. Use the existing seed and game clock. Connect traffic positions in metres and velocities in metres per second.

For a dedicated population create one Neighbours instance per town. Render only nearby visible people. Avoid drawing a second crowd for the same population. Bind talk to the game's interaction command and keep subtitles available without audio. Only use the help argument for a completed help action.

Save resident state alongside the town and restore it after Town.load. Dispose the old event subscription before replacing a Neighbours instance. Check that walls block sight, a witness remembers the incident across a save, and unavailable audio leaves subtitles visible.

The optional ElevenLabs build uses environment variables on the build machine. Keep credentials and voice generation out of browser bundles. Use only voices authorized for the project. Generating new clips may incur charges.

## Games with existing Town actors

Check whether the game already fills town.people before choosing a population mode. If so, create one TownResidents adapter instead of a second population. Read web/live.js and web/checkout.js. Own NPC reactions, gestures, dialogue, queue placement and CrowdBudget here. Use the same maxNear across devices and omit frame. Pass checkoutPoses through the renderer's extraPoses option. Skip interrupted gestures during injuries, flight or phone calls. Bind each room roster once and unbind it on eviction. Test first conversation, reunion, distrust after a witnessed event and the difference between approaching and receding traffic.

Ruckus owns recognition of shops, available crimes, stolen inventory, police calls, alarms and pursuit. TownResidents consumes noticed and clerk events. Do not send duplicate reports or infer a crime from a gesture. Use the host's room check and collision ray as well as grid.sight. Import gameplay from the web entry point. Copy every JS file in web together.

Take names, lines and styling from the host locale. Use stable actor and player IDs. Set memorySeconds and maxVisitors to match session length and population. Verify two visitors to the same counter have independent histories. For TownResidents supply nameOf and style if the host already has its own character system.
