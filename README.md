# Azure DevOps Claude Sync

A development workflow automation tool that seamlessly integrates Claude Code's TodoWrite functionality with Azure DevOps Boards. Automatically sync your development tasks, track progress, and manage work items directly from your AI development sessions.

## 🚀 Features

### Core Integration
- **Bidirectional Sync**: TodoWrite tasks automatically sync to Azure DevOps work items
- **Custom Work Item Types**: Full support for your organization's custom work item types
- **Dynamic Type Discovery**: Automatically adapts to your Azure DevOps configuration
- **Rich History Tracking**: Extract context from work item history (comments, updates, state changes)
- **Smart State Management**: Respects custom workflow states and transitions

### Claude Code Integration
- **Slash Commands**: Complete set of `/ado-*` commands for seamless workflow
- **Session Persistence**: Maintain context across Claude Code sessions
- **Automatic Progress Updates**: TodoWrite changes sync to Azure DevOps in real-time
- **Intelligent Tagging**: Auto-apply relevant tags based on task content

### Enterprise Features
- **Personal Access Token Authentication**: Secure, enterprise-ready authentication
- **Custom Field Support**: Handle custom fields from your work item types
- **Area Path & Iteration Path**: Support for organizational structure
- **WIQL Query Support**: Advanced work item searches and filtering

## 📦 Installation

### Prerequisites
- Node.js 18+
- Azure DevOps organization with Personal Access Token
- Claude Code with TodoWrite functionality

### Setup

1. **Clone and install**:
```bash
git clone https://github.com/corbintaylor/azure-devops-claude-sync.git
cd azure-devops-claude-sync
npm install
```

2. **Configure Azure DevOps credentials**:
```bash
# Create configuration directory
mkdir .azure-devops

# Copy and fill in credentials
cp .env.example .azure-devops/.env
```

3. **Update `.azure-devops/.env`** with your details:
```bash
# Required
ADO_PERSONAL_ACCESS_TOKEN=your_token_here
ADO_ORGANIZATION=your_org_name
ADO_PROJECT=your_project_name

# Optional
ADO_TEAM=your_team_name
ADO_AREA_PATH=YourProject\\Area\\Path
ADO_ITERATION_PATH=YourProject\\Iteration\\Current
```

4. **Build the project**:
```bash
npm run build
```

5. **Test connection**:
```bash
npm start test
```

## 🔧 Usage

### Slash Commands (Claude Code)

| Command | Description | Example |
|---------|-------------|---------|
| `/ado-create` | Create work item from TodoWrite plan | `/ado-create "Fix user login bug"` |
| `/ado-pickup <id>` | Load existing work item for development | `/ado-pickup 1234` |
| `/ado-update` | Sync TodoWrite progress to work item | `/ado-update` |
| `/ado-complete` | Mark work item as resolved/closed | `/ado-complete` |
| `/ado-status` | Show current session status | `/ado-status` |
| `/ado-types` | List available work item types | `/ado-types` |

### CLI Commands

```bash
# Test Azure DevOps connection
npm start test

# Show project info and work item types
npm start info

# Run sample sync for testing
npm start sync
```

### Workflow Example

1. **Plan your work** with TodoWrite in Claude Code
2. **Create work item**: `/ado-create "Implement user dashboard"`
3. **Start development**: `/ado-pickup 1234`
4. **Work and update**: Tasks automatically sync via TodoWrite hooks
5. **Complete work**: `/ado-complete` when finished

## 🎯 Custom Work Item Types

This tool **fully supports** your organization's custom work item types:

- **Automatic Discovery**: Finds all available work item types in your project
- **Custom Fields**: Handles custom fields specific to your work item types
- **Custom Workflows**: Respects your custom state transitions
- **Dynamic UI**: Slash commands adapt to show your custom types

Example with custom types:
```bash
/ado-types
# Shows: 📋 Task, 📖 User Story, 🐛 Bug, 📊 Data Task, 🔧 DevOps Task

/ado-create "Update analytics pipeline" "Data Task"
# Creates work item using your custom "Data Task" type
```

## 🔄 How It Works

### Integration Architecture
```
Claude Code TodoWrite → Azure DevOps MCP → Azure DevOps Boards
                    ←                  ←
```

1. **TodoWrite Integration**: Hooks into Claude Code's task management
2. **MCP Layer**: Uses Microsoft's official Azure DevOps MCP server
3. **Work Item Sync**: Bidirectional sync with rich context preservation
4. **Session Management**: Persistent state across development sessions

### Sync Features
- **Task Status Mapping**: pending → New, in_progress → Active, completed → Resolved
- **Progress Comments**: Detailed progress updates with task breakdowns
- **Smart Tagging**: Technology and progress-based tag assignment
- **History Integration**: Extract tasks from work item comments and updates

## 📁 Project Structure

```
azure-devops-claude-sync/
├── src/
│   ├── services/
│   │   ├── azure-devops-client.ts    # MCP client for Azure DevOps
│   │   └── todo-sync.ts              # TodoWrite sync logic
│   ├── types/
│   │   └── azure-devops.ts           # TypeScript interfaces
│   ├── utils/
│   │   ├── config.ts                 # Configuration management
│   │   ├── logger.ts                 # Structured logging
│   │   └── session.ts                # Session persistence
│   ├── slash-commands.ts             # Claude Code slash commands
│   └── index.ts                      # Main CLI interface
├── .azure-devops/
│   └── .env                          # Configuration (create from .env.example)
├── .claude/
│   └── commands/                     # Claude Code command definitions
└── README.md
```

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

MIT License - see the [LICENSE](LICENSE) file for details.

## 🙋‍♂️ Support

- **Issues**: [GitHub Issues](https://github.com/corbintaylor/azure-devops-claude-sync/issues)
- **Discussions**: [GitHub Discussions](https://github.com/corbintaylor/azure-devops-claude-sync/discussions)

## 🔗 Related Projects

- [trello-claude-sync](https://github.com/corbintaylor/trello-claude-sync) - Trello version of this integration
- [Azure DevOps MCP Server](https://github.com/microsoft/azure-devops-mcp) - Official Microsoft MCP server

---

**Built for developers who want seamless AI-powered development workflows with enterprise work tracking.**