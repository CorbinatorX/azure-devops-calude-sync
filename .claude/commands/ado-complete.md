# /ado-complete

Mark current work item as resolved/closed

## Description

Completes the active work item by moving it to an appropriate completion state (Resolved, Done, Closed) based on your work item type's workflow, adds completion summary, and clears the session.

## Usage

```
/ado-complete
```

## Features

- **Smart State Transition**: Finds appropriate completion state for your work item type
- **Task Summary**: Adds completion comment with completed tasks summary
- **Custom Workflow Support**: Respects your organization's custom state transitions
- **Session Cleanup**: Clears active session after completion
- **Progress Tracking**: Records final progress statistics

## What It Does

1. **Gets Active Work Item**: From current session
2. **Determines Completion State**: Finds appropriate final state (Resolved/Done/Closed)
3. **Updates State**: Moves work item to completion state
4. **Adds Summary**: Comments with completed tasks and session info
5. **Clears Session**: Resets for next work item

## Implementation

```bash
#!/bin/bash
cd "$(dirname "$0")/../.."
npm run build > /dev/null 2>&1
node dist/slash-commands.js complete
```