#!/usr/bin/env node

import { TodoWorkItemSync } from './services/todo-sync.js';
import { AzureDevOpsMCPClient } from './services/azure-devops-client.js';
import { TodoTask } from './types/index.js';
import { logger } from './utils/logger.js';
import { getConfig } from './utils/config.js';

/**
 * Azure DevOps Integration CLI
 * Autonomous development workflow tool for syncing TodoWrite tasks with Azure DevOps
 */

export class AzureDevOpsIntegration {
  private syncService: TodoWorkItemSync;
  private mcpServerPath?: string;

  constructor(mcpServerPath?: string) {
    this.syncService = new TodoWorkItemSync();
    this.mcpServerPath = mcpServerPath;
  }

  /**
   * Initialize the integration service
   */
  async initialize(): Promise<void> {
    try {
      logger.info('Initializing Azure DevOps Integration...');

      // Validate configuration
      const config = getConfig();
      logger.info('Configuration loaded', {
        organization: config.organization,
        project: config.project,
        hasOptionalConfig: !!(config.team || config.areaPath || config.iterationPath),
      });

      await this.syncService.initialize(this.mcpServerPath);

      logger.success('Azure DevOps Integration ready!');
    } catch (error) {
      logger.error('Failed to initialize integration', error);
      throw error;
    }
  }

  /**
   * Sync TodoWrite tasks to Azure DevOps
   */
  async syncTasks(tasks: TodoTask[]): Promise<void> {
    try {
      logger.info(`Syncing ${tasks.length} TodoWrite tasks to Azure DevOps...`);
      await this.syncService.syncTasks(tasks);
      logger.success('Tasks synced successfully!');
    } catch (error) {
      logger.error('Failed to sync tasks', error);
      throw error;
    }
  }

  /**
   * Test connection to Azure DevOps
   */
  async testConnection(): Promise<boolean> {
    try {
      const client = new AzureDevOpsMCPClient();
      await client.connect();
      return await client.healthCheck();
    } catch (error) {
      logger.error('Connection test failed', error);
      return false;
    }
  }

  /**
   * Get project info
   */
  async getProjectInfo(): Promise<void> {
    try {
      const client = new AzureDevOpsMCPClient();
      await client.connect();

      const project = await client.getProject();
      const workItemTypes = client.getWorkItemTypes();

      logger.info('Project Information:');
      logger.info(`  Name: ${project.name}`);
      logger.info(`  URL: ${project.url}`);
      logger.info(`  State: ${project.state}`);
      logger.info(`  Available Work Item Types: ${workItemTypes.map(wit => wit.name).join(', ')}`);

      // Show custom work item types
      const standardTypes = ['Task', 'User Story', 'Bug', 'Epic', 'Feature', 'Issue'];
      const customTypes = workItemTypes.filter(wit => !standardTypes.includes(wit.name));
      if (customTypes.length > 0) {
        logger.info(`  Custom Work Item Types: ${customTypes.map(wit => wit.name).join(', ')}`);
      }

    } catch (error) {
      logger.error('Failed to get project info', error);
      throw error;
    }
  }
}

// CLI Entry Points
async function main(): Promise<void> {
  const command = process.argv[2];
  const integration = new AzureDevOpsIntegration();

  try {
    await integration.initialize();

    switch (command) {
      case 'test':
        logger.info('Testing Azure DevOps connection...');
        const isHealthy = await integration.testConnection();
        if (isHealthy) {
          logger.success('✅ Connection test passed!');
          process.exit(0);
        } else {
          logger.error('❌ Connection test failed!');
          process.exit(1);
        }
        break;

      case 'info':
        logger.info('Fetching Azure DevOps project information...');
        await integration.getProjectInfo();
        break;

      case 'sync':
        logger.info('Running sample sync test...');
        const sampleTasks: TodoTask[] = [
          { content: 'Sample task 1', status: 'pending', activeForm: 'Working on sample task 1' },
          { content: 'Sample task 2', status: 'in_progress', activeForm: 'Working on sample task 2' },
          { content: 'Sample task 3', status: 'completed', activeForm: 'Working on sample task 3' }
        ];
        await integration.syncTasks(sampleTasks);
        logger.success('Sample sync completed successfully!');
        break;

      default:
        console.log(`
Azure DevOps TodoWrite Integration CLI

Usage:
  npm start test    - Test connection to Azure DevOps
  npm start info    - Show project and work item type information
  npm start sync    - Run sample task sync for testing

Configuration:
  Copy .env.example to .azure-devops/.env and fill in your Azure DevOps credentials.

Slash Commands (for Claude Code):
  /ado-create      - Create work item from TodoWrite plan
  /ado-pickup <id> - Pick up existing work item for development
  /ado-update      - Sync current TodoWrite progress
  /ado-complete    - Mark work item as resolved/closed
  /ado-status      - Show current session status
  /ado-types       - List available work item types (including custom ones)
        `);
    }
  } catch (error) {
    logger.error('Command failed:', error);
    process.exit(1);
  }
}

// Run CLI if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}