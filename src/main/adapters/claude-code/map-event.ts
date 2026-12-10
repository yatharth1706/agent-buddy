import type { SessionEvent, SessionEventKind, SessionStatus } from '../../../shared/types'

const EVENTS: Record<string, { kind: SessionEventKind; status: SessionStatus }> = {
  SessionStart: { kind: 'session-start', status: 'working' },
  UserPromptSubmit: { kind: 'prompt-submit', status: 'working' },
  PreToolUse: { kind: 'tool-use', status: 'working' },
  Notification: { kind: 'notification', status: 'waiting' },
  Stop: { kind: 'stop', status: 'idle' },
  SessionEnd: { kind: 'session-end', status: 'ended' }
}

const MAX_ACTION_LENGTH = 60

/** Returns null for a payload that is not valid or not one of the 6 events. */
export function mapClaudeEvent(payload: unknown, now = Date.now()): SessionEvent | null {
  if (typeof payload !== 'object' || payload === null) return null
  const p = payload as Record<string, unknown>
  const mapped = typeof p.hook_event_name === 'string' ? EVENTS[p.hook_event_name] : undefined
  if (!mapped || typeof p.session_id !== 'string' || typeof p.cwd !== 'string') return null

  const event: SessionEvent = {
    agent: 'claude-code',
    session_id: p.session_id,
    cwd: p.cwd,
    ...mapped,
    time: now
  }
  if (mapped.kind === 'tool-use' && typeof p.tool_name === 'string') {
    event.last_action = shorten(describeTool(p.tool_name, toRecord(p.tool_input)))
  }
  return event
}

function describeTool(tool: string, input: Record<string, unknown>): string {
  const file = typeof input.file_path === 'string' ? fileName(input.file_path) : ''
  switch (tool) {
    case 'Edit':
    case 'MultiEdit':
    case 'NotebookEdit':
      return `Editing ${file}`
    case 'Write':
      return `Writing ${file}`
    case 'Read':
      return `Reading ${file}`
    case 'Bash':
      return `Running ${String(input.command ?? '').split('\n')[0]}`
    case 'Grep':
    case 'Glob':
      return 'Searching code'
    case 'WebSearch':
    case 'WebFetch':
      return 'Searching the web'
    default:
      return `Using ${tool}`
  }
}

function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

// Splits on both separators, so Windows paths also work on macOS and Linux.
function fileName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path
}

function shorten(text: string): string {
  return text.length <= MAX_ACTION_LENGTH ? text : `${text.slice(0, MAX_ACTION_LENGTH - 1)}…`
}
