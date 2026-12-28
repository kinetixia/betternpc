import test from 'node:test'
import assert from 'node:assert/strict'
import { TownResidents, lineSlot } from '../web/index.js'
function fixture() {
  const ears = new Map(),
    people = [],
    memory = {}
  const town = {
    people,
    players: [{ id: 'p', x: 0, z: -2 }],
    time: 0,
    hour: 12,
    on(name, fn) {
      ears.set(name, fn)
      return () => ears.delete(name)
    },
    recall(key) {
      return (memory[key] ??= {})
    },
    grid: { sight: () => true },
    doing: () => null,
  }
  const clerk = { id: 'a', place: 'shop', x: 0, z: 0, a: 0, role: 'clerk', speed: 0, does: 'stand', health: 100 }
  people.push(clerk)
  const list = new TownResidents(town)
  list.bind({ id: 'shop' }, people)
  return { town, clerk, player: town.players[0], list, ears }
}
test('visible staff remember the actual shopper after reloading the room, without a second crowd', () => {
  const { town, clerk, player, list, ears } = fixture()
  assert.deepEqual(lineSlot([0, 0], [1, 0], 1), [1.98, 0])
  assert.equal(list.talk(player).key, 'clerk')
  assert.equal(list.talk(player), undefined)
  assert.equal(list.cue(clerk, player).pose, 'explain')
  assert.equal(town.people.length, 1)
  assert.doesNotThrow(() => JSON.stringify(town.people))
  town.time += 3
  const replacement = { ...clerk, id: 'next' }
  town.people = [replacement]
  list.bind({ id: 'shop' }, town.people)
  assert.equal(list.talk(player).key, 'again')
  ears.get('noticed')({ person: 'next', who: 'p', kind: 'shoplifting' })
  town.time += 3
  assert.equal(list.talk(player).key, 'distrust')
  list.dispose()
  assert.equal(ears.size, 0)
})
test('alarm response respects walls, facing, and incoming calls', () => {
  const { town, clerk, player, list, ears } = fixture(),
    alarm = () => ears.get('clerk')({ place: 'shop', who: player.id, does: 'handsup' })
  town.grid.sight = () => false
  assert.equal(list.nearby(player), undefined)
  alarm()
  assert.equal(clerk.does, 'stand')
  town.grid.sight = () => true
  clerk.a = Math.PI
  alarm()
  assert.equal(clerk.does, 'stand')
  clerk.a = 0
  clerk.does = 'call'
  alarm()
  assert.equal(clerk.does, 'call')
  clerk.does = 'stand'
  alarm()
  assert.equal(clerk.does, 'freeze')
  assert.equal(list.cue(clerk, player).pose, 'recoil')
  town.time = 1
  assert.equal(list.cue(clerk, player).pose, 'surrender')
})
test('approaching, visible vehicle triggers a single warning and a pause', () => {
  const { clerk: q, list } = fixture()
  Object.assign(q, { role: 'civil', counterPlace: null, does: 'walk' })
  const car = { x: 0, z: -8, vx: 0, vz: -12 }
  assert.equal(list.traffic(car), undefined)
  car.vz = 12
  assert.equal(list.traffic(car).key, 'warn')
  assert.equal(q.does, 'stand')
  assert.equal(list.traffic(car), undefined)
})
test('a different visitor inherits neither familiarity nor blame, and dialogue can be localized', () => {
  const { town, player, list, clerk, ears } = fixture()
  list.dispose()
  const actor = new TownResidents(town, { names: ['Lee'], lines: { clerk: (q) => 'Bonjour ' + q.id }, maxVisitors: 2 })
  actor.bind({ id: 'shop' }, [clerk])
  ears.get('noticed')({ person: clerk.id, who: player.id, kind: 'shoplifting' })
  const other = { ...player, id: '__proto__' }
  const greeting = actor.talk(other)
  assert.equal(greeting.name, 'Lee')
  assert.equal(greeting.text, 'Bonjour a')
  town.time += 3
  assert.equal(actor.talk(player).key, 'distrust')
  town.time += 3
  actor.talk({ ...player, id: 'third' })
  assert.equal(town.recall('shop').resident.visits.length, 2)
  actor.dispose()
})
