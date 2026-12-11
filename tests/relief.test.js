import test from 'node:test'
import assert from 'node:assert/strict'
import { mountainRange } from '../src/relief.js'
import { boundary } from '../src/land.js'

const { pos, idx, exposure, sectors, cols, rows } = mountainRange()

test('Mountain relief wraps at north and stays beyond the playable area', () => {
  const strips = sectors * cols
  assert.equal(pos.length, 3 * strips * (rows + 1))
  assert.equal(idx.length, 6 * strips * rows)
  assert.ok(idx.every((id) => id < pos.length / 3))
  assert.equal(idx[(strips - 1) * rows * 6 + 1], 0)
  assert.equal(idx.at(-2), rows)
  for (let i = 0; i < strips; i++) {
    const first = i * (rows + 1) * 3
    assert.ok(Math.hypot(pos[first], pos[first + 2]) > boundary)
  }
})

test('All mountain vertices have finite positions and bounded sunlight, including the outer rim', () => {
  assert.equal(exposure.length, pos.length / 3)
  assert.ok(pos.every(Number.isFinite))
  assert.ok(exposure.every((value) => value >= 0 && value <= 1))
  assert.ok(exposure.some((value) => value === 0))
  assert.ok(exposure.some((value) => value === 1))
})
