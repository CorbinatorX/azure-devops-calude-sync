// Test setup and global configurations

import { config } from 'dotenv';

// Load test environment variables
config({ path: '.env.test' });

// Mock console methods in tests unless specifically testing logging
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Global test timeout
jest.setTimeout(30000);

// Setup test environment variables if not present
if (!process.env.ADO_PERSONAL_ACCESS_TOKEN) {
  process.env.ADO_PERSONAL_ACCESS_TOKEN = 'test_personal_access_token';
}

if (!process.env.ADO_ORGANIZATION) {
  process.env.ADO_ORGANIZATION = 'test_organization';
}

if (!process.env.ADO_PROJECT) {
  process.env.ADO_PROJECT = 'test_project';
}

// Test mode flag
process.env.NODE_ENV = 'test';