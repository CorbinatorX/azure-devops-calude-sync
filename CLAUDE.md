# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Azure DevOps Claude Sync is a development workflow automation tool that integrates Claude Code's TodoWrite functionality with Azure DevOps Boards. It enables bidirectional synchronization of development tasks, automatic work item management, and seamless AI-powered development workflows.

## Core Architecture

### Integration Layers
- **TodoWrite Integration**: Hooks into Claude Code's task management via TodoWrite API
- **MCP Client Layer**: Uses Microsoft's Model Context Protocol for Azure DevOps API access
- **Session Management**: Persistent state management across Claude Code sessions
- **Slash Commands**: Complete set of `/ado-*` commands for workflow management

### Key Services
- `AzureDevOpsMCPClient` (src/services/azure-devops-client.ts): Core Azure DevOps API client with MCP integration
- `TodoWorkItemSync` (src/services/todo-sync.ts): Bidirectional sync engine between TodoWrite and work items
- Slash command handlers (src/slash-commands.ts): Claude Code integration layer
- Session persistence (src/utils/session.ts): Maintains context across sessions

### Data Flow
```
TodoWrite Tasks → AzureDevOpsMCPClient → Azure DevOps Work Items
              ←                      ←
```

## Development Commands

### Build and Development
```bash
npm run build          # Compile TypeScript to dist/
npm run dev           # Watch mode development
npm start             # Run compiled version
npm run type-check    # TypeScript type checking
npm run lint          # ESLint code quality checks
```

### Testing
```bash
npm test              # Run all tests with Jest
npm run test:watch    # Run tests in watch mode
```

### CLI Operations
```bash
npm start test        # Test Azure DevOps connection
npm start info        # Show project info and work item types
npm start sync        # Run sample sync test
```

### Slash Command Testing
```bash
npm run slash create "Task title" "Task"    # Test work item creation
npm run slash pickup 1234                   # Test work item pickup
npm run slash status                         # Test session status
npm run slash types                          # Test work item type listing
```

## Configuration

### Required Configuration (.azure-devops/.env)
```bash
ADO_PERSONAL_ACCESS_TOKEN=your_token_here
ADO_ORGANIZATION=your_org_name
ADO_PROJECT=your_project_name

# Optional
ADO_TEAM=your_team_name
ADO_AREA_PATH=YourProject\\Area\\Path
ADO_ITERATION_PATH=YourProject\\Iteration\\Current
```

### Custom Work Item Type Support
The system automatically discovers and supports custom work item types from your Azure DevOps instance. The discovery process:
1. Connects to Azure DevOps via MCP
2. Fetches all available work item types and their states
3. Caches type information for slash command usage
4. Supports custom fields and workflow states

## Key Features to Understand

### Bidirectional Sync Engine
- TodoWrite tasks automatically create progress comments in work items
- Work item history (description + comments + updates) parsed back into TodoWrite tasks
- Smart state management respects custom workflow transitions
- Automatic tagging based on task content analysis

### Session Persistence
- Active work item context maintained across Claude Code sessions
- Task progress tracked and synced in real-time
- Session data stored in utils/session.ts with JSON persistence

### Intelligent State Management
- Maps TodoWrite statuses: pending → New, in_progress → Active, completed → Resolved
- Automatically transitions work items through custom workflow states
- Respects organizational workflow rules and available state transitions

### WIQL Query Support
- Advanced work item searches using Work Item Query Language
- Search by title, state, work item type, and custom fields
- Support for complex organizational queries and filters

## Common Development Patterns

### Adding New Slash Commands
1. Add handler function to src/slash-commands.ts
2. Follow existing pattern with error handling and logging
3. Update CLI switch statement for testing
4. Add session management if needed

### Extending MCP Client
1. Add new methods to AzureDevOpsMCPClient class
2. Follow async/await pattern with proper error handling
3. Cache discovery results for performance
4. Use makeRequest() helper for API calls

### Task Content Analysis
The system analyzes task content for automatic tagging:
- Technology keywords (React, TypeScript, API, Database, etc.)
- Work type keywords (testing, bug fix, performance, security)
- Progress indicators (completed, in progress, blocked)

### Error Handling Strategy
- All service methods return Result objects with success/error information
- Logging uses structured logger with different levels (info, warn, error, success)
- Graceful degradation when Azure DevOps is unavailable
- User-friendly error messages in slash command responses

## Testing Strategy

### Unit Tests (src/tests/)
- Service layer tests for core sync functionality
- Slash command handler tests
- Configuration and session management tests
- Mock Azure DevOps responses for isolated testing

### Integration Tests
- End-to-end sync workflows
- Real Azure DevOps connection testing
- Custom work item type compatibility

## Architecture Notes

### MCP Integration
The system is designed to use Microsoft's official MCP server but currently includes a fallback REST API implementation. When the MCP server is fully available, replace the makeRequest() method in AzureDevOpsMCPClient with actual MCP SDK calls.

### Custom Field Handling
Work item types with custom fields are fully supported. The system:
- Discovers all fields for each work item type
- Maps common fields (Title, Description, State, etc.)
- Preserves custom field values during updates
- Handles field validation and constraints

### Session State Management
Sessions are persisted to maintain context across Claude Code restarts:
- Active work item ID and metadata
- Linked TodoWrite tasks with status
- Creation and activity timestamps
- Automatic cleanup of stale sessions