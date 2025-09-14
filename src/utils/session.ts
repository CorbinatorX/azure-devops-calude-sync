import { writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { TodoTask, AzureDevOpsSession } from '../types/index.js';
import { logger } from './logger.js';

const SESSION_FILE = '.azure-devops-session.json';

export function loadSession(): AzureDevOpsSession {
  try {
    if (existsSync(SESSION_FILE)) {
      const data = readFileSync(SESSION_FILE, 'utf8');
      return JSON.parse(data);
    }
    return {};
  } catch (error) {
    logger.warn('Failed to load session:', error);
    return {};
  }
}

export function saveSession(session: AzureDevOpsSession): void {
  try {
    session.lastActivity = new Date().toISOString();
    writeFileSync(SESSION_FILE, JSON.stringify(session, null, 2));
  } catch (error) {
    logger.error('Failed to save session:', error);
  }
}

export function clearSession(): void {
  try {
    writeFileSync(SESSION_FILE, JSON.stringify({}));
    logger.info('Session cleared');
  } catch (error) {
    logger.error('Failed to clear session:', error);
  }
}

export function setActiveWorkItem(workItemId: number, workItemTitle: string, workItemType: string, tasks: TodoTask[]): void {
  const session = loadSession();
  session.currentWorkItemId = workItemId;
  session.currentWorkItemTitle = workItemTitle;
  session.currentWorkItemType = workItemType;
  session.linkedTasks = tasks;
  if (!session.createdAt) {
    session.createdAt = new Date().toISOString();
  }
  saveSession(session);
}

export function getActiveWorkItem(): AzureDevOpsSession | null {
  const session = loadSession();
  if (session.currentWorkItemId) {
    return session;
  }
  return null;
}

// Legacy compatibility functions (for migration)
export function setActiveCard(cardId: string, cardName: string, tasks: TodoTask[]): void {
  // Convert card ID to work item ID (assuming numeric)
  const workItemId = parseInt(cardId);
  if (!isNaN(workItemId)) {
    setActiveWorkItem(workItemId, cardName, 'Task', tasks);
  }
}

export function getActiveCard(): AzureDevOpsSession | null {
  return getActiveWorkItem();
}

export function updateSessionTasks(tasks: TodoTask[]): void {
  const session = loadSession();
  if (session.currentWorkItemId) {
    session.linkedTasks = tasks;
    saveSession(session);
  }
}