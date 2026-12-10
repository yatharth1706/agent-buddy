export type AgentId = 'claude-code' | 'codex' | 'cursor'

export type SessionStatus = 'working' | 'waiting' | 'idle' | 'ended'

export type SessionEventKind =
  'session-start' | 'prompt-submit' | 'tool-use' | 'notification' | 'stop' | 'session-end'

/** A hook event after the adapter maps it. */
export interface SessionEvent {
  agent: AgentId
  session_id: string
  cwd: string
  kind: SessionEventKind
  status: SessionStatus
  /** For example "Editing auth.py". */
  last_action?: string
  /** Time of receipt, in ms since epoch. */
  time: number
}

/** A screenshot that waits for the next hook of its session. */
export interface QueuedShot {
  id: string
  session_id: string
  /** Absolute path. */
  path: string
  note: string
  /** In ms since epoch. */
  queued_at: number
}
