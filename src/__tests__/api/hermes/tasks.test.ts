import handler from '@/pages/api/hermes/tasks';
import { createMocks } from 'node-mocks-http';
import { createHermesTask } from '@/lib/db';

jest.mock('@/lib/db', () => ({
  __esModule: true,
  default: jest.fn(),
  createHermesTask: jest.fn(),
}));

describe('POST /api/hermes/tasks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.HERMES_API_KEY = 'test-api-key';
  });

  afterEach(() => {
    delete process.env.HERMES_API_KEY;
  });

  it('rejects non-POST methods', async () => {
    const { req, res } = createMocks({ method: 'GET' });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(405);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Method not allowed' });
  });

  it('rejects requests without valid API key', async () => {
    const { req, res } = createMocks({ method: 'POST' });
    req.headers = {};

    await handler(req, res);

    expect(res._getStatusCode()).toBe(401);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Unauthorized' });
    expect(createHermesTask).not.toHaveBeenCalled();
  });

  it('rejects requests with invalid API key', async () => {
    const { req, res } = createMocks({ method: 'POST' });
    req.headers = { 'x-hermes-api-key': 'wrong-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(401);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Unauthorized' });
    expect(createHermesTask).not.toHaveBeenCalled();
  });

  it('rejects requests without content', async () => {
    const { req, res } = createMocks({ method: 'POST', body: {} });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(400);
    expect(JSON.parse(res._getData())).toEqual({ error: 'content is required' });
    expect(createHermesTask).not.toHaveBeenCalled();
  });

  it('rejects requests with empty content', async () => {
    const { req, res } = createMocks({ method: 'POST', body: { content: '   ' } });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(400);
    expect(JSON.parse(res._getData())).toEqual({ error: 'content is required' });
    expect(createHermesTask).not.toHaveBeenCalled();
  });

  it('creates a task with minimal fields', async () => {
    const mockTask = { id: 1, content: 'Test task', status: 'todo' };
    (createHermesTask as jest.Mock).mockResolvedValue(mockTask);

    const { req, res } = createMocks({
      method: 'POST',
      body: { content: 'Test task' },
    });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(201);
    expect(JSON.parse(res._getData())).toEqual(mockTask);
    expect(createHermesTask).toHaveBeenCalledWith({
      content: 'Test task',
      due_date: null,
      recurrence_rule: null,
      page_id: null,
      commitment_level: null,
      next_action: null,
      end_time: null,
    });
  });

  it('creates a task with all fields', async () => {
    const mockTask = {
      id: 2,
      content: 'Complete task',
      due_date: '2026-11-15',
      recurrence_rule: { type: 'daily' },
      commitment_level: 'must',
      next_action: 'Start now',
      end_time: '2026-11-15T12:00:00Z',
      page_id: 5,
      status: 'todo',
    };
    (createHermesTask as jest.Mock).mockResolvedValue(mockTask);

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        content: 'Complete task',
        due_date: '2026-11-15',
        recurrence_rule: { type: 'daily' },
        commitment_level: 'must',
        next_action: 'Start now',
        end_time: '2026-11-15T12:00:00Z',
        page_id: 5,
      },
    });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(201);
    expect(createHermesTask).toHaveBeenCalledWith({
      content: 'Complete task',
      due_date: '2026-11-15',
      recurrence_rule: { type: 'daily' },
      commitment_level: 'must',
      next_action: 'Start now',
      end_time: '2026-11-15T12:00:00Z',
      page_id: 5,
    });
  });

  it('handles database errors', async () => {
    (createHermesTask as jest.Mock).mockRejectedValue(new Error('Database error'));

    const { req, res } = createMocks({
      method: 'POST',
      body: { content: 'Test task' },
    });
    req.headers = { 'x-hermes-api-key': 'test-api-key' };

    await handler(req, res);

    expect(res._getStatusCode()).toBe(500);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Failed to create task' });
  });
});
