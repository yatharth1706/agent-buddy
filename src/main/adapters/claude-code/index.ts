import type { Adapter } from '../types'
import { mapClaudeEvent } from './map-event'
import { buildClaudeReply } from './reply'

export const claudeCodeAdapter: Adapter = {
  id: 'claude-code',
  handle(payload, takeShots) {
    const event = mapClaudeEvent(payload)
    if (!event) return null
    const reply = buildClaudeReply(event, payload as Record<string, unknown>, takeShots)
    return { event, reply }
  }
}
