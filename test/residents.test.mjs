import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Neighbours } from '../web/index.js'
import { renderVoices } from '../src/elevenlabs.mjs'
test('witnesses react only with sight, remember the player and resume their routine', () => {
  let crime,
    seen = true
  const town = {
    hour: 10,
    day: 1,
    on: (_, f) => {
      crime = f
      return () => {}
    },
    tell() {},
    places: [
      { kind: 'home', x: 0, z: 0 },
      { kind: 'shop', x: 6, z: 0 },
    ],
    grid: { nearest: () => -1, path: (_, q) => [q], sight: () => seen },
  }
  const a = new Neighbours(town, { count: 1 }),
    player = { x: 0, z: 0, id: 'p' }
  a.update(0.1, player)
  assert.equal(a.people[0].mode, 'work')
  seen = false
  crime({ ...player, who: 'p' })
  assert.equal(a.people[0].trust, 0)
  seen = true
  crime({ ...player, who: 'p' })
  assert.equal(a.talk(player).key, 'scared')
  const s = a.save()
  a.update(25, player)
  a.load(s)
  assert.deepEqual(a.save(), s)
  town.hour = 21
  a.update(25, player)
  assert.equal(a.people[0].mode, 'home')
  assert.equal(a.talk(player).key, 'distrust')
})
test('voice build uses a private key only at build time and caches identical clips', async (t) => {
  const out = await mkdtemp(join(tmpdir(), 'voices-'))
  t.after(() => rm(out, { recursive: true }))
  let calls = 0
  const config = {
    out,
    ids: ['voiceA'],
    key: 'secret',
    script: { hello: 'Cześć' },
    request: async (url, o) => {
      assert.equal(o.headers['xi-api-key'], 'secret')
      calls++
      return new Response('fixture', { headers: { 'content-type': 'audio/mpeg' } })
    },
  }
  const result = await renderVoices(config)
  assert.ok(!JSON.stringify(result).includes('secret'))
  await renderVoices(config)
  assert.equal(calls, 1)
  await assert.rejects(renderVoices({ ...config, key: '' }))
})
test('a resident stops for traffic and dialogue can fall back to subtitles', async () => {
  const { dialogue } = await import('../web/index.js')
  let cars = [{ x: 1, z: 0 }],
    subtitle,
    played = false
  const onLine = dialogue({
    manifest: [{ busy: 'line.mp3' }],
    subtitle: (e) => {
      subtitle = e.text
    },
    audio: (src) => ({
      play: async () => {
        played = src
      },
      pause() {},
    }),
  })
  const town = {
    hour: 10,
    day: 1,
    on: () => () => {},
    places: [
      { kind: 'home', x: 0, z: 0 },
      { kind: 'shop', x: 6, z: 0 },
    ],
    grid: { nearest: () => -1, path: (_, q) => [q], sight: () => true },
  }
  const n = new Neighbours(town, { count: 1, onLine, traffic: () => cars }),
    eye = { x: 0, z: 0 }
  n.update(0.1, eye)
  assert.equal(n.people[0].speed, 0)
  cars = []
  n.update(0.1, eye)
  assert.ok(n.people[0].speed > 0)
  const event = n.talk(eye)
  assert.equal(played, 'line.mp3')
  assert.equal(subtitle, event.text)
  n.update(3, eye)
  n.talk(eye, true)
  assert.equal(n.people[0].trust, 1)
  assert.match(subtitle, /Dziękuję/)
})
