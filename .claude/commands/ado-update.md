# /ado-update

Sync TodoWrite progress to active work item

## Description

Synchronizes current TodoWrite task progress to the active Azure DevOps work item by adding detailed progress comments and updating work item state if appropriate.

## Usage

```
/ado-update
```

## Features

- **Detailed Progress Comments**: Adds comment with task-by-task status
- **Task Status Mapping**: Shows pending (📋), in-progress (⚙️), completed (✅) tasks
- **Completion Detection**: Suggests moving to resolved state when all tasks done
- **Timestamp Tracking**: Records when updates were made
- **Session Sync**: Updates persistent session with current task state

## What It Does

1. **Gets Active Session**: Retrieves current work item from session
2. **Analyzes Tasks**: Counts completed, in-progress, and pending tasks
3. **Creates Progress Comment**: Detailed breakdown of current status
4. **Updates Work Item**: Adds comment to Azure DevOps work item
5. **Auto-Resolve**: Suggests completion when all tasks are done
6. **Updates Session**: Syncs local session with current state

## Implementation

```bash
#!/bin/bash
cd "$(dirname "$0")/../.."
npm run build > /dev/null 2>&1
node dist/slash-commands.js update
```