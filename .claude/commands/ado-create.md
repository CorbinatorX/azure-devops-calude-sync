# /ado-create

Create Azure DevOps work item from TodoWrite plan

## Description

Creates a new work item in Azure DevOps from your current TodoWrite plan, with automatic task parsing, intelligent type selection, and relevant tag assignment.

## Usage

```
/ado-create [work-item-type]
```

## Parameters

- `work-item-type` (optional): Specific work item type to create (Task, User Story, Bug, or custom types)

## Examples

```bash
# Create work item with auto-detected type
/ado-create

# Create specific work item type
/ado-create "User Story"

# Works with custom work item types
/ado-create "Data Task"
```

## Features

- **Dynamic Type Selection**: Automatically discovers and supports your organization's custom work item types
- **Task Parsing**: Extracts and formats TodoWrite tasks into work item description
- **Smart Tagging**: Applies relevant tags based on task content (React, API, Testing, etc.)
- **Session Integration**: Links created work item to your active session
- **Area Path Support**: Uses configured area path for new work items

## Implementation

```bash
#!/bin/bash
cd "$(dirname "$0")/../.."
npm run build > /dev/null 2>&1
node dist/slash-commands.js create "$1" "$2"
```