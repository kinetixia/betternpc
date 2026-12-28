# BetterNPC

A local population simulation for a Ruckus town. Each resident has a stable ID, home, workplace, shopping destination, daily schedule and memory of nearby events. Residents turn to speak, react to approaching vehicles and seek safety after witnessing a crime. The simulation budgets two path requests per update and updates distant residents less often.

```js
import { Neighbours, dialogue } from './betternpc/web/index.js'

const residents = new Neighbours(town, {
  seed: 34,
  count: 24,
  traffic: () => cars,
  onLine: dialogue({ manifest, subtitle: line => showCaption(line.name, line.text) })
})
// On each simulation tick
residents.update(1 / 60, player)
// On interaction
residents.talk(player)
// At a checkpoint
const saved = residents.save()
residents.load(saved)
// On scene shutdown
residents.dispose()
```

The player needs x, z and a stable id. Cars use x and z in metres and vx and vz in metres per second. Pass true as the second argument to talk after the player helps a resident. Each people entry exposes position, angle, speed and walking phase for a character renderer.

## Polish speech

Subtitles work without network access. The optional generator uses ElevenLabs text to speech during a build. Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_IDS in a private environment, with one or more authorized voice IDs separated by commas. Never place the key in client code. Check costs and voice rights before generating audio. The first run can make one paid request per unique line and voice. Existing clips are reused.

```sh
npm run voices -- ../ferret/.ferret/town/voices
```

The HTTP demo loads voices/manifest.json with the voices query parameter. A missing clip falls back to subtitles. A missing second voice uses the first voice. The standalone HTML uses subtitles. No model or secret is shipped to the browser. The speech test uses a mock response.

Run `npm test` with Node 20 or newer. No packages are required.

## Integrating an existing cast (0.2.0)

Choose one owner for each actor. Use Neighbours for a new population or TownResidents when the Ruckus Town already spawns people. The adapter borrows Town actors and never creates a second group, case or emergency call. It listens to confirmed observations and register incidents. Town handles the crime, the stolen goods and the police.

```js
import { TownResidents, CrowdBudget, checkoutPoses, lookAtCounter } from './betternpc/web/index.js'
const residents = new TownResidents(town, {
  onLine: line => subtitle(line.name, line.text),
  sameSpace: (a, b) => roomAt(a) === roomAt(b),
  clear: (a, b) => unobstructed(a, b)
})
const budget = new CrowdBudget({ maxNear: 5 })
residents.bind(place, [clerk, ...customers])
// In the interaction handler
residents.talk(player)
// After the base animation, use a separate state object per actor
const cue = residents.cue(actor, player)
model.update(actor, spot, dt, distance, cue?.pose)
lookAtCounter(headBone, state, cue, dt)
```

Pass checkoutPoses as extraPoses to Ruckus kimpactModels. Set up the roster before clothing the models. lineSlot(counter,front,index,attempt) proposes positions in metres for a queue. Check room bounds, collision and spacing before adding an actor. Bind with a false third argument for ordinary stores without a queue. Call traffic({ x, z, vx, vz }) with velocity in m/s to warn about an approaching car. Unbind a store by ID when unloading. Call dispose on scene shutdown. Rebind restored actors after loading Town. Clerk familiarity is stored in Town memory by place. Street conversations last for the lifetime of that actor. Live dialogue uses the localLines dictionary and works without audio or a service.

Both population modes accept a names array and a lines dictionary. Neighbours keeps the original Polish voice pack as fallback. TownResidents accepts strings or functions of (actor, town) for each line. Its hooks nameOf(actor) and style(slot, actor, place) allow a custom cast. Tune talkRange and sightRange in metres, halfFov in radians and memorySeconds in game time. Each resident keeps a bounded history for maxVisitors different player IDs (16 by default). Keep stable player IDs across reloads.
