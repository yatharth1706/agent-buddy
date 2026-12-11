# Claude Code adapter

This adapter changes Claude Code hook events into `SessionEvent` objects.
Each Claude Code session (terminal or desktop app) sends these events through the hooks in `~/.claude/settings.json`.

## Events

| Hook             | When Claude Code sends it                       | Status    | What the app uses it for                               |
| ---------------- | ----------------------------------------------- | --------- | ------------------------------------------------------ |
| SessionStart     | A session starts or resumes.                    | `working` | Make a new card. Record the folder and the start time. |
| UserPromptSubmit | The user sends a prompt.                        | `working` | Deliver a queued screenshot to an idle session.        |
| PreToolUse       | Claude is about to use a tool.                  | `working` | Show the last action, for example "Editing auth.py".   |
| Notification     | Claude needs the user, for example an approval. | `waiting` | Show the amber dot. Send an OS notification.           |
| Stop             | Claude completes its turn.                      | `idle`    | Deliver a queued screenshot to a session that works.   |
| SessionEnd       | The session closes.                             | `ended`   | Remove the card.                                       |

All events have `session_id` and `cwd`. The app uses `session_id` to identify each session.
The app ignores all other hook events.

## Screenshot delivery

The app replies to the hook. Claude Code reads the reply.

- **Stop:** If a screenshot is in the queue, the reply tells Claude to continue. The reply gives the note and the path. The app does not do this when `stop_hook_active` is `true`. This prevents a loop.
- **UserPromptSubmit:** If a screenshot is in the queue, the reply adds the note and the path to the prompt.
- **Other events:** The reply is empty.

## Files

- `map-event.ts`: changes a hook payload into a `SessionEvent`.
- `reply.ts`: makes the reply for a hook. It takes the queued screenshots of the session.
- `fixtures/`: one sample payload for each event. The tests use them.
