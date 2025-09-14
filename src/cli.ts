#!/usr/bin/env node

import { createWorkItemFromPlan, pickupWorkItem, completeWorkItem, showStatus, updateWorkItem } from './slash-commands.js';
import chalk from 'chalk';

/**
 * CLI entry point for azure-devops-claude-sync package
 * Provides global CLI access to Azure DevOps integration commands
 */

const USAGE = `
${chalk.bold.blue('azure-devops-claude-sync')} - Azure DevOps integration for Claude Code TodoWrite

${chalk.bold('USAGE:')}
  azure-devops-claude-sync <command> [options]

${chalk.bold('COMMANDS:')}
  ${chalk.green('create')} [plan-text]     Create Azure DevOps work item from TodoWrite plan
  ${chalk.green('pickup')} <work-item-id>  Pick up existing work item for work
  ${chalk.green('status')}                 Show current session status
  ${chalk.green('update')} [note]          Update work item with current progress
  ${chalk.green('complete')} [note]        Mark current work item as complete
  ${chalk.green('help')}                   Show this help message

${chalk.bold('EXAMPLES:')}
  azure-devops-claude-sync create "Implement user authentication"
  azure-devops-claude-sync pickup 1234
  azure-devops-claude-sync status
  azure-devops-claude-sync complete "All tests passing"

${chalk.bold('SETUP:')}
  Ensure you have configured your Azure DevOps credentials in .azure-devops/.env:
  - ADO_PERSONAL_ACCESS_TOKEN
  - ADO_ORGANIZATION
  - ADO_PROJECT

For setup instructions, check the documentation.
`;

async function main() {
  const [,, command, ...args] = process.argv;

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    console.log(USAGE);
    return;
  }

  try {
    let result: string;

    switch (command) {
      case 'create':
        result = await createWorkItemFromPlan(args.join(' '));
        break;

      case 'pickup':
        if (args.length === 0) {
          console.error(chalk.red('❌ Error: Work item ID or name is required'));
          console.log('\nUsage: azure-devops-claude-sync pickup <work-item-id-or-name>');
          process.exit(1);
        }
        result = await pickupWorkItem(args[0]);
        break;

      case 'status':
        result = await showStatus();
        break;

      case 'update':
        result = await updateWorkItem([]); // TODO: Convert args to TodoTask[]
        break;

      case 'complete':
        result = await completeWorkItem();
        break;

      default:
        console.error(chalk.red(`❌ Unknown command: ${command}`));
        console.log('\nRun "azure-devops-claude-sync help" for available commands.');
        process.exit(1);
    }

    console.log(result);

  } catch (error) {
    console.error(chalk.red('❌ Command failed:'), error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

main().catch(error => {
  console.error(chalk.red('❌ Unexpected error:'), error);
  process.exit(1);
});