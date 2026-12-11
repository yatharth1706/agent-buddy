import { APP_NAME } from '../../../shared/config'
import type { QueuedShot, SessionEvent } from '../../../shared/types'

export type ClaudeHookReply =
  | { decision: 'block'; reason: string }
  | { hookSpecificOutput: { hookEventName: 'UserPromptSubmit'; additionalContext: string } }
  | null

/** Null means no reply body. Then Claude Code continues as usual. */
export function buildClaudeReply(
  event: SessionEvent,
  payload: Record<string, unknown>,
  takeShots: (sessionId: string) => QueuedShot[]
): ClaudeHookReply {
  if (event.kind === 'stop') {
    // Claude Code sets this when a Stop hook already made Claude continue. Do not block again.
    if (payload.stop_hook_active === true) return null
    const shots = takeShots(event.session_id)
    return shots.length ? { decision: 'block', reason: describeShots(shots) } : null
  }
  if (event.kind === 'prompt-submit') {
    const shots = takeShots(event.session_id)
    if (!shots.length) return null
    return {
      hookSpecificOutput: {
        hookEventName: 'UserPromptSubmit',
        additionalContext: describeShots(shots)
      }
    }
  }
  return null
}

function describeShots(shots: QueuedShot[]): string {
  const intro =
    shots.length === 1 ? 'The user sent a screenshot' : `The user sent ${shots.length} screenshots`
  const items = shots.map((s) =>
    s.note ? `${s.note}\nScreenshot: ${s.path}` : `Screenshot: ${s.path}`
  )
  return `${intro} from ${APP_NAME}. Read the image file and continue.\n\n${items.join('\n\n')}`
}
