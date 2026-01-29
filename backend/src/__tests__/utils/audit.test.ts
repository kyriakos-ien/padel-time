import { createAuditLog } from '../../utils/audit';
import { testSupabase, setupTestDatabase, resetDatabase, cleanupTestDatabase } from '../helpers/db';
import { testUsers } from '../helpers/fixtures';

describe('Audit Service', () => {
  let userId: string;

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await resetDatabase();

    const { data: user } = await testSupabase
      .from('users')
      .insert(testUsers.user1)
      .select()
      .single();
    userId = user.id;
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  describe('createAuditLog', () => {
    it('should create audit log entry', async () => {
      await createAuditLog({
        actor_user_id: userId,
        action: 'TEST_ACTION',
        entity_type: 'test',
        entity_id: 'test_id',
        metadata: { test: 'data' },
      });

      const { data: logs } = await testSupabase
        .from('audit_logs')
        .select('*')
        .eq('actor_user_id', userId)
        .eq('action', 'TEST_ACTION')
        .single();

      expect(logs).toBeDefined();
      expect(logs?.entity_type).toBe('test');
      expect(logs?.entity_id).toBe('test_id');
    });

    it('should create audit log without metadata', async () => {
      await createAuditLog({
        actor_user_id: userId,
        action: 'TEST_ACTION_2',
        entity_type: 'test',
        entity_id: 'test_id_2',
      });

      const { data: logs } = await testSupabase
        .from('audit_logs')
        .select('*')
        .eq('action', 'TEST_ACTION_2')
        .single();

      expect(logs).toBeDefined();
    });
  });
});
