import { spawn } from 'node:child_process'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const SCRIPT = join(__dirname, '../../../resources/hooks/buddy-hook.mjs')
const PAYLOAD = '{"hook_event_name":"Stop","session_id":"s1","cwd":"/p"}'

interface Received {
  url?: string
  body: string
}

let server: Server | undefined

afterEach(() => new Promise<void>((done) => (server ? server.close(() => done()) : done())))

async function startServer(
  handler: (req: IncomingMessage, res: ServerResponse) => void
): Promise<{ port: number; received: Received }> {
  const received: Received = { body: '' }
  server = createServer((req, res) => {
    received.url = req.url
    req.on('data', (c) => (received.body += c))
    req.on('end', () => handler(req, res))
  })
  await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done))
  return { port: (server!.address() as AddressInfo).port, received }
}

// Gets a port that nothing listens on.
async function closedPort(): Promise<number> {
  const s = createServer()
  await new Promise<void>((done) => s.listen(0, '127.0.0.1', done))
  const { port } = s.address() as AddressInfo
  await new Promise<void>((done) => s.close(() => done()))
  return port
}

function runScript(port: number): Promise<{ code: number | null; stdout: string }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [SCRIPT, 'claude-code'], {
      env: { ...process.env, AGENT_BUDDY_PORT: String(port) }
    })
    let stdout = ''
    child.stdout.on('data', (c) => (stdout += c))
    child.on('close', (code) => resolve({ code, stdout }))
    child.stdin.end(PAYLOAD)
  })
}

describe('buddy-hook.mjs', () => {
  it('sends the event and prints the reply', async () => {
    const reply = '{"decision":"block","reason":"r"}'
    const { port, received } = await startServer((_, res) => res.end(reply))

    const result = await runScript(port)

    expect(received).toEqual({ url: '/events?agent=claude-code', body: PAYLOAD })
    expect(result).toEqual({ code: 0, stdout: reply })
  })

  it.each([204, 500])('prints nothing for status %i', async (status) => {
    const { port } = await startServer((_, res) => {
      res.statusCode = status
      res.end(status === 500 ? 'error' : '')
    })
    expect(await runScript(port)).toEqual({ code: 0, stdout: '' })
  })

  it('prints nothing and exits with 0 when the app does not run', async () => {
    expect(await runScript(await closedPort())).toEqual({ code: 0, stdout: '' })
  })

  it('stops after the time limit when the app does not reply', async () => {
    const { port } = await startServer(() => {})
    const start = Date.now()
    expect(await runScript(port)).toEqual({ code: 0, stdout: '' })
    expect(Date.now() - start).toBeLessThan(4000)
  }, 10_000)
})
