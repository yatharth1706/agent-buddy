import { randomUUID } from 'node:crypto'
import type { QueuedShot } from '../../shared/types'

/** In-memory screenshots that wait for delivery, per session. */
export class ShotQueue {
  private readonly bySession = new Map<string, QueuedShot[]>()

  add(input: Pick<QueuedShot, 'session_id' | 'path' | 'note'>, now = Date.now()): QueuedShot {
    const shot: QueuedShot = { id: randomUUID(), ...input, queued_at: now }
    const list = this.bySession.get(shot.session_id) ?? []
    list.push(shot)
    this.bySession.set(shot.session_id, list)
    return shot
  }

  /** Removes the shots, so each shot is delivered one time only. */
  take(sessionId: string): QueuedShot[] {
    const list = this.bySession.get(sessionId) ?? []
    this.bySession.delete(sessionId)
    return list
  }

  count(sessionId: string): number {
    return this.bySession.get(sessionId)?.length ?? 0
  }
}
