import {
  AzureDevOpsConfig,
  WorkItem,
  WorkItemType,
  WorkItemComment,
  WorkItemUpdate,
  AzureDevOpsProject,
  BoardColumn,
  WiqlQuery,
  WiqlQueryResult,
  SyncResult
} from '../types/azure-devops.js';
import { getConfig } from '../utils/config.js';
import { logger } from '../utils/logger.js';

export class AzureDevOpsMCPClient {
  private config: AzureDevOpsConfig;
  private workItemTypes: Map<string, WorkItemType> = new Map();
  private boardColumns: Map<string, BoardColumn> = new Map();

  constructor() {
    this.config = getConfig();
  }

  /**
   * Initialize connection to Azure DevOps via MCP server
   */
  async connect(): Promise<void> {
    try {
      logger.info('Connecting to Azure DevOps via MCP server...');

      // Test connection by getting current user context
      const project = await this.getProject();
      if (project.name) {
        logger.info(`Connected to Azure DevOps project: ${project.name}`);
      }

      // Auto-discover work item types and board columns
      await this.discoverWorkItemTypes();
      await this.discoverBoardColumns();

    } catch (error) {
      logger.error('Failed to connect to Azure DevOps MCP server:', error);
      throw error;
    }
  }

  /**
   * Make authenticated request to Azure DevOps via MCP server
   * This will use the Microsoft MCP server instead of direct REST API calls
   */
  private async makeRequest(endpoint: string, method: 'GET' | 'POST' | 'PATCH' | 'DELETE' = 'GET', body?: any): Promise<any> {
    // TODO: Replace with actual MCP server integration
    // This is a placeholder that will be replaced with the Microsoft MCP SDK calls
    const baseUrl = `https://dev.azure.com/${this.config.organization}`;
    const url = `${baseUrl}/${this.config.project}/_apis${endpoint}?api-version=7.0`;

    const options: RequestInit = {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${Buffer.from(`:${this.config.personalAccessToken}`).toString('base64')}`,
      },
    };

    if (body && (method === 'POST' || method === 'PATCH')) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      throw new Error(`Azure DevOps API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Get project information
   */
  async getProject(): Promise<AzureDevOpsProject> {
    return this.makeRequest('');
  }

  /**
   * Discover and cache work item types from the project
   */
  async discoverWorkItemTypes(): Promise<void> {
    try {
      const result = await this.makeRequest('/wit/workitemtypes');
      const workItemTypes = result.value || [];

      for (const wit of workItemTypes) {
        this.workItemTypes.set(wit.name, wit);
      }

      logger.info(`Discovered ${this.workItemTypes.size} work item types:`,
        Array.from(this.workItemTypes.keys()));
    } catch (error) {
      logger.error('Failed to discover work item types:', error);
    }
  }

  /**
   * Discover and cache board columns
   */
  async discoverBoardColumns(): Promise<void> {
    try {
      const teamsResult = await this.makeRequest('/teams');
      const teams = teamsResult.value || [];

      if (teams.length > 0) {
        const team = this.config.team ?
          teams.find((t: any) => t.name === this.config.team) :
          teams[0];

        if (team) {
          const boardResult = await this.makeRequest(`/${team.id}/_apis/work/boards`);
          const boards = boardResult.value || [];

          if (boards.length > 0) {
            const board = boards[0]; // Use first board
            const columnsResult = await this.makeRequest(`/${team.id}/_apis/work/boards/${board.id}/columns`);
            const columns = columnsResult.value || [];

            for (const column of columns) {
              this.boardColumns.set(column.name, column);
            }

            logger.info(`Discovered ${this.boardColumns.size} board columns:`,
              Array.from(this.boardColumns.keys()));
          }
        }
      }
    } catch (error) {
      logger.error('Failed to discover board columns:', error);
    }
  }

  /**
   * Get available work item types
   */
  getWorkItemTypes(): WorkItemType[] {
    return Array.from(this.workItemTypes.values());
  }

  /**
   * Get work item type by name
   */
  getWorkItemType(typeName: string): WorkItemType | undefined {
    return this.workItemTypes.get(typeName);
  }

  /**
   * Create a new work item
   */
  async createWorkItem(
    title: string,
    workItemType: string,
    description?: string,
    additionalFields?: Record<string, any>
  ): Promise<WorkItem> {
    const fields: Record<string, any> = {
      'System.Title': title,
      'System.WorkItemType': workItemType,
      ...additionalFields
    };

    if (description) {
      fields['System.Description'] = description;
    }

    // Set default area path and iteration path if configured
    if (this.config.areaPath) {
      fields['System.AreaPath'] = this.config.areaPath;
    }

    if (this.config.iterationPath) {
      fields['System.IterationPath'] = this.config.iterationPath;
    }

    const body = Object.entries(fields).map(([field, value]) => ({
      op: 'add',
      path: `/fields/${field}`,
      value: value
    }));

    return this.makeRequest(`/wit/workitems/$${workItemType}`, 'POST', body);
  }

  /**
   * Update work item
   */
  async updateWorkItem(
    workItemId: number,
    updates: Record<string, any>
  ): Promise<WorkItem> {
    const body = Object.entries(updates).map(([field, value]) => ({
      op: 'add',
      path: `/fields/${field}`,
      value: value
    }));

    return this.makeRequest(`/wit/workitems/${workItemId}`, 'PATCH', body);
  }

  /**
   * Get work item by ID
   */
  async getWorkItem(workItemId: number): Promise<WorkItem> {
    return this.makeRequest(`/wit/workitems/${workItemId}?$expand=all`);
  }

  /**
   * Get work item comments
   */
  async getWorkItemComments(workItemId: number): Promise<WorkItemComment[]> {
    const result = await this.makeRequest(`/wit/workitems/${workItemId}/comments`);
    return result.comments || [];
  }

  /**
   * Add comment to work item
   */
  async addWorkItemComment(workItemId: number, comment: string): Promise<WorkItemComment> {
    const body = { text: comment };
    return this.makeRequest(`/wit/workitems/${workItemId}/comments`, 'POST', body);
  }

  /**
   * Get work item updates/history
   */
  async getWorkItemUpdates(workItemId: number): Promise<WorkItemUpdate[]> {
    const result = await this.makeRequest(`/wit/workitems/${workItemId}/updates`);
    return result.value || [];
  }

  /**
   * Get complete chronological history of a work item (description + comments + updates)
   */
  async getWorkItemHistory(workItemId: number): Promise<{
    description: string;
    history: Array<{
      date: string;
      type: 'description' | 'comment' | 'state_change' | 'field_update';
      content: string;
      author?: string;
      fieldName?: string;
      oldValue?: any;
      newValue?: any;
    }>;
  }> {
    const [workItem, comments, updates] = await Promise.all([
      this.getWorkItem(workItemId),
      this.getWorkItemComments(workItemId),
      this.getWorkItemUpdates(workItemId)
    ]);

    const history: Array<{
      date: string;
      type: 'description' | 'comment' | 'state_change' | 'field_update';
      content: string;
      author?: string;
      fieldName?: string;
      oldValue?: any;
      newValue?: any;
    }> = [];

    // Add initial description
    if (workItem.fields['System.Description']) {
      history.push({
        date: workItem.fields['System.CreatedDate'],
        type: 'description',
        content: workItem.fields['System.Description'],
        author: workItem.fields['System.CreatedBy']?.displayName || 'system'
      });
    }

    // Add comments chronologically
    for (const comment of comments) {
      history.push({
        date: comment.createdDate,
        type: 'comment',
        content: comment.text,
        author: comment.createdBy.displayName
      });
    }

    // Add field updates chronologically
    for (const update of updates) {
      const author = update.revisedBy.displayName;

      if (update.fields) {
        for (const [fieldName, fieldChange] of Object.entries(update.fields)) {
          if (fieldName === 'System.State') {
            history.push({
              date: update.revisedDate,
              type: 'state_change',
              content: `State changed from "${fieldChange.oldValue}" to "${fieldChange.newValue}"`,
              author,
              fieldName,
              oldValue: fieldChange.oldValue,
              newValue: fieldChange.newValue
            });
          } else if (fieldName === 'System.Description') {
            history.push({
              date: update.revisedDate,
              type: 'field_update',
              content: `Description updated`,
              author,
              fieldName
            });
          } else {
            history.push({
              date: update.revisedDate,
              type: 'field_update',
              content: `${fieldName} updated`,
              author,
              fieldName,
              oldValue: fieldChange.oldValue,
              newValue: fieldChange.newValue
            });
          }
        }
      }
    }

    // Sort by date to ensure chronological order
    history.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return {
      description: workItem.fields['System.Description'] || '',
      history
    };
  }

  /**
   * Execute WIQL query
   */
  async executeWiqlQuery(query: string): Promise<WiqlQueryResult> {
    const body: WiqlQuery = { query };
    return this.makeRequest('/wit/wiql', 'POST', body);
  }

  /**
   * Search work items by title
   */
  async searchWorkItems(query: string): Promise<WorkItem[]> {
    const wiqlQuery = `
      SELECT [System.Id], [System.Title], [System.WorkItemType], [System.State]
      FROM WorkItems
      WHERE [System.TeamProject] = '${this.config.project}'
      AND [System.Title] CONTAINS '${query.replace(/'/g, "''")}'
    `;

    const queryResult = await this.executeWiqlQuery(wiqlQuery);

    if (queryResult.workItems.length === 0) {
      return [];
    }

    const workItemIds = queryResult.workItems.map(wi => wi.id);
    const workItemsResult = await this.makeRequest(
      `/wit/workitems?ids=${workItemIds.join(',')}&$expand=all`
    );

    return workItemsResult.value || [];
  }

  /**
   * Get work items by state
   */
  async getWorkItemsByState(state: string, workItemType?: string): Promise<WorkItem[]> {
    let wiqlQuery = `
      SELECT [System.Id], [System.Title], [System.WorkItemType], [System.State]
      FROM WorkItems
      WHERE [System.TeamProject] = '${this.config.project}'
      AND [System.State] = '${state}'
    `;

    if (workItemType) {
      wiqlQuery += ` AND [System.WorkItemType] = '${workItemType}'`;
    }

    const queryResult = await this.executeWiqlQuery(wiqlQuery);

    if (queryResult.workItems.length === 0) {
      return [];
    }

    const workItemIds = queryResult.workItems.map(wi => wi.id);
    const workItemsResult = await this.makeRequest(
      `/wit/workitems?ids=${workItemIds.join(',')}&$expand=all`
    );

    return workItemsResult.value || [];
  }

  /**
   * Health check - verify connection and project access
   */
  async healthCheck(): Promise<boolean> {
    try {
      const project = await this.getProject();
      logger.info(`Health check passed - Project: ${project.name}`);
      return true;
    } catch (error) {
      if (error instanceof Error) {
        logger.error('Health check failed:', { message: error.message, stack: error.stack });
      } else {
        logger.error('Health check failed:', error);
      }
      return false;
    }
  }
}