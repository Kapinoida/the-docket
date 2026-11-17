import handler from '@/pages/api/hermes/pages';
import { createMocks } from 'node-mocks-http';
import { getPagesWithTasks } from '@/lib/db';

jest.mock('@/lib/db', () => ({
  __esModule: true,
  default: jest.fn(),
  getPagesWithTasks: jest.fn(),
}));

describe('GET /api/hermes/pages', () => {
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

  it('returns empty array when no pages', async () => {
    (getPagesWithTasks as jest.Mock).mockResolvedValue([]);

    const { req, res } = createMocks({ method: 'GET' });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(JSON.parse(res._getData())).toEqual([]);
  });

  it('returns pages with task counts and tasks', async () => {
    const mockPages = [
      {
        id: 1,
        title: 'Project Alpha',
        folder_id: null,
        task_count: 2,
        tasks: [
          {
            id: 10,
            content: 'First task',
            status: 'todo',
            due_date: '2026-11-20',
            commitment_level: 'must',
          },
          {
            id: 11,
            content: 'Second task',
            status: 'in_progress',
            due_date: null,
            commitment_level: 'should',
          },
        ],
      },
      {
        id: 2,
        title: 'Project Beta',
        folder_id: 1,
        task_count: 1,
        tasks: [
          {
            id: 12,
            content: 'Beta task',
            status: 'todo',
            due_date: null,
            commitment_level: null,
          },
        ],
      },
    ];
    (getPagesWithTasks as jest.Mock).mockResolvedValue(mockPages);

    const { req, res } = createMocks({ method: 'GET' });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    const result = JSON.parse(res._getData());
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      id: 1,
      title: 'Project Alpha',
      folder_id: null,
      task_count: 2,
      tasks: expect.arrayContaining([
        expect.objectContaining({ id: 10, content: 'First task' }),
        expect.objectContaining({ id: 11, content: 'Second task' }),
      ]),
    });
    expect(result[1].title).toBe('Project Beta');
    expect(result[1].task_count).toBe(1);
  });

  it('handles database errors', async () => {
    (getPagesWithTasks as jest.Mock).mockRejectedValue(new Error('Database error'));

    const { req, res } = createMocks({ method: 'GET' });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(500);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Failed to fetch pages' });
  });
});
