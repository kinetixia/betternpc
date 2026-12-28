import { checkoutCue } from './checkout.js'

// Use this adapter when Town already owns the people array. It never spawns
// a second pedestrian or submits a second police report for a sighting.
const names = ['Alex', 'Sam', 'Morgan', 'Taylor', 'Casey', 'Robin', 'Jamie', 'Kim']
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const alive = (q) => q && q.health > 0 && !q.down && q.does !== 'down'
const calm = (q) => alive(q) && ['walk', 'stand', 'idle'].includes(q.does) && !q.call
const direction = (q, p) => Math.atan2(q.x - p.x, q.z - p.z)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const hash = (s) => [...String(s)].reduce((a, c) => (Math.imul(a, 33) + c.charCodeAt(0)) >>> 0, 7)
export const localLines = Object.freeze({
  morning: 'Good morning!',
  day: 'Hello! How is your day going?',
  night: 'Good evening.',
  clerk: 'Hello! Cash or card?',
  next: 'Next, please.',
  wait: 'I only came in for one thing.',
  again: 'Good to see you again!',
  distrust: 'I remember what happened. Please leave.',
  stop: 'Put that back!',
  warn: 'Watch out!',
})
export function lineSlot(counter, front, index, attempt = 0) {
  const dx = front[0] - counter[0],
    dz = front[1] - counter[1],
    length = Math.hypot(dx, dz) || 1
  const step = (index * 0.98 + attempt * 0.23) / length
  return [front[0] + dx * step, front[1] + dz * step]
}
export function counterStyle(index) {
  if (index === 0) return { top: '#be2732', cut: 'tee' }
  if (index === 1)
    return { top: '#1b1b20', bottom: '#52677d', hat: '#20222b', long: false, cut: 'hoodie', trousers: 'denim' }
  return {}
}
export class TownResidents {
  constructor(
    town,
    {
      onLine = () => {},
      sameSpace = () => true,
      clear = () => true,
      hour = () => town.hour,
      names: roster = names,
      lines = {},
      style = counterStyle,
      nameOf,
      talkRange = 2.65,
      sightRange = 28,
      halfFov = 1.25,
      memorySeconds = 1800,
      maxVisitors = 16,
    } = {}
  ) {
    Object.assign(this, { town, onLine, sameSpace, clear, hour })
    this.names = roster?.length ? [...roster] : names
    this.lines = { ...localLines, ...lines }
    Object.assign(this, { style, nameOf, talkRange, sightRange, halfFov, memorySeconds })
    this.maxVisitors = Number.isFinite(maxVisitors) ? Math.max(1, Math.floor(maxVisitors)) : 16
    this.counters = new Map()
    this.speaking = new WeakMap()
    this.local = new WeakMap()
    this.nextWarning = 0
    this.off = [
      town.on('noticed', (e) => {
        const q = town.people.find((o) => o.id === e.person)
        if (!alive(q) || q.role === 'officer') return
        this.remember(q, e.who)
        if (q.role === 'clerk' && e.kind === 'shoplifting') this.say(q, 'stop')
      }),
      town.on('clerk', (e) => {
        if (e.does !== 'handsup') return
        const list = this.counters.get(e.place)
        if (!list) return
        const player =
          e.who != null
            ? town.players.find((p) => p.id === e.who)
            : town.players.find((p) => town.doing(p)?.target === e.place) ||
              (town.players.length === 1 ? town.players[0] : null)
        for (const q of list) {
          if (!alive(q) || !town.people.includes(q) || ['call', 'flee', 'cower'].includes(q.does)) continue
          if (!player || !this.canSee(q, player)) continue
          this.remember(q, player.id)
          q.does = 'freeze'
          q.counterAt = town.time
          q.eye = player.id
          q.until = town.time + 40
        }
      }),
    ]
  }
  // Only identifiers are attached to a Town actor. A group reference would
  // make Town.save cyclic. A returning clerk remembers earlier visits.
  bind(place, list, checkout = true) {
    this.counters.set(place.id, list)
    if (!checkout) return
    list.forEach((q, i) => {
      q.counterPlace = place.id
      q.counterSlot = i
      q.counterAt = this.town.time
      Object.assign(q, this.style(i, q, place))
    })
  }
  unbind(id) {
    this.counters.delete(id)
  }
  record(q, id) {
    const store = this.history(q)
    const visits = (store.visits ??= [])
    const i = visits.findIndex((v) => v.id === id)
    if (i >= 0) return visits[i]
    if (visits.length >= this.maxVisitors) visits.splice(0, visits.length - this.maxVisitors + 1)
    const entry = { id, met: 0 }
    visits.push(entry)
    return entry
  }
  history(q) {
    if (q.role === 'clerk' && q.place != null) {
      const store = this.town.recall(q.place)
      return (store.resident ??= { met: 0 })
    }
    if (!this.local.has(q)) this.local.set(q, { met: 0 })
    return this.local.get(q)
  }
  name(q) {
    return this.nameOf?.(q) ?? q.name ?? this.names[hash(q.role === 'clerk' ? q.place : q.id) % this.names.length]
  }
  say(q, key) {
    const line = {
      id: q.id,
      name: this.name(q),
      voice: hash(q.id) % 2,
      key,
      text: typeof this.lines[key] === 'function' ? this.lines[key](q, this.town) : this.lines[key],
    }
    this.onLine(line)
    return line
  }
  remember(q, who) {
    this.speaking.delete(q)
    const memory = this.record(q, who)
    memory.who = who
    memory.until = this.town.time + this.memorySeconds
  }
  clearLine(q, p) {
    return this.sameSpace(q, p) && this.clear(q, p) && this.town.grid.sight(q.x, q.z, p.x, p.z)
  }
  canSee(q, p) {
    if (!alive(q) || distance(q, p) > this.sightRange) return false
    if (distance(q, p) > 1.3 && Math.abs(wrap(direction(q, p) - q.a)) > this.halfFov) return false
    return this.clearLine(q, p)
  }
  nearby(player, max = this.talkRange) {
    let best
    for (const q of this.town.people) {
      if (!calm(q) || this.speaking.get(q)?.until > this.town.time || !['civil', 'clerk'].includes(q.role)) continue
      const d = distance(q, player)
      if (d <= max && this.clearLine(q, player)) {
        max = d
        best = q
      }
    }
    return best
  }
  talk(player, q = this.nearby(player)) {
    if (
      !q ||
      !this.town.people.includes(q) ||
      player.armed ||
      player.car ||
      !calm(q) ||
      distance(player, q) > this.talkRange ||
      !this.clearLine(q, player)
    )
      return
    const now = this.town.time,
      memory = this.record(q, player.id)
    if (memory.pause > now) return
    const hour = this.hour()
    const key =
      memory.who === player.id && memory.until > now
        ? 'distrust'
        : memory.met
          ? 'again'
          : q.role === 'clerk'
            ? 'clerk'
            : q.counterPlace
              ? 'wait'
              : hour < 7 || hour >= 19
                ? 'night'
                : hour < 11
                  ? 'morning'
                  : 'day'
    memory.met++
    memory.pause = now + 2.6
    this.speaking.set(q, { target: player, until: memory.pause })
    if (q.does === 'walk' || q.does === 'idle') {
      q.does = 'stand'
      q.until = memory.pause
      q.speed = 0
    }
    return this.say(q, key)
  }
  cue(q, player) {
    const now = this.town.time,
      s = this.speaking.get(q)
    if (s && s.until > now && calm(q) && distance(s.target, q) < 3.6 && this.clearLine(q, s.target)) {
      return {
        pose: 'explain',
        yaw: Math.max(-0.84, Math.min(0.84, wrap(direction(q, s.target) - q.a))),
        nod: 0.075 * Math.sin(now * 8),
      }
    }
    const group = this.counters.get(q.counterPlace)
    if (!group) return
    const target = distance(q, player) < 3.2 && this.clearLine(q, player) ? player : group[q.counterSlot ? 0 : 1]
    if (target === player || (alive(target) && this.town.people.includes(target) && this.sameSpace(q, target)))
      return checkoutCue(q, target, now, q.counterAt, q.counterSlot)
  }
  // Check the swept segment, not only the car's future position. Do not
  // interrupt an emergency or make a pedestrian warn about a receding car.
  traffic(car) {
    const now = this.town.time
    if (!car || now < this.nextWarning) return
    const { vx, vz } = car,
      v2 = vx * vx + vz * vz
    if (!(v2 > 16)) return
    for (const q of this.town.people) {
      if (q.role !== 'civil' || !calm(q) || q.counterPlace) continue
      const dx = q.x - car.x,
        dz = q.z - car.z,
        eta = (dx * vx + dz * vz) / v2
      if (
        eta < 0.08 ||
        eta > 0.95 ||
        dx * dx + dz * dz > 225 ||
        Math.hypot(dx - vx * eta, dz - vz * eta) > 1.65 ||
        !this.canSee(q, car)
      )
        continue
      if (q.does === 'walk') {
        q.does = 'stand'
        q.speed = 0
        q.until = now + 0.9
      }
      q.a = direction(q, car)
      this.nextWarning = now + 4
      return this.say(q, 'warn')
    }
  }
  dispose() {
    for (const off of this.off) off()
    this.off = []
    this.counters.clear()
  }
}
