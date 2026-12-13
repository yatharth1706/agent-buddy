import Fastify, { type FastifyInstance } from 'fastify'
import { HOOK_HOST, HOOK_PORT } from '../../shared/config'
import type { AgentId, SessionEvent } from '../../shared/types'
import { adapters } from '../adapters'
import type { ShotQueue } from '../store/shot-queue'

export interface ServerOptions {
  queue: ShotQueue
  onEvent: (event: SessionEvent) => void
  /** Adds POST /debug/queue. Use only in development. */
  debugRoutes?: boolean
}

// A web page can try to reach this server with DNS rebinding. Its Host header then has another name.
const ALLOWED_HOSTS = new Set([`${HOOK_HOST}:${HOOK_PORT}`, `localhost:${HOOK_PORT}`])

export function buildServer({
  queue,
  onEvent,
  debugRoutes = false
}: ServerOptions): FastifyInstance {
  // Write tool payloads contain whole files, so allow large bodies.
  const server = Fastify({ bodyLimit: 20 * 1024 * 1024 })
  // Accept JSON only. A web page can send text/plain to localhost without a CORS check.
  server.removeContentTypeParser('text/plain')

  server.addHook('onRequest', async (req, reply) => {
    if (!ALLOWED_HOSTS.has(req.headers.host ?? '')) await reply.code(403).send()
  })

  server.post<{ Querystring: { agent?: string } }>('/events', async (req, reply) => {
    const adapter = adapters[req.query.agent as AgentId]
    if (!adapter) return reply.code(400).send({ error: 'unknown agent' })

    const result = adapter.handle(req.body, (id) => queue.take(id))
    if (!result) return reply.code(204).send()

    onEvent(result.event)
    return result.reply === null ? reply.code(204).send() : reply.send(result.reply)
  })

  if (debugRoutes) {
    server.post<{ Body: { session_id: string; path: string; note?: string } }>(
      '/debug/queue',
      {
        schema: {
          body: {
            type: 'object',
            required: ['session_id', 'path'],
            properties: {
              session_id: { type: 'string', minLength: 1 },
              path: { type: 'string', minLength: 1 },
              note: { type: 'string' }
            }
          }
        }
      },
      async (req, reply) => {
        const { session_id, path, note = '' } = req.body
        return reply.code(201).send(queue.add({ session_id, path, note }))
      }
    )
  }

  return server
}

/** Starts the server on the fixed port. Returns null when the port is not free. */
export async function startHookServer(options: ServerOptions): Promise<FastifyInstance | null> {
  const server = buildServer(options)
  try {
    await server.listen({ host: HOOK_HOST, port: HOOK_PORT })
    return server
  } catch (err) {
    console.error(`Hook server did not start on ${HOOK_HOST}:${HOOK_PORT}:`, err)
    await server.close()
    return null
  }
}
