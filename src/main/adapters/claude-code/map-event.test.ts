import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { mapClaudeEvent } from './map-event'

const NOW = 1_765_000_000_000

function fixture(name: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(__dirname, 'fixtures', `${name}.json`), 'utf8'))
}

function toolUse(tool_name: string, tool_input: Record<string, unknown>): Record<string, unknown> {
  return { ...fixture('pre-tool-use'), tool_name, tool_input }
}

describe('mapClaudeEvent', () => {
  it.each([
    ['session-start', 'session-start', 'working'],
    ['user-prompt-submit', 'prompt-submit', 'working'],
    ['pre-tool-use', 'tool-use', 'working'],
    ['notification', 'notification', 'waiting'],
    ['stop', 'stop', 'idle'],
    ['session-end', 'session-end', 'ended']
  ])('maps %s to kind %s and status %s', (name, kind, status) => {
    expect(mapClaudeEvent(fixture(name), NOW)).toMatchObject({ kind, status })
  })

  it('keeps the session id and cwd, and sets agent and time', () => {
    expect(mapClaudeEvent(fixture('stop'), NOW)).toEqual({
      agent: 'claude-code',
      session_id: '11111111-2222-3333-4444-555555555555',
      cwd: '/Users/dev/projects/shop',
      kind: 'stop',
      status: 'idle',
      time: NOW
    })
  })

  it.each([
    [toolUse('Edit', { file_path: '/p/src/auth.py' }), 'Editing auth.py'],
    [toolUse('Write', { file_path: 'C:\\p\\src\\new.ts' }), 'Writing new.ts'],
    [toolUse('Read', { file_path: '/p/README.md' }), 'Reading README.md'],
    [toolUse('Bash', { command: 'npm test\nnpm run lint' }), 'Running npm test'],
    [toolUse('Grep', { pattern: 'login' }), 'Searching code'],
    [toolUse('WebSearch', { query: 'fastify' }), 'Searching the web'],
    [toolUse('mcp__github__create_issue', {}), 'Using mcp__github__create_issue']
  ])('writes last_action for tool use %#', (payload, text) => {
    expect(mapClaudeEvent(payload, NOW)?.last_action).toBe(text)
  })

  it('cuts a long last_action to 60 characters', () => {
    const action = mapClaudeEvent(toolUse('Bash', { command: 'x'.repeat(100) }), NOW)?.last_action
    expect(action).toHaveLength(60)
    expect(action?.endsWith('…')).toBe(true)
  })

  it('sets no last_action on other events', () => {
    expect(mapClaudeEvent(fixture('notification'), NOW)).not.toHaveProperty('last_action')
  })

  it.each([
    ['an unknown event', { ...fixture('stop'), hook_event_name: 'PostToolUse' }],
    ['a missing session_id', { ...fixture('stop'), session_id: undefined }],
    ['a missing cwd', { ...fixture('stop'), cwd: 42 }],
    ['not an object', 'Stop'],
    ['null', null]
  ])('returns null for %s', (_, payload) => {
    expect(mapClaudeEvent(payload, NOW)).toBeNull()
  })
})
