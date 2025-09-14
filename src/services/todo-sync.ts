import { AzureDevOpsMCPClient } from './azure-devops-client.js';
import { TodoTask, WorkItem, SyncResult, SyncOptions } from '../types/index.js';
import { logger } from '../utils/logger.js';
import { getActiveWorkItem } from '../utils/session.js';

export class TodoWorkItemSync {
  private client: AzureDevOpsMCPClient;

  constructor() {
    this.client = new AzureDevOpsMCPClient();
  }

  async initialize(mcpServerPath?: string): Promise<void> {
    await this.client.connect();
  }

  /**
   * Sync TodoWrite tasks to Azure DevOps work items
   */
  async syncTasks(tasks: TodoTask[], options: SyncOptions = {}): Promise<SyncResult[]> {
    const results: SyncResult[] = [];

    try {
      const session = getActiveWorkItem();

      if (!session?.currentWorkItemId && !options.createMissingIterations) {
        logger.warn('No active work item session found. Use /ado-pickup first or create a new work item.');
        return [{
          success: false,
          error: 'No active work item found',
          action: 'skipped'
        }];
      }

      if (session?.currentWorkItemId) {
        // Update existing work item with task progress
        const result = await this.updateWorkItemWithTasks(session.currentWorkItemId, tasks, options);
        results.push(result);
      }

      return results;

    } catch (error) {
      logger.error('Failed to sync tasks:', error);
      return [{
        success: false,
        error: error instanceof Error ? error.message : 'Unknown sync error',
        action: 'skipped'
      }];
    }
  }

  /**
   * Update work item with current task status
   */
  private async updateWorkItemWithTasks(workItemId: number, tasks: TodoTask[], options: SyncOptions): Promise<SyncResult> {
    try {
      // Generate progress comment
      const completedTasks = tasks.filter(t => t.status === 'completed').length;
      const inProgressTasks = tasks.filter(t => t.status === 'in_progress').length;
      const pendingTasks = tasks.filter(t => t.status === 'pending').length;

      const progressComment = `📊 **TodoWrite Progress Update**

**Task Status:** ${completedTasks}/${tasks.length} completed, ${inProgressTasks} in progress, ${pendingTasks} pending

**Task Details:**
${tasks.map(t => {
  const emoji = t.status === 'completed' ? '✅' : t.status === 'in_progress' ? '⚙️' : '📋';
  return `${emoji} ${t.content}`;
}).join('\n')}

${options.includeTimestamps ? `*Last updated: ${new Date().toLocaleString()}*` : ''}`;

      // Add progress comment
      await this.client.addWorkItemComment(workItemId, progressComment);

      // Update work item state if all tasks are completed
      if (completedTasks === tasks.length && tasks.length > 0) {
        const workItem = await this.client.getWorkItem(workItemId);
        const workItemType = this.client.getWorkItemType(workItem.workItemType);

        // Find appropriate resolved state
        const resolvedStates = ['Resolved', 'Done', 'Completed'];
        const availableStates = workItemType?.states?.map(s => s.name) || [];
        const resolvedState = resolvedStates.find(state => availableStates.includes(state));

        if (resolvedState && workItem.state !== resolvedState) {
          await this.client.updateWorkItem(workItemId, { 'System.State': resolvedState });
          logger.info(`Work item ${workItemId} automatically moved to ${resolvedState} (all tasks completed)`);
        }
      }

      // Add tags if enabled
      if (options.addTags) {
        await this.addTaskTags(workItemId, tasks);
      }

      return {
        success: true,
        workItemId: workItemId,
        action: 'updated'
      };

    } catch (error) {
      logger.error(`Failed to update work item ${workItemId}:`, error);
      return {
        success: false,
        workItemId: workItemId,
        error: error instanceof Error ? error.message : 'Unknown error',
        action: 'skipped'
      };
    }
  }

  /**
   * Add tags based on task content
   */
  private async addTaskTags(workItemId: number, tasks: TodoTask[]): Promise<void> {
    try {
      const tags: Set<string> = new Set();

      // Analyze task content for technology keywords
      const allTaskText = tasks.map(t => t.content).join(' ').toLowerCase();

      if (allTaskText.includes('test') || allTaskText.includes('testing')) tags.add('Testing');
      if (allTaskText.includes('bug') || allTaskText.includes('fix') || allTaskText.includes('error')) tags.add('Bug');
      if (allTaskText.includes('ui') || allTaskText.includes('interface') || allTaskText.includes('frontend')) tags.add('UI');
      if (allTaskText.includes('api') || allTaskText.includes('backend') || allTaskText.includes('service')) tags.add('API');
      if (allTaskText.includes('database') || allTaskText.includes('db') || allTaskText.includes('data')) tags.add('Database');
      if (allTaskText.includes('performance') || allTaskText.includes('optimization')) tags.add('Performance');
      if (allTaskText.includes('security') || allTaskText.includes('auth')) tags.add('Security');
      if (allTaskText.includes('doc') || allTaskText.includes('documentation')) tags.add('Documentation');

      // Add progress-based tags
      const completedCount = tasks.filter(t => t.status === 'completed').length;
      const totalCount = tasks.length;

      if (completedCount === totalCount && totalCount > 0) {
        tags.add('Ready-for-Review');
      } else if (completedCount > 0) {
        tags.add('In-Progress');
      }

      if (tags.size > 0) {
        const currentWorkItem = await this.client.getWorkItem(workItemId);
        const existingTags = currentWorkItem.fields['System.Tags'] || '';
        const existingTagSet = new Set(existingTags.split(';').map((t: string) => t.trim()).filter((t: string) => t));

        // Merge with existing tags
        tags.forEach(tag => existingTagSet.add(tag));

        const updatedTags = Array.from(existingTagSet).join('; ');
        await this.client.updateWorkItem(workItemId, { 'System.Tags': updatedTags });

        logger.info(`Updated work item tags: ${updatedTags}`);
      }

    } catch (error) {
      logger.warn('Failed to add task-based tags:', error);
    }
  }

  /**
   * Create new work item from TodoWrite tasks
   */
  async createWorkItemFromTasks(
    title: string,
    workItemType: string,
    tasks: TodoTask[],
    options: SyncOptions = {}
  ): Promise<SyncResult> {
    try {
      // Format tasks as description
      const description = this.formatTasksAsDescription(tasks, title);

      // Create work item with additional fields
      const additionalFields: Record<string, any> = {};

      if (options.assignToCurrentUser) {
        // This would need to be implemented to get current user info
        // additionalFields['System.AssignedTo'] = currentUser;
      }

      const workItem = await this.client.createWorkItem(title, workItemType, description, additionalFields);

      // Add initial tags
      if (options.addTags) {
        await this.addTaskTags(workItem.id, tasks);
      }

      logger.success(`Created work item ${workItem.id}: ${workItem.title}`);

      return {
        success: true,
        workItemId: workItem.id,
        action: 'created'
      };

    } catch (error) {
      logger.error('Failed to create work item from tasks:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        action: 'skipped'
      };
    }
  }

  /**
   * Format tasks as work item description
   */
  private formatTasksAsDescription(tasks: TodoTask[], title: string): string {
    const taskList = tasks.map(task => {
      const checkbox = task.status === 'completed' ? '[x]' :
                      task.status === 'in_progress' ? '[ ] ⚙️' : '[ ]';
      return `${checkbox} ${task.content}`;
    }).join('\n');

    return `# ${title}

## Tasks
${taskList}

---
*Created via Claude Code TodoWrite integration*
*Tasks will be automatically updated as progress is made*`;
  }
}