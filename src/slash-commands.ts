#!/usr/bin/env node

import { AzureDevOpsIntegration } from './index.js';
import { AzureDevOpsMCPClient } from './services/azure-devops-client.js';
import { TodoTask, WorkItem, WorkItemType } from './types/index.js';
import { logger } from './utils/logger.js';
import { loadSession, saveSession, clearSession, setActiveWorkItem, getActiveWorkItem } from './utils/session.js';

/**
 * Slash Command Handlers for Claude Code Integration
 * Provides seamless TodoWrite ↔ Azure DevOps workflow commands
 */

/**
 * /ado-create - Create Azure DevOps work item from current TodoWrite plan
 */
export async function createWorkItemFromPlan(planText?: string, workItemType?: string): Promise<string> {
  try {
    logger.info('Creating Azure DevOps work item from TodoWrite plan...');

    const integration = new AzureDevOpsIntegration();
    await integration.initialize();

    const client = new AzureDevOpsMCPClient();
    await client.connect();

    // Get available work item types
    const availableTypes = client.getWorkItemTypes();

    // Use provided type or default to Task
    let selectedType = workItemType;
    if (!selectedType || !availableTypes.find(t => t.name === selectedType)) {
      selectedType = availableTypes.find(t => t.name === 'Task')?.name ||
                    availableTypes.find(t => t.name === 'User Story')?.name ||
                    availableTypes[0]?.name || 'Task';
    }

    // If no plan text provided, use a template
    const workItemTitle = extractTitleFromPlan(planText) || 'Development Task';
    const workItemDescription = formatPlanAsDescription(planText);

    // Create the work item
    const workItem = await client.createWorkItem(workItemTitle, selectedType, workItemDescription);

    // Parse tasks from plan and store in session
    const tasks = extractTasksFromPlan(planText || '');

    // Add relevant tags
    await addRelevantTags(client, workItem.id, workItemTitle, planText || '');

    // Store in persistent session for future reference
    setActiveWorkItem(workItem.id, workItem.title, selectedType, tasks);

    logger.success('Azure DevOps work item created successfully!');

    const typeInfo = availableTypes.find(t => t.name === selectedType);
    const typeDisplay = typeInfo ? `${selectedType} ${typeInfo.icon || '📋'}` : selectedType;

    return `✅ **Azure DevOps Work Item Created**

**Work Item:** [${workItem.title}](${workItem.url})
**ID:** ${workItem.id}
**Type:** ${typeDisplay}
**State:** ${workItem.state}

✨ **Enhanced features:**
- 📋 ${tasks.length} development tasks parsed and tracked in description
- 🏷️ Relevant tags automatically applied
- 🔗 Linked to your current session
- 🎯 Custom work item type support

**Next steps:**
- \`/ado-pickup ${workItem.id}\` to work on this item (moves to Active)
- Updates sync automatically via TodoWrite hooks
- \`/ado-complete\` when all work is finished`;

  } catch (error) {
    logger.error('Failed to create Azure DevOps work item:', error);
    return `❌ Failed to create work item: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

/**
 * /ado-pickup - Load existing Azure DevOps work item into TodoWrite session
 */
export async function pickupWorkItem(workItemIdentifier: string): Promise<string> {
  try {
    logger.info(`Picking up Azure DevOps work item: ${workItemIdentifier}`);

    const client = new AzureDevOpsMCPClient();
    await client.connect();

    let workItem: WorkItem;

    // Try as work item ID first
    if (/^\d+$/.test(workItemIdentifier)) {
      workItem = await client.getWorkItem(parseInt(workItemIdentifier));
    } else {
      // Search by title
      const searchResults = await client.searchWorkItems(workItemIdentifier);
      if (searchResults.length === 0) {
        return `❌ No work item found matching: "${workItemIdentifier}"`;
      }
      if (searchResults.length > 1) {
        const workItemList = searchResults.slice(0, 5)
          .map(wi => `- [${wi.title}](${wi.url}) (ID: ${wi.id}, Type: ${wi.workItemType})`)
          .join('\n');
        return `🔍 Multiple work items found. Please be more specific or use work item ID:

${workItemList}

Use: \`/ado-pickup <work-item-id>\` with the specific ID`;
      }
      workItem = searchResults[0];
    }

    // Move to Active state if it's in New state
    const currentState = workItem.state;
    if (currentState === 'New' || currentState === 'To Do') {
      try {
        await client.updateWorkItem(workItem.id, { 'System.State': 'Active' });
        workItem.state = 'Active';

        // Add pickup comment
        await client.addWorkItemComment(workItem.id, '🚀 **Work item picked up for active work**\n\n*Moved to Active via Claude Code*');
      } catch (error) {
        logger.warn('Could not auto-transition to Active state:', error);
      }
    }

    // Extract tasks and context from work item history (description + comments + updates)
    const workItemHistory = await client.getWorkItemHistory(workItem.id);
    const { tasks, latestContext, progressSummary } = extractLatestStateFromHistory(workItemHistory.history);

    // Store in persistent session
    setActiveWorkItem(workItem.id, workItem.title, workItem.workItemType, tasks);

    logger.success('Work item picked up and moved to Active!');

    const taskList = tasks.length > 0
      ? `\n\n**📋 Latest Task Status:**\n${tasks.map(t => {
          const statusEmoji = t.status === 'completed' ? '✅' : t.status === 'in_progress' ? '⚙️' : '📋';
          return `${statusEmoji} ${t.content}`;
        }).join('\n')}`
      : '\n\n*No structured tasks found in work item history*';

    const currentStateDisplay = workItem.state === 'Active' ? 'Active ⚙️' : workItem.state;
    const moveMessage = currentState !== workItem.state ? '\n🚀 **Automatically moved to Active state**' : '';

    return `🎯 **Work Item Ready for Development**

**Work Item:** [${workItem.title}](${workItem.url})
**Type:** ${workItem.workItemType}
**Current State:** ${currentStateDisplay}${moveMessage}

${progressSummary}${taskList}

**📚 Recent Work Item Activity:**
${latestContext}

🔗 This work item is now your active work item. Context loaded from full history (description + comments + updates).
- Update your TodoWrite tasks and they'll sync to this work item
- \`/ado-complete\` when all work is finished`;

  } catch (error) {
    logger.error('Failed to pickup work item:', error);
    return `❌ Failed to pickup work item: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

/**
 * /ado-complete - Mark current work item as resolved/closed
 */
export async function completeWorkItem(): Promise<string> {
  try {
    const session = getActiveWorkItem();
    if (!session?.currentWorkItemId) {
      return `❌ No active work item found. Use \`/ado-pickup <work-item-id>\` first.`;
    }

    logger.info(`Completing work item: ${session.currentWorkItemId}`);

    const client = new AzureDevOpsMCPClient();
    await client.connect();

    const workItem = await client.getWorkItem(session.currentWorkItemId);

    // Determine appropriate completion state based on work item type
    const completionStates = ['Resolved', 'Done', 'Closed', 'Completed'];
    const workItemType = client.getWorkItemType(workItem.workItemType);
    const availableStates = workItemType?.states?.map(s => s.name) || [];
    const completionState = completionStates.find(state => availableStates.includes(state)) || 'Closed';

    // Update work item state
    await client.updateWorkItem(workItem.id, { 'System.State': completionState });

    // Add completion comment with task summary
    const taskSummary = session.linkedTasks?.length ?
      `\n\n**Tasks completed:**\n${session.linkedTasks
        .filter(t => t.status === 'completed')
        .map(t => `✅ ${t.content}`)
        .join('\n')}` : '';

    await client.addWorkItemComment(workItem.id, `🎉 **Work item completed via Claude Code**${taskSummary}\n\n*All development work finished and tested*`);

    // Clear active session
    clearSession();

    logger.success('Work item marked as complete!');

    return `✅ **Work Item Completed**

**Work Item:** [${workItem.title}](${workItem.url})
**Final State:** ${completionState} 🎉

📊 **Session Summary:**
- Work item moved from ${workItem.state} to ${completionState}
- ${session.linkedTasks?.filter(t => t.status === 'completed').length || 0} tasks completed
- Session cleared

**Great work!** 🚀 Ready to start your next work item with \`/ado-pickup\`.`;

  } catch (error) {
    logger.error('Failed to complete work item:', error);
    return `❌ Failed to complete work item: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

/**
 * /ado-update - Sync current TodoWrite progress to active work item
 */
export async function updateWorkItem(tasks: TodoTask[]): Promise<string> {
  try {
    const session = getActiveWorkItem();
    if (!session?.currentWorkItemId) {
      return `❌ No active work item found. Use \`/ado-pickup <work-item-id>\` first.`;
    }

    logger.info(`Updating work item: ${session.currentWorkItemId}`);

    const client = new AzureDevOpsMCPClient();
    await client.connect();

    // Update session with current tasks
    setActiveWorkItem(session.currentWorkItemId, session.currentWorkItemTitle!, session.currentWorkItemType!, tasks);

    // Create progress update comment
    const completedTasks = tasks.filter(t => t.status === 'completed').length;
    const inProgressTasks = tasks.filter(t => t.status === 'in_progress').length;
    const pendingTasks = tasks.filter(t => t.status === 'pending').length;

    const progressComment = `🔄 **Progress Update via Claude Code**

📊 **Task Status:** ${completedTasks}/${tasks.length} completed, ${inProgressTasks} in progress, ${pendingTasks} pending

**Task Details:**
${tasks.map(t => {
  const emoji = t.status === 'completed' ? '✅' : t.status === 'in_progress' ? '⚙️' : '📋';
  return `${emoji} ${t.content}`;
}).join('\n')}

*Last updated: ${new Date().toLocaleString()}*`;

    // Add comment to work item
    await client.addWorkItemComment(session.currentWorkItemId, progressComment);

    // Update work item progress if needed
    if (completedTasks === tasks.length && tasks.length > 0) {
      // All tasks completed - suggest moving to resolved
      return `✅ **Work Item Updated**

All ${tasks.length} tasks are now completed! 🎉

**Next step:** Run \`/ado-complete\` to mark the work item as resolved and close your session.`;
    }

    logger.success('Work item updated with current progress!');

    return `✅ **Work Item Updated**

**Progress:** ${completedTasks}/${tasks.length} tasks completed
**Work Item:** [${session.currentWorkItemTitle}](https://dev.azure.com/${client['config'].organization}/${client['config'].project}/_workitems/edit/${session.currentWorkItemId})

💡 Your TodoWrite progress has been synced to Azure DevOps with detailed task status.`;

  } catch (error) {
    logger.error('Failed to update work item:', error);
    return `❌ Failed to update work item: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

/**
 * /ado-status - Show current session status
 */
export async function showStatus(): Promise<string> {
  try {
    const session = getActiveWorkItem();

    if (!session?.currentWorkItemId) {
      return `📋 **Azure DevOps Session Status**

❌ **No active work item**

**Available commands:**
- \`/ado-create\` - Create new work item from TodoWrite plan
- \`/ado-pickup <work-item-id>\` - Pick up existing work item
- \`/ado-types\` - List available work item types`;
    }

    const client = new AzureDevOpsMCPClient();
    await client.connect();

    const workItem = await client.getWorkItem(session.currentWorkItemId);
    const completedTasks = session.linkedTasks?.filter(t => t.status === 'completed').length || 0;
    const totalTasks = session.linkedTasks?.length || 0;

    const progressBar = totalTasks > 0 ?
      `${'█'.repeat(Math.floor((completedTasks / totalTasks) * 10))}${'░'.repeat(10 - Math.floor((completedTasks / totalTasks) * 10))}` :
      'No tasks tracked';

    return `📋 **Azure DevOps Session Status**

✅ **Active Work Item:** [${workItem.title}](${workItem.url})
**ID:** ${workItem.id}
**Type:** ${workItem.workItemType}
**State:** ${workItem.state}
**Assignee:** ${workItem.assignedTo?.displayName || 'Unassigned'}

📊 **Progress:** ${completedTasks}/${totalTasks} tasks completed
${progressBar}

**Session started:** ${session.createdAt ? new Date(session.createdAt).toLocaleString() : 'Unknown'}
**Last activity:** ${session.lastActivity ? new Date(session.lastActivity).toLocaleString() : 'Unknown'}

**Available commands:**
- \`/ado-update\` - Sync TodoWrite progress
- \`/ado-complete\` - Mark work item as resolved
- \`/ado-pickup <work-item-id>\` - Switch to different work item`;

  } catch (error) {
    logger.error('Failed to get status:', error);
    return `❌ Failed to get session status: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

/**
 * /ado-types - List available work item types
 */
export async function listWorkItemTypes(): Promise<string> {
  try {
    logger.info('Fetching available work item types...');

    const client = new AzureDevOpsMCPClient();
    await client.connect();

    const workItemTypes = client.getWorkItemTypes();

    if (workItemTypes.length === 0) {
      return `❌ No work item types found. Check your Azure DevOps connection.`;
    }

    const typesList = workItemTypes.map(type => {
      const icon = type.icon || '📋';
      const statesCount = type.states?.length || 0;
      return `${icon} **${type.name}** - ${statesCount} states available`;
    }).join('\n');

    return `📋 **Available Work Item Types**

${typesList}

**Usage:**
- \`/ado-create "Task title" Task\` - Create specific type
- \`/ado-create "Story title"\` - Auto-selects appropriate type

💡 **Custom work item types** from your Azure DevOps instance are fully supported!`;

  } catch (error) {
    logger.error('Failed to list work item types:', error);
    return `❌ Failed to list work item types: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

// Helper functions

/**
 * Extract latest state from chronological work item history (description + comments + updates)
 */
function extractLatestStateFromHistory(history: Array<{
  date: string;
  type: 'description' | 'comment' | 'state_change' | 'field_update';
  content: string;
  author?: string;
  fieldName?: string;
  oldValue?: any;
  newValue?: any;
}>): {
  tasks: TodoTask[];
  latestContext: string;
  progressSummary: string;
} {
  const tasks: Map<string, { task: TodoTask; lastUpdated: string }> = new Map();
  let latestProgressUpdate = '';

  // Process history chronologically to build up the latest state
  for (const entry of history) {
    // Extract tasks from description and comments
    if (entry.type === 'description' || entry.type === 'comment') {
      const extractedTasks = extractTasksFromText(entry.content);

      // Update tasks map with latest information
      for (const task of extractedTasks) {
        const existingEntry = tasks.get(task.content);
        if (!existingEntry || new Date(entry.date) > new Date(existingEntry.lastUpdated)) {
          tasks.set(task.content, {
            task: task,
            lastUpdated: entry.date
          });
        }
      }

      // Look for progress updates in comments
      if (entry.type === 'comment') {
        const progressIndicators = [
          'completed', 'finished', 'done', '✅',
          'working on', 'started', 'in progress', '⚙️',
          'blocked', 'pending', 'todo', '📋'
        ];

        const hasProgressUpdate = progressIndicators.some(indicator =>
          entry.content.toLowerCase().includes(indicator)
        );

        if (hasProgressUpdate) {
          latestProgressUpdate = entry.content;
        }
      }
    }
  }

  // Generate summary context from recent history
  const recentEntries = history.slice(-5); // Last 5 entries
  const latestContext = recentEntries
    .map(entry => `**${entry.type}** (${new Date(entry.date).toLocaleDateString()}): ${entry.content}`)
    .join('\n\n');

  // Create progress summary
  const taskArray = Array.from(tasks.values()).map(entry => entry.task);
  const completedCount = taskArray.filter(t => t.status === 'completed').length;
  const inProgressCount = taskArray.filter(t => t.status === 'in_progress').length;
  const pendingCount = taskArray.filter(t => t.status === 'pending').length;

  let progressSummary = `📊 **Progress Summary**: ${completedCount}/${taskArray.length} completed`;
  if (inProgressCount > 0) progressSummary += `, ${inProgressCount} in progress`;
  if (pendingCount > 0) progressSummary += `, ${pendingCount} pending`;

  if (latestProgressUpdate) {
    progressSummary += `\n\n**Latest Update**: ${latestProgressUpdate}`;
  }

  return {
    tasks: taskArray,
    latestContext,
    progressSummary
  };
}

/**
 * Extract tasks from any text content (description, comments, etc.)
 */
function extractTasksFromText(text: string): TodoTask[] {
  const tasks: TodoTask[] = [];
  const lines = text.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    // Look for task-like patterns: - Task, * Task, [ ] Task, [x] Task, etc.
    if (trimmed.match(/^[-*•]\s+(.+)/) ||
        trimmed.match(/^\[[ x]\]\s+(.+)/) ||
        trimmed.match(/^[0-9]+\.\s+(.+)/)) {

      let taskText = trimmed.replace(/^[-*•\[\] x0-9\.]+\s*/, '');

      // Remove status emojis if present
      taskText = taskText.replace(/^[✅⚙️📋]\s*/, '');

      // Determine status from indicators
      const isCompleted = trimmed.includes('[x]') ||
                         trimmed.includes('✅') ||
                         /\b(completed|finished|done)\b/i.test(trimmed);

      const isInProgress = trimmed.includes('⚙️') ||
                          /\b(in progress|working on|started)\b/i.test(trimmed);

      const status = isCompleted ? 'completed' : isInProgress ? 'in_progress' : 'pending';

      tasks.push({
        content: taskText,
        status: status,
        activeForm: `Working on ${taskText}`,
      });
    }
  }

  return tasks;
}

function extractTasksFromPlan(planText: string): TodoTask[] {
  const tasks: TodoTask[] = [];
  const lines = planText.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();

    // Look for numbered tasks, bullet points, or checkboxes
    if (trimmed.match(/^\d+\.\s+(.+)/) ||
        trimmed.match(/^[-*•]\s+(.+)/) ||
        trimmed.match(/^\[[ x]\]\s+(.+)/)) {

      let taskText = trimmed.replace(/^\d+\.\s+|^[-*•]\s+|^\[[ x]\]\s+/, '');

      // Remove markdown formatting
      taskText = taskText.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1');

      if (taskText.length > 0) {
        tasks.push({
          content: taskText,
          status: 'pending',
          activeForm: `Working on ${taskText}`,
        });
      }
    }
  }

  return tasks;
}

function extractTitleFromPlan(planText?: string): string | null {
  if (!planText) return null;

  const lines = planText.split('\n').filter(line => line.trim());

  // Look for markdown headers first
  for (const line of lines) {
    if (line.match(/^#+\s+(.+)/)) {
      return line.replace(/^#+\s+/, '').trim();
    }
  }

  // Use first non-empty line
  return lines[0]?.trim() || null;
}

function formatPlanAsDescription(planText?: string): string {
  if (!planText) {
    return `Development task created via Claude Code TodoWrite integration.

This work item was created from a TodoWrite plan and will be automatically updated as tasks progress.`;
  }

  return `${planText}

---
*Created via Claude Code TodoWrite integration*
*This work item will be automatically updated as tasks progress*`;
}

async function addRelevantTags(client: AzureDevOpsMCPClient, workItemId: number, title: string, planText: string): Promise<void> {
  try {
    // Extract potential tags from title and plan text
    const text = `${title} ${planText}`.toLowerCase();
    const tags: string[] = [];

    // Technology tags
    if (text.includes('react') || text.includes('jsx')) tags.push('React');
    if (text.includes('typescript') || text.includes('ts')) tags.push('TypeScript');
    if (text.includes('node') || text.includes('nodejs')) tags.push('Node.js');
    if (text.includes('api') || text.includes('endpoint')) tags.push('API');
    if (text.includes('database') || text.includes('db')) tags.push('Database');
    if (text.includes('ui') || text.includes('interface')) tags.push('UI');
    if (text.includes('bug') || text.includes('fix') || text.includes('error')) tags.push('Bug');
    if (text.includes('test') || text.includes('testing')) tags.push('Testing');
    if (text.includes('doc') || text.includes('documentation')) tags.push('Documentation');

    // Development phase tags
    if (text.includes('refactor')) tags.push('Refactoring');
    if (text.includes('feature') || text.includes('new')) tags.push('Feature');
    if (text.includes('performance') || text.includes('optimization')) tags.push('Performance');

    if (tags.length > 0) {
      const tagsString = tags.join('; ');
      await client.updateWorkItem(workItemId, { 'System.Tags': tagsString });
      logger.info(`Added tags to work item: ${tagsString}`);
    }
  } catch (error) {
    logger.warn('Failed to add tags:', error);
  }
}

// Export CLI entry points for slash commands
if (process.argv[2]) {
  const command = process.argv[2];
  const args = process.argv.slice(3);

  switch (command) {
    case 'create':
      createWorkItemFromPlan(args[0], args[1]).then(console.log);
      break;
    case 'pickup':
      pickupWorkItem(args[0]).then(console.log);
      break;
    case 'complete':
      completeWorkItem().then(console.log);
      break;
    case 'update':
      // This would typically be called with TodoWrite data
      showStatus().then(console.log);
      break;
    case 'status':
      showStatus().then(console.log);
      break;
    case 'types':
      listWorkItemTypes().then(console.log);
      break;
    default:
      console.log('Usage: npm run slash [create|pickup|complete|update|status|types]');
  }
}