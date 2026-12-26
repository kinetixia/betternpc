import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { lines } from '../web/index.js'

// Build-time only. The browser receives a list of static clips and never receives credentials.
export async function renderVoices({
  ids,
  key,
  out,
  request = fetch,
  script = lines,
  model = 'eleven_multilingual_v2',
}) {
  if (!key || !ids.length || ids.some((id) => !/^[a-zA-Z0-9_-]+$/.test(id)))
    throw Error('Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_IDS in the build environment')
  await mkdir(out, { recursive: true })
  const manifest = []
  for (const id of ids) {
    const clips = {}
    for (const [name, text] of Object.entries(script)) {
      const body = JSON.stringify({ text, model_id: model, language_code: 'pl' })
      const file =
        createHash('sha256')
          .update(id + body)
          .digest('hex') + '.mp3'
      const path = join(out, file)
      if (
        !(await readFile(path).then(
          (b) => b.length,
          () => 0
        ))
      ) {
        const res = await request(
          'https://api.elevenlabs.io/v1/text-to-speech/' + id + '?output_format=mp3_44100_128',
          {
            method: 'POST',
            headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
            body,
            signal: AbortSignal.timeout(30000),
          }
        )
        if (!res.ok || !res.headers.get('content-type')?.startsWith('audio/'))
          throw Error('ElevenLabs did not return audio (HTTP ' + res.status + ')')
        const bytes = new Uint8Array(await res.arrayBuffer())
        if (!bytes.length) throw Error('Empty voice clip')
        await writeFile(path + '.tmp', bytes)
        await rename(path + '.tmp', path)
      }
      clips[name] = 'voices/' + file
    }
    manifest.push(clips)
  }
  await writeFile(join(out, 'manifest.json'), JSON.stringify(manifest))
  return manifest
}
