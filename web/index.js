export const lines = {
  hello: 'Dobry wieczór. Ostrożnie, chodnik jest oblodzony.',
  again: 'O, znowu się spotykamy! Jak minął dzień?',
  busy: 'Przepraszam, spieszę się do pracy.',
  shop: 'Jeszcze tylko po chleb i wracam do domu.',
  scared: 'Proszę się odsunąć! Dzwonię po pomoc!',
  distrust: 'Pamiętam, co się stało. Proszę mnie zostawić.',
  warn: 'Uwaga, samochód!',
  thanks: 'Dziękuję za pomoc. Zapamiętam to.',
}
const names = ['Iga', 'Olek', 'Zofia', 'Jacek', 'Nina', 'Jan', 'Maja', 'Piotr', 'Ela', 'Marek', 'Ada', 'Leon']
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const aim = (p, q) => Math.atan2(p.x - q.x, p.z - q.z)
const point = ({ x, z }) => ({ x, z })

export class Neighbours {
  constructor(town, { count = 24, seed = 1, onLine = () => {}, traffic = () => [], range = 90, names: roster = names, lines: phrases = {} } = {}) {
    this.lines = { ...lines, ...phrases }
    if (!roster?.length) roster = names
    this.town = town
    this.onLine = onLine
    this.traffic = traffic
    this.range = range
    this.time = 0
    this.cursor = 0
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const pick = (list) => list[Math.floor(random() * list.length)]
    const places = town.places.filter((p) => !p.squares && Number.isFinite(p.x) && Number.isFinite(p.z))
    if (!places.length) throw Error('BetterNPC needs at least one reachable place')
    const group = (predicate) => {
      const pool = places.filter(predicate)
      return pool.length ? pool : places
    }
    const homes = group((p) => p.kind === 'home'),
      shops = group((p) => ['shop', 'bakery', 'food', 'supermarket'].includes(p.kind)),
      jobs = group((p) => p.kind !== 'home')
    this.people = Array.from({ length: count }, (_, i) => {
      const home = point(pick(homes)),
        work = point(pick(jobs)),
        shop = point(pick(shops))
      const n = town.grid.nearest(home.x + random() * 5 - 2.5, home.z + random() * 5 - 2.5, 'walk')
      const start = n < 0 ? home : { x: town.grid.x(n), z: town.grid.z(n) }
      return {
        id: 'resident-' + i,
        name: roster[i % roster.length],
        voice: i % 2,
        ...start,
        home,
        work,
        shop,
        shift: random() * 2 - 1,
        pace: 1.05 + random() * 0.6,
        caution: random(),
        trust: 0,
        met: 0,
        memory: [],
        phase: 0,
        angle: 0,
        speed: 0,
        pause: 0,
        fear: 0,
        next: 0,
        mode: 'home',
        route: [],
        goal: null,
      }
    })
    this.off = town.on('crime', (e) => {
      const source = Number.isFinite(e.x) ? e : town.who(e.who)
      if (!source) return
      for (const p of this.people) {
        if (
          distance(p, source) > 28 ||
          !this.sees(p, source) ||
          (distance(p, source) > 1.3 && Math.cos(aim(p, source) - p.angle) < 0.32) ||
          town.observes?.({ ...p, a: p.angle }, source.x, source.z) === false
        )
          continue
        p.memory.push({ who: e.who, day: town.day, kind: e.kind, time: this.time })
        if (p.memory.length > 8) p.memory.shift()
        p.fear = this.time + 6 + 6 * p.caution
        p.trust = Math.max(-5, p.trust - 2)
        p.pause = 0
        p.goal = null
        const safe = [p.home, p.work, p.shop].sort((a, b) => distance(b, source) - distance(a, source))[0]
        p.safe = safe
        if ((p.lastCall ?? -30) + 15 <= this.time && town.witness?.(p, e, 4 + p.caution * 5)) p.lastCall = this.time
        town.tell('witness', { resident: p.id, who: e.who, kind: e.kind, x: p.x, z: p.z })
      }
    })
  }
  sees(p, q) {
    return this.town.grid.sight(p.x, p.z, q.x, q.z)
  }
  nearby(eye, max = 3) {
    let best
    for (const p of this.people) {
      const d = distance(p, eye)
      if (d <= max && this.sees(p, eye)) {
        max = d
        best = p
      }
    }
    return best
  }
  talk(eye, help = false) {
    const p = this.nearby(eye)
    if (!p || p.pause > this.time) return null
    if (help) p.trust = Math.min(5, p.trust + 1)
    const knownThreat = p.memory.some((m) => m.who === eye.id && this.time - m.time < 1800)
    const key =
      p.fear > this.time
        ? 'scared'
        : help
          ? 'thanks'
          : knownThreat && p.trust < 0
            ? 'distrust'
            : p.met
              ? 'again'
              : p.mode === 'shop'
                ? 'shop'
                : p.mode === 'work'
                  ? 'busy'
                  : 'hello'
    p.met++
    p.pause = this.time + 2.6
    p.angle = aim(p, eye)
    p.speed = 0
    const event = { id: p.id, name: p.name, voice: p.voice, key, text: this.lines[key] }
    this.onLine(event)
    return event
  }
  update(dt, eye) {
    if (!(dt > 0 && Number.isFinite(dt))) return
    this.time += dt
    const cars = this.traffic(),
      grid = this.town.grid
    let paths = 2
    for (let i = 0; i < this.people.length; i++) {
      const p = this.people[(this.cursor + i) % this.people.length]
      if (this.time < p.next) continue
      const d = distance(p, eye),
        step = Math.min(0.5, this.time - (p.updated ?? 0))
      p.updated = this.time
      p.interval = d < 18 ? 0 : d < this.range ? 0.125 : 1
      p.next = this.time + p.interval
      if (p.pause > this.time) continue
      const hour = this.town.hour - p.shift
      const mode = p.fear > this.time ? 'safe' : hour < 7.5 || hour >= 19 ? 'home' : hour < 16 ? 'work' : 'shop'
      if (d > this.range * 2) {
        if (mode !== p.mode) {
          Object.assign(p, point(p[mode]))
          p.route = []
          p.goal = null
        }
        p.mode = mode
        p.speed = 0
        continue
      }
      if (mode !== p.mode) p.arrived = false
      p.mode = mode
      if (p.goal !== mode) {
        p.speed = 0
        if (!paths) continue
        paths--
        p.route = grid.path(p, p[mode], 'walk', 6000) ?? []
        p.goal = mode
      }
      const q = p.route[0]
      if (!q) {
        if (!p.arrived && distance(p, p[mode]) < 3) {
          p.arrived = true
          this.town.tell('arrival', { resident: p.id, activity: mode, x: p.x, z: p.z })
        }
        if (d < 3 && this.sees(p, eye)) p.angle = aim(p, eye)
        p.speed = 0
        continue
      }
      const gap = distance(p, q)
      if (gap < 0.08) {
        p.route.shift()
        continue
      }
      const danger = cars.some((c) => Math.hypot(p.x - c.x - (c.vx || 0) * 0.6, p.z - c.z - (c.vz || 0) * 0.6) < 2.6)
      if (d < 1.6 && mode !== 'safe' && distance(q, eye) < gap && this.sees(p, eye)) {
        p.angle = aim(p, eye)
        p.speed = 0
        continue
      }
      if (danger) {
        if (d < 6 && p.speed > 0.5 && (p.warned ?? -10) + 8 < this.time) {
          this.onLine({ id: p.id, name: p.name, voice: p.voice, key: 'warn', text: this.lines.warn })
          p.warned = this.time
        }
        p.speed = 0
        continue
      }
      p.angle = aim(p, q)
      p.speed = Math.min(p.pace * (mode === 'safe' ? 2.8 : 1), p.speed + step * 4)
      const delta = Math.min(gap, p.speed * step)
      p.x += ((q.x - p.x) * delta) / gap
      p.z += ((q.z - p.z) * delta) / gap
      p.phase += delta
    }
    this.cursor = (this.cursor + 2) % Math.max(1, this.people.length)
  }
  save() {
    return structuredClone({ version: 1, time: this.time, cursor: this.cursor, people: this.people })
  }
  load(state) {
    if (state?.version !== 1 || !Array.isArray(state.people)) throw Error('Invalid neighbourhood')
    const { time, cursor, people } = structuredClone(state)
    Object.assign(this, { time, cursor, people })
  }
  dispose() {
    this.off()
  }
}

export function dialogue({ manifest = {}, subtitle = () => {}, audio = (src) => new Audio(src) } = {}) {
  let current
  return (event) => {
    current?.pause()
    subtitle(event)
    const src = manifest[event.voice]?.[event.key] ?? manifest[0]?.[event.key]
    if (!src) return
    current = audio(src)
    current.play().catch(() => {})
  }
}

export { TownResidents, lineSlot, counterStyle, localLines } from './live.js'
export { checkoutCue, checkoutPoses, lookAtCounter } from './checkout.js'
export { CrowdBudget } from './budget.js'
