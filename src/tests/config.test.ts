import { ConfigManager, getConfig } from '../utils/config.js';

describe('ConfigManager', () => {
  beforeEach(() => {
    // Reset singleton instance for clean tests
    (ConfigManager as any).instance = undefined;
  });

  describe('getInstance', () => {
    it('should return a singleton instance', () => {
      const instance1 = ConfigManager.getInstance();
      const instance2 = ConfigManager.getInstance();
      expect(instance1).toBe(instance2);
    });
  });

  describe('getConfig', () => {
    it('should return configuration with required fields', () => {
      const config = getConfig();

      expect(config).toHaveProperty('personalAccessToken');
      expect(config).toHaveProperty('organization');
      expect(config).toHaveProperty('project');

      expect(typeof config.personalAccessToken).toBe('string');
      expect(typeof config.organization).toBe('string');
      expect(typeof config.project).toBe('string');
    });

    it('should include optional fields when provided', () => {
      const config = getConfig();

      // These may or may not be present depending on test setup
      if (config.team) {
        expect(typeof config.team).toBe('string');
      }
      if (config.areaPath) {
        expect(typeof config.areaPath).toBe('string');
      }
      if (config.iterationPath) {
        expect(typeof config.iterationPath).toBe('string');
      }
    });

    it('should return copy of config (not reference)', () => {
      const config1 = getConfig();
      const config2 = getConfig();

      expect(config1).toEqual(config2);
      expect(config1).not.toBe(config2);
    });
  });

});