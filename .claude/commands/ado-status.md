# /ado-status

Show current Azure DevOps session status

## Description

Displays comprehensive status of your current work item session, including progress tracking, task completion, and session metadata.

## Usage

```
/ado-status
```

## Features

- **Active Work Item Info**: Shows current work item details and link
- **Progress Visualization**: ASCII progress bar and completion statistics
- **Session Metadata**: Creation time, last activity, duration
- **Task Breakdown**: Current task status and completion counts
- **Available Actions**: Next steps and available commands

## Implementation

```bash
#!/bin/bash
cd "$(dirname "$0")/../.."
npm run build > /dev/null 2>&1
node dist/slash-commands.js status
```