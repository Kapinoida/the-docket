import handler from '@/pages/api/hermes/tasks/[id]';
import { createMocks } from 'node-mocks-http';
import { updateHermesTask } from '@/lib/db';

jest.mock('@/lib/db', () => ({
  __esModule: true,
  default: jest.fn(),
  updateHermesTask: jest.fn(),
}));

describe('PUT /api/hermes/tasks/[id]', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.HERMES_API_KEY = 'test-api-key';
  });

  afterEach(() => {
    delete process.env.HERMES_API_KEY;
  });

  it('rejects non-PUT methods', async () => {
    const { req, res } = createMocks({ method: 'GET' });
    req.query = { id: '1' };
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(405);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Method not allowed' });
  });

  it('rejects requests without valid API key', async () => {
    const { req, res } = createMocks({ method: 'PUT' });
    req.query = { id: '1' };
    req.headers = {};

    await handler(req, res);

    expect(res._getStatusCode()).toBe(401);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Unauthorized' });
  });

  it('rejects invalid task IDs', async () => {
    const { req, res } = createMocks({ method: 'PUT' });
    req.query = { id: 'abc' };
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(400);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Invalid task ID' });
  });

  it('returns 404 when task not found', async () => {
    (updateHermesTask as jest.Mock).mockResolvedValue(null);

    const { req, res } = createMocks({
      method: 'PUT',
      body: { content: 'Updated content' },
    });
    req.query = { id: '999' };
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(404);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Task not found' });
  });

  it('updates task content only', async () => {
    const mockTask = { id: 1, content: 'Updated', status: 'todo' };
    (updateHermesTask as jest.Mock).mockResolvedValue(mockTask);

    const { req, res } = createMocks({
      method: 'PUT',
      body: { content: 'Updated' },
    });
    req.query = { id: '1' };
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(JSON.parse(res._getData())).toEqual(mockTask);
    expect(updateHermesTask).toHaveBeenCalledWith(1, {
      content: 'Updated',
      due_date: undefined,
      commitment_level: undefined,
      next_action: undefined,
      status: undefined,
      page_id: undefined,
    });
  });

  it('updates task with all fields', async () => {
    const mockTask = {
      id: 2,
      content: 'Complete task',
      status: 'done',
      due_date: '2026-11-20',
      commitment_level: 'must',
      next_action: 'Review',
    };
    (updateHermesTask as jest.Mock).mockResolvedValue(mockTask);

    const { req, res } = createMocks({
      method: 'PUT',
      body: {
        content: 'Complete task',
        due_date: '2026-11-20',
        commitment_level: 'must',
        next_action: 'Review',
        status: 'done',
        page_id: 5,
      },
    });
    req.query = { id: '2' };
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(updateHermesTask).toHaveBeenCalledWith(2, {
      content: 'Complete task',
      due_date: '2026-11-20',
      commitment_level: 'must',
      next_action: 'Review',
      status: 'done',
      page_id: 5,
    });
  });

  it('handles database errors', async () => {
    (updateHermesTask as jest.Mock).mockRejectedValue(new Error('Database error'));

    const { req, res } = createMocks({
      method: 'PUT',
      body: { content: 'Test' },
    });
    req.query = { id: '1' };
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(500);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Failed to update task' });
  });
});
