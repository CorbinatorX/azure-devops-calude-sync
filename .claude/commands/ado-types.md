# /ado-types

List available work item types

## Description

Displays all available work item types in your Azure DevOps project, including built-in types (Task, User Story, Bug) and your organization's custom work item types.

## Usage

```
/ado-types
```

## Features

- **Dynamic Discovery**: Automatically finds all work item types in your project
- **Custom Type Support**: Shows your organization's custom work item types
- **State Information**: Displays number of available states per type
- **Usage Examples**: Provides examples of how to use each type
- **Icon Support**: Shows work item type icons when available

## Example Output

```
📋 Available Work Item Types

📋 Task - 4 states available
📖 User Story - 5 states available
🐛 Bug - 4 states available
📊 Data Task - 6 states available      # Custom type
🔧 DevOps Task - 3 states available   # Custom type

Usage:
- `/ado-create "Task title" Task` - Create specific type
- `/ado-create "Story title"` - Auto-selects appropriate type

💡 Custom work item types from your Azure DevOps instance are fully supported!
```

## Implementation

```bash
#!/bin/bash
cd "$(dirname "$0")/../.."
npm run build > /dev/null 2>&1
node dist/slash-commands.js types
```