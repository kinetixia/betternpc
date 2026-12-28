// Only select render detail. Simulation, witness state and collision stay in Town.
export class CrowdBudget {
  constructor({ frame = null, maxNear = 5, range = 150 } = {}) {
    this.frame = frame
    this.maxNear = Math.max(0, Math.floor(maxNear))
    this.range = Math.max(0, range)
    this.begin()
  }
  begin(driving = false) {
    const level = this.frame?.level ?? 1
    this.limit = Math.max(0, this.maxNear - (level - 1) - Number(driving))
    this.far = this.range * (1 - 0.15 * (level - 1))
    this.used = 0
  }
  visible(distance, facing) {
    return distance <= 12 || (distance <= this.far && facing > 0.06)
  }
  // Call nearest first. Keep an existing rig a little longer at the boundary.
  detail(distance, retained = false) {
    if (this.used >= this.limit || distance > (retained ? 36 : 30)) return false
    this.used++
    return true
  }
}
