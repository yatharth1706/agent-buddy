// Claude Code runs this script for each hook. It sends the event to the app and prints the reply.
// On any error it prints nothing and exits with 0, so the session continues as usual.
import { request } from 'node:http'

// Keep the default the same as HOOK_PORT in src/shared/config.ts.
const PORT = Number(process.env.AGENT_BUDDY_PORT) || 47821
const TIMEOUT_MS = 2000
const agent = process.argv[2] ?? 'claude-code'

process.on('uncaughtException', () => process.exit(0))

let body = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', (chunk) => (body += chunk))
process.stdin.on('end', send)

function send() {
  const req = request(
    {
      host: '127.0.0.1',
      port: PORT,
      path: `/events?agent=${encodeURIComponent(agent)}`,
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) },
      // No keep-alive, so the script can exit at once.
      agent: false,
      timeout: TIMEOUT_MS
    },
    (res) => {
      let reply = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => (reply += chunk))
      res.on('end', () => {
        if (res.statusCode === 200) process.stdout.write(reply)
      })
    }
  )
  req.on('timeout', () => req.destroy())
  req.on('error', () => {})
  req.end(body)
}
