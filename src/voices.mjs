import { renderVoices } from './elevenlabs.mjs'
await renderVoices({
  ids: (process.env.ELEVENLABS_VOICE_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  key: process.env.ELEVENLABS_API_KEY,
  out: process.argv[2] ?? 'voices',
})
