import { logger } from '../../utils/logger';

describe('Logger', () => {
  it('should have info method', () => {
    expect(typeof logger.info).toBe('function');
  });

  it('should have error method', () => {
    expect(typeof logger.error).toBe('function');
  });

  it('should have warn method', () => {
    expect(typeof logger.warn).toBe('function');
  });

  it('should have debug method', () => {
    expect(typeof logger.debug).toBe('function');
  });

  it('should log info messages', () => {
    expect(() => logger.info('Test message')).not.toThrow();
  });

  it('should log error messages', () => {
    expect(() => logger.error('Test error')).not.toThrow();
  });

  it('should log with metadata', () => {
    expect(() =>
      logger.info('Test message', { key: 'value' })
    ).not.toThrow();
  });
});
