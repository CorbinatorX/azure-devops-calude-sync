import { getActiveWorkItem } from '../utils/session.js';
import { AzureDevOpsMCPClient } from './azure-devops-client.js';
import { TodoTask } from '../types/index.js';
import { logger } from '../utils/logger.js';

/**
 * Simple auto-sync service for TodoWrite-Azure DevOps integration
 */
export class SimpleAutoSyncService {
  /**
   * Sync tasks from TodoWrite to active Azure DevOps work item
   */
  async syncTasks(tasks: TodoTask[]): Promise<{ success: boolean; message: string; completed?: number; total?: number; error?: string }> {
    try {
      const session = getActiveWorkItem();
      if (!session?.currentWorkItemId) {
        logger.info('No active Azure DevOps work item - skipping auto-sync');
        return { success: true, message: 'No active work item' };
      }

      logger.info(`🔄 Auto-syncing ${tasks.length} tasks to Azure DevOps work item: ${session.currentWorkItemTitle}`);

      // Connect to Azure DevOps and sync
      const client = new AzureDevOpsMCPClient();
      await client.connect();

      // Add progress comment with current status
      const completed = tasks.filter(t => t.status === 'completed').length;
      const inProgress = tasks.filter(t => t.status === 'in_progress').length;

      const progressMessage = `📊 **TodoWrite Auto-Sync Progress Update**

**Task Status:** ${completed}/${tasks.length} completed, ${inProgress} in progress

**Task Details:**
${tasks.map(t => {
  const emoji = t.status === 'completed' ? '✅' : t.status === 'in_progress' ? '⚙️' : '📋';
  return `${emoji} ${t.content}`;
}).join('\n')}

*Last updated: ${new Date().toLocaleString()}*`;

      await client.addWorkItemComment(session.currentWorkItemId, progressMessage);

      logger.success(`✅ Auto-sync completed successfully`);

      return {
        success: true,
        message: `Synced ${tasks.length} tasks to Azure DevOps`,
        completed: completed,
        total: tasks.length
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Auto-sync failed:', error);
      return {
        success: false,
        error: errorMessage,
        message: `Auto-sync failed: ${errorMessage}`
      };
    }
  }

}