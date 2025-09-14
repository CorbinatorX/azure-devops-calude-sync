# /ado-pickup

Pick up existing Azure DevOps work item for development

## Description

Loads an existing work item into your TodoWrite session, extracting full context from work item history (description, comments, updates) and automatically moving it to Active state.

## Usage

```
/ado-pickup <work-item-id>
```

## Parameters

- `work-item-id` (required): Work item ID number or search term

## Examples

```bash
# Pick up by work item ID
/ado-pickup 1234

# Search by title
/ado-pickup "user authentication"
```

## Features

- **Rich Context Loading**: Extracts tasks from complete work item history
- **Auto State Transition**: Moves work item from New/To Do to Active
- **Progress Summary**: Shows current task completion status
- **History Analysis**: Parses comments and updates for latest task state
- **Session Persistence**: Maintains context across Claude Code sessions
- **Custom Type Support**: Works with any work item type in your organization

## What It Does

1. **Finds Work Item**: By ID or searches by title
2. **Loads Full History**: Description + comments + field updates
3. **Extracts Tasks**: Parses task lists from all history entries
4. **Moves to Active**: Auto-transitions from New/To Do state
5. **Stores Session**: Persists work item context for future updates

## Implementation

```bash
#!/bin/bash
cd "$(dirname "$0")/../.."
npm run build > /dev/null 2>&1
node dist/slash-commands.js pickup "$1"
```