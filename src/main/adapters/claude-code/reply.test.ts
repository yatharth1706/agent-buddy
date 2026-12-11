import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { ShotQueue } from '../../store/shot-queue'
import { mapClaudeEvent } from './map-event'
import { buildClaudeReply } from './reply'

const SESSION = '11111111-2222-3333-4444-555555555555'

function fixture(name: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(__dirname, 'fixtures', `${name}.json`), 'utf8'))
}

let queue: ShotQueue

function reply(payload: Record<string, unknown>): ReturnType<typeof buildClaudeReply> {
  const event = mapClaudeEvent(payload)
  if (!event) throw new Error('fixture did not map')
  return buildClaudeReply(event, payload, (id) => queue.take(id))
}

beforeEach(() => {
  queue = new ShotQueue()
})

describe('Stop hook', () => {
  it('returns "block" with the queued screenshot path and note', () => {
    queue.add({ session_id: SESSION, path: '/shots/a.png', note: 'Fix this button' })

    const result = reply(fixture('stop'))

    expect(result).toEqual({ decision: 'block', reason: expect.any(String) })
    const reason = (result as { reason: string }).reason
    expect(reason).toContain('/shots/a.png')
    expect(reason).toContain('Fix this button')
    expect(queue.count(SESSION)).toBe(0)
  })

  it('does not block a second time', () => {
    queue.add({ session_id: SESSION, path: '/shots/a.png', note: '' })
    reply(fixture('stop'))
    expect(reply(fixture('stop'))).toBeNull()
  })

  it('does not block when stop_hook_active is true, and keeps the shot', () => {
    queue.add({ session_id: SESSION, path: '/shots/a.png', note: '' })
    expect(reply({ ...fixture('stop'), stop_hook_active: true })).toBeNull()
    expect(queue.count(SESSION)).toBe(1)
  })

  it('returns null when no shot is queued', () => {
    expect(reply(fixture('stop'))).toBeNull()
  })

  it('delivers all queued shots in one block', () => {
    queue.add({ session_id: SESSION, path: '/shots/a.png', note: '' })
    queue.add({ session_id: SESSION, path: '/shots/b.png', note: '' })
    const reason = (reply(fixture('stop')) as { reason: string }).reason
    expect(reason).toContain('/shots/a.png')
    expect(reason).toContain('/shots/b.png')
  })

  it('does not deliver a shot of another session', () => {
    queue.add({ session_id: 'other', path: '/shots/a.png', note: '' })
    expect(reply(fixture('stop'))).toBeNull()
    expect(queue.count('other')).toBe(1)
  })
})

describe('UserPromptSubmit hook', () => {
  it('adds the queued shot as extra context', () => {
    queue.add({ session_id: SESSION, path: '/shots/a.png', note: 'Look here' })

    const result = reply(fixture('user-prompt-submit'))

    expect(result).toEqual({
      hookSpecificOutput: {
        hookEventName: 'UserPromptSubmit',
        additionalContext: expect.stringContaining('/shots/a.png')
      }
    })
    expect(queue.count(SESSION)).toBe(0)
  })
})

describe('other hooks', () => {
  it.each(['session-start', 'pre-tool-use', 'notification', 'session-end'])(
    '%s returns null and keeps the shot',
    (name) => {
      queue.add({ session_id: SESSION, path: '/shots/a.png', note: '' })
      expect(reply(fixture(name))).toBeNull()
      expect(queue.count(SESSION)).toBe(1)
    }
  )
})
