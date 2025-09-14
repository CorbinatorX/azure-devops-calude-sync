// Types for Azure DevOps MCP Integration

export interface AzureDevOpsConfig {
  personalAccessToken: string;
  organization: string;
  project: string;
  team?: string;
  areaPath?: string;
  iterationPath?: string;
}

export interface WorkItem {
  id: number;
  url: string;
  title: string;
  workItemType: string;
  state: string;
  assignedTo?: {
    displayName: string;
    uniqueName: string;
    id: string;
  };
  areaPath: string;
  iterationPath: string;
  description?: string;
  tags?: string;
  priority?: number;
  effort?: number;
  fields: Record<string, any>;
  relations?: WorkItemRelation[];
  rev: number;
  changedDate: string;
  createdDate: string;
  createdBy: {
    displayName: string;
    uniqueName: string;
    id: string;
  };
  changedBy: {
    displayName: string;
    uniqueName: string;
    id: string;
  };
}

export interface WorkItemType {
  name: string;
  referenceName: string;
  description: string;
  color: string;
  icon: string;
  states: WorkItemState[];
  fields: WorkItemField[];
}

export interface WorkItemState {
  name: string;
  category: string;
  color: string;
}

export interface WorkItemField {
  referenceName: string;
  name: string;
  type: string;
  description?: string;
  readOnly: boolean;
  required: boolean;
  supportedOperations: string[];
  allowedValues?: any[];
}

export interface WorkItemRelation {
  rel: string;
  url: string;
  attributes?: Record<string, any>;
}

export interface WorkItemComment {
  id: number;
  text: string;
  createdBy: {
    displayName: string;
    uniqueName: string;
    id: string;
  };
  createdDate: string;
  modifiedBy: {
    displayName: string;
    uniqueName: string;
    id: string;
  };
  modifiedDate: string;
  url: string;
}

export interface WorkItemUpdate {
  id: number;
  rev: number;
  revisedBy: {
    displayName: string;
    uniqueName: string;
    id: string;
  };
  revisedDate: string;
  fields?: Record<string, {
    oldValue?: any;
    newValue?: any;
  }>;
  relations?: {
    added?: WorkItemRelation[];
    removed?: WorkItemRelation[];
    updated?: WorkItemRelation[];
  };
}

export interface AzureDevOpsProject {
  id: string;
  name: string;
  description?: string;
  url: string;
  state: string;
  revision: number;
  capabilities: Record<string, any>;
}

export interface TeamSettingsIteration {
  id: string;
  name: string;
  path: string;
  attributes: {
    startDate?: string;
    finishDate?: string;
    timeFrame: string;
  };
  url: string;
}

export interface BoardColumn {
  id: string;
  name: string;
  itemLimit: number;
  stateMappings: Record<string, string>;
  columnType: string;
  isSplit?: boolean;
  description?: string;
}

export interface TodoTask {
  content: string;
  status: 'pending' | 'in_progress' | 'completed';
  activeForm: string;
}

export interface SyncResult {
  success: boolean;
  workItemId?: number;
  error?: string;
  action: 'created' | 'updated' | 'moved' | 'skipped';
}

export interface MCPResponse<T = any> {
  content: Array<{
    type: string;
    text: string;
  }>;
  isError?: boolean;
}

export interface SyncOptions {
  createMissingIterations?: boolean;
  syncOnlyActiveSession?: boolean;
  addTags?: boolean;
  includeTimestamps?: boolean;
  workItemType?: string;
  assignToCurrentUser?: boolean;
}

// WIQL (Work Item Query Language) interfaces
export interface WiqlQuery {
  query: string;
}

export interface WiqlQueryResult {
  queryType: string;
  queryResultType: string;
  asOf: string;
  columns: WiqlColumn[];
  sortColumns: WiqlSortColumn[];
  workItems: WiqlWorkItem[];
}

export interface WiqlColumn {
  referenceName: string;
  name: string;
  url: string;
}

export interface WiqlSortColumn {
  field: WiqlColumn;
  descending: boolean;
}

export interface WiqlWorkItem {
  id: number;
  url: string;
}

// Session storage interface
export interface AzureDevOpsSession {
  currentWorkItemId?: number;
  currentWorkItemTitle?: string;
  currentWorkItemType?: string;
  linkedTasks?: TodoTask[];
  createdAt?: string;
  lastActivity?: string;
}