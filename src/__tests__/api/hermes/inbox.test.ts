import handler from '@/pages/api/hermes/inbox';
import { createMocks } from 'node-mocks-http';
import { getHermesInbox } from '@/lib/db';

jest.mock('@/lib/db', () => ({
  __esModule: true,
  default: jest.fn(),
  getHermesInbox: jest.fn(),
}));

describe('GET /api/hermes/inbox', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.HERMES_API_KEY = 'test-api-key';
  });

  afterEach(() => {
    delete process.env.HERMES_API_KEY;
  });

  it('rejects non-GET methods', async () => {
    const { req, res } = createMocks({ method: 'POST' });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(405);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Method not allowed' });
  });

  it('rejects requests without valid API key', async () => {
    const { req, res } = createMocks({ method: 'GET' });
    req.headers = {};

    await handler(req, res);

    expect(res._getStatusCode()).toBe(401);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Unauthorized' });
  });

  it('returns empty array when no tasks', async () => {
    (getHermesInbox as jest.Mock).mockResolvedValue([]);

    const { req, res } = createMocks({ method: 'GET' });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(JSON.parse(res._getData())).toEqual([]);
  });

  it('returns tasks needing attention', async () => {
    const mockTasks = [
      {
        id: 1,
        content: 'Unprocessed task',
        due_date: null,
        commitment_level: null,
        created_at: '2026-11-15T10:00:00Z',
        next_action: null,
      },
      {
        id: 2,
        content: 'Another unprocessed',
        due_date: '2026-11-20',
        commitment_level: null,
        created_at: '2026-11-14T10:00:00Z',
        next_action: 'Review',
      },
    ];
    (getHermesInbox as jest.Mock).mockResolvedValue(mockTasks);

    const { req, res } = createMocks({ method: 'GET' });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(JSON.parse(res._getData())).toEqual(mockTasks);
  });

  it('filters by since parameter', async () => {
    const mockTasks = [
      {
        id: 1,
        content: 'Recent task',
        created_at: '2026-11-15T10:00:00Z',
        due_date: null,
        commitment_level: null,
        next_action: null,
      },
      {
        id: 2,
        content: 'Older task',
        created_at: '2026-11-10T10:00:00Z',
        due_date: null,
        commitment_level: null,
        next_action: null,
      },
    ];
    (getHermesInbox as jest.Mock).mockResolvedValue(mockTasks);

    const { req, res } = createMocks({
      method: 'GET',
      query: { since: '2026-11-12T00:00:00Z' },
    });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    const result = JSON.parse(res._getData());
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
  });

  it('limits results', async () => {
    const mockTasks = [
      { id: 1, content: 'Task 1', created_at: '2026-11-15T10:00:00Z', due_date: null, commitment_level: null, next_action: null },
      { id: 2, content: 'Task 2', created_at: '2026-11-14T10:00:00Z', due_date: null, commitment_level: null, next_action: null },
      { id: 3, content: 'Task 3', created_at: '2026-11-13T10:00:00Z', due_date: null, commitment_level: null, next_action: null },
    ];
    (getHermesInbox as jest.Mock).mockResolvedValue(mockTasks);

    const { req, res } = createMocks({
      method: 'GET',
      query: { limit: '2' },
    });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    const result = JSON.parse(res._getData());
    expect(result).toHaveLength(2);
  });

  it('handles database errors', async () => {
    (getHermesInbox as jest.Mock).mockRejectedValue(new Error('Database error'));

    const { req, res } = createMocks({ method: 'GET' });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(500);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Failed to fetch inbox' });
  });
});
