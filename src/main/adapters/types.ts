import type { AgentId, QueuedShot, SessionEvent } from '../../shared/types'

export interface AdapterResult {
  event: SessionEvent
  /** Body to send back to the hook. Null means no body. */
  reply: unknown
}

export interface Adapter {
  id: AgentId
  /** Returns null when the payload is not an event that the adapter uses. */
  handle(payload: unknown, takeShots: (sessionId: string) => QueuedShot[]): AdapterResult | null
}
