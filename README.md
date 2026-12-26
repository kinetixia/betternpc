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
