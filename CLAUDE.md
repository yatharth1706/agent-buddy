# agent-buddy

Cross-platform pill that shows coding-agent sessions and sends screenshots into them.
Full spec: docs/PRD.md

## Stack

Electron + electron-vite, React + TypeScript + Tailwind, Fastify in the main process.

## Rules

- One adapter per agent in src/main/adapters/<agent>/. Adapters map events to the shared
  SessionEvent type in src/shared/types.ts. Nothing outside adapters knows agent details.
- App name only from src/shared/config.ts.
- Never overwrite ~/.claude/settings.json: back up, merge, validate.
- Write tests first for adapters and the store.
- Comments: only where the code is not clear. Max 1-2 short lines, in ASD-STE100
  (simple words, one idea per sentence). Do not repeat what the code or a name says.

## Current phase

Week 1 spike (see PRD Milestones). No UI work yet.
