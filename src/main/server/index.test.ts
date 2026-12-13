import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FastifyInstance, LightMyRequestResponse } from 'fastify'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { SessionEvent } from '../../shared/types'
import { ShotQueue } from '../store/shot-queue'
import { buildServer } from '.'

const SESSION = '11111111-2222-3333-4444-555555555555'
const HOST = '127.0.0.1:47821'

function fixture(name: string): Record<string, unknown> {
  const dir = join(__dirname, '../adapters/claude-code/fixtures')
  return JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'))
}

let queue: ShotQueue
let events: SessionEvent[]
let server: FastifyInstance

function postEvent(payload: unknown, agent = 'claude-code'): Promise<LightMyRequestResponse> {
  return server.inject({
    method: 'POST',
    url: `/events?agent=${agent}`,
    headers: { host: HOST },
    payload: payload as Record<string, unknown>
  })
}

beforeEach(() => {
  queue = new ShotQueue()
  events = []
  server = buildServer({ queue, onEvent: (e) => events.push(e), debugRoutes: true })
})

afterEach(() => server.close())

describe('POST /events', () => {
  it('reports the event and sends no body when there is no reply', async () => {
    const res = await postEvent(fixture('pre-tool-use'))
    expect(res.statusCode).toBe(204)
    expect(res.body).toBe('')
    expect(events).toMatchObject([{ kind: 'tool-use', last_action: 'Editing auth.py' }])
  })

  it('sends the adapter reply for a Stop with a queued shot', async () => {
    queue.add({ session_id: SESSION, path: '/shots/a.png', note: '' })
    const res = await postEvent(fixture('stop'))
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ decision: 'block' })
  })

  it('ignores events that the adapter does not use', async () => {
    const res = await postEvent({ ...fixture('stop'), hook_event_name: 'PostToolUse' })
    expect(res.statusCode).toBe(204)
    expect(events).toEqual([])
  })

  it('rejects an unknown agent', async () => {
    expect((await postEvent(fixture('stop'), 'nope')).statusCode).toBe(400)
  })

  it('rejects a body that is not JSON', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/events?agent=claude-code',
      headers: { host: HOST, 'content-type': 'text/plain' },
      payload: 'hello'
    })
    expect(res.statusCode).toBe(415)
  })

  it('rejects a request for another host name', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/events?agent=claude-code',
      headers: { host: 'evil.example:47821' },
      payload: fixture('stop')
    })
    expect(res.statusCode).toBe(403)
  })
})

describe('POST /debug/queue', () => {
  it('queues a shot that the next Stop delivers', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/debug/queue',
      headers: { host: HOST },
      payload: { session_id: SESSION, path: '/shots/a.png', note: 'Look' }
    })
    expect(res.statusCode).toBe(201)
    expect((await postEvent(fixture('stop'))).json().reason).toContain('/shots/a.png')
  })

  it('rejects a request without a path', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/debug/queue',
      headers: { host: HOST },
      payload: { session_id: SESSION }
    })
    expect(res.statusCode).toBe(400)
  })

  it('does not exist when debug routes are off', async () => {
    const plain = buildServer({ queue, onEvent: () => {} })
    const res = await plain.inject({
      method: 'POST',
      url: '/debug/queue',
      headers: { host: HOST },
      payload: { session_id: SESSION, path: '/a.png' }
    })
    expect(res.statusCode).toBe(404)
    await plain.close()
  })
})
