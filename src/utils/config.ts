import { config as dotenvConfig } from 'dotenv';
import { join } from 'path';
import { existsSync } from 'fs';
import { AzureDevOpsConfig } from '../types/azure-devops.js';

// Load environment variables from .azure-devops/.env if it exists, otherwise fallback to .env
const adoEnvPath = join(process.cwd(), '.azure-devops', '.env');
const rootEnvPath = join(process.cwd(), '.env');

if (existsSync(adoEnvPath)) {
  dotenvConfig({ path: adoEnvPath });
} else if (existsSync(rootEnvPath)) {
  dotenvConfig({ path: rootEnvPath });
} else {
  dotenvConfig(); // Default behavior
}

export class ConfigManager {
  private static instance: ConfigManager;
  private config: AzureDevOpsConfig;

  private constructor() {
    this.validateEnvironment();
    this.config = this.loadConfig();
  }

  static getInstance(): ConfigManager {
    if (!ConfigManager.instance) {
      ConfigManager.instance = new ConfigManager();
    }
    return ConfigManager.instance;
  }

  private validateEnvironment(): void {
    const required = ['ADO_PERSONAL_ACCESS_TOKEN', 'ADO_ORGANIZATION', 'ADO_PROJECT'];
    const missing = required.filter(key => !process.env[key]);

    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}\nPlease create .azure-devops/.env (or .env) and fill in your Azure DevOps credentials.`);
    }
  }

  private loadConfig(): AzureDevOpsConfig {
    return {
      personalAccessToken: process.env.ADO_PERSONAL_ACCESS_TOKEN!,
      organization: process.env.ADO_ORGANIZATION!,
      project: process.env.ADO_PROJECT!,
      team: process.env.ADO_TEAM,
      areaPath: process.env.ADO_AREA_PATH,
      iterationPath: process.env.ADO_ITERATION_PATH,
    };
  }

  getConfig(): AzureDevOpsConfig {
    return { ...this.config };
  }

  updateConfig(updates: Partial<AzureDevOpsConfig>): void {
    this.config = { ...this.config, ...updates };
  }
}

export const getConfig = (): AzureDevOpsConfig => {
  return ConfigManager.getInstance().getConfig();
};