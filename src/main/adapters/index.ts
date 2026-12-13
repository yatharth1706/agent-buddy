import type { AgentId } from '../../shared/types'
import { claudeCodeAdapter } from './claude-code'
import type { Adapter } from './types'

export const adapters: Partial<Record<AgentId, Adapter>> = {
  'claude-code': claudeCodeAdapter
}
