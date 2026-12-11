import { describe, expect, it } from 'vitest'
import { ShotQueue } from './shot-queue'

const NOW = 1_765_000_000_000

describe('ShotQueue', () => {
  it('adds a shot with an id and a time', () => {
    const queue = new ShotQueue()
    const shot = queue.add({ session_id: 's1', path: '/a.png', note: 'hi' }, NOW)
    expect(shot).toMatchObject({ session_id: 's1', path: '/a.png', note: 'hi', queued_at: NOW })
    expect(shot.id).toEqual(expect.any(String))
    expect(queue.count('s1')).toBe(1)
  })

  it('takes all shots of a session in order, one time only', () => {
    const queue = new ShotQueue()
    queue.add({ session_id: 's1', path: '/a.png', note: '' })
    queue.add({ session_id: 's1', path: '/b.png', note: '' })
    expect(queue.take('s1').map((s) => s.path)).toEqual(['/a.png', '/b.png'])
    expect(queue.take('s1')).toEqual([])
    expect(queue.count('s1')).toBe(0)
  })

  it('keeps sessions apart', () => {
    const queue = new ShotQueue()
    queue.add({ session_id: 's1', path: '/a.png', note: '' })
    queue.add({ session_id: 's2', path: '/b.png', note: '' })
    expect(queue.take('s1').map((s) => s.path)).toEqual(['/a.png'])
    expect(queue.count('s2')).toBe(1)
  })

  it('returns an empty list for an unknown session', () => {
    expect(new ShotQueue().take('nope')).toEqual([])
  })
})
