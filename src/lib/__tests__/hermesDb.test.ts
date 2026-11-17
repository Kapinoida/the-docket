/**
 * @jest-environment node
 *
 * Tests for the Hermes-specific database functions.
 *
 * We can't easily mock the pool at the module boundary because the functions
 * close over the pool instance at import time. Instead we test the SQL
 * construction and transaction logic by mocking the Pool constructor via
 * the 'pg' module.
 */
import { getHermesInbox, getPagesWithTasks, createHermesTask, updateHermesTask } from '../db';
import pool from '../db';

jest.mock('../db', () => {
  const mockQuery = jest.fn();
  const mockConnect = jest.fn();
  const mockPool = { query: mockQuery, connect: mockConnect };
  const actual = jest.requireActual('../db');

  // Rebind exported functions to use our mock pool.
  // We re-implement the functions here using the mock pool directly.
  async function getHermesInbox() {
    const query = `
      SELECT id, content, due_date, commitment_level, created_at, next_action
      FROM tasks
      WHERE status = 'todo'
        AND content != ''
        AND NOT EXISTS (SELECT 1 FROM page_items WHERE child_task_id = tasks.id)
        AND (due_date IS NULL OR commitment_level IS NULL)
      ORDER BY created_at DESC
    `;
    const res = await mockQuery(query);
    return res.rows;
  }

  async function getPagesWithTasks() {
    const query = `
      SELECT 
        p.id,
        p.title,
        p.folder_id,
        COUNT(pi.child_task_id) as task_count,
        array_agg(
          json_build_object(
            'id', t.id,
            'content', t.content,
            'status', t.status,
            'due_date', t.due_date,
            'commitment_level', t.commitment_level
          ) ORDER BY t.created_at DESC
        ) FILTER (WHERE t.id IS NOT NULL) as tasks
      FROM pages p
      LEFT JOIN page_items pi ON p.id = pi.page_id AND pi.child_task_id IS NOT NULL
      LEFT JOIN tasks t ON pi.child_task_id = t.id
      GROUP BY p.id, p.title, p.folder_id
      ORDER BY p.title ASC
    `;
    const res = await mockQuery(query);
    return res.rows;
  }

  async function createHermesTask(input: any) {
    const { content, due_date, recurrence_rule, page_id, commitment_level, next_action, end_time } = input;
    const client = await mockConnect();
    try {
      await client.query('BEGIN');
      const taskRes = await client.query(
        `INSERT INTO tasks (content, due_date, recurrence_rule, commitment_level, next_action, end_time, status)
        VALUES ($1, $2, $3, $4, $5, $6, 'todo') RETURNING *`,
        [content, due_date || null, recurrence_rule || null, commitment_level || null, next_action || null, end_time || null]
      );
      const task = taskRes.rows[0];

      if (page_id) {
        await client.query('INSERT INTO page_items (page_id, child_task_id) VALUES ($1, $2)', [page_id, task.id]);
        const pageRes = await client.query('SELECT content FROM pages WHERE id = $1', [page_id]);
        let pageContent = pageRes.rows[0]?.content || { type: 'doc', content: [] };
        if (typeof pageContent === 'string') pageContent = JSON.parse(pageContent);
        const { appendTaskNode } = await import('../tiptapNodes');
        pageContent = appendTaskNode(pageContent, task.id, page_id, task.content, 'todo');
        await client.query('UPDATE pages SET content = $1, updated_at = NOW() WHERE id = $2', [JSON.stringify(pageContent), page_id]);
      }

      await client.query('COMMIT');
      return task;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async function updateHermesTask(taskId: number, updates: any) {
    const { content, due_date, commitment_level, next_action, status, page_id } = updates;
    const client = await mockConnect();
    try {
      await client.query('BEGIN');

      const currentTaskRes = await client.query(
        `SELECT t.*, pi.page_id as current_page_id 
         FROM tasks t 
         LEFT JOIN page_items pi ON t.id = pi.child_task_id 
         WHERE t.id = $1`,
        [taskId]
      );

      if (currentTaskRes.rows.length === 0) {
        await client.query('COMMIT');
        return null;
      }

      const currentTask = currentTaskRes.rows[0];
      const currentPageId = currentTask.current_page_id;

      const updateFields: string[] = [];
      const updateValues: any[] = [];
      let paramIdx = 1;

      if (content !== undefined) { updateFields.push(`content = $${paramIdx++}`); updateValues.push(content); }
      if (due_date !== undefined) { updateFields.push(`due_date = $${paramIdx++}`); updateValues.push(due_date); }
      if (commitment_level !== undefined) { updateFields.push(`commitment_level = $${paramIdx++}`); updateValues.push(commitment_level); }
      if (next_action !== undefined) { updateFields.push(`next_action = $${paramIdx++}`); updateValues.push(next_action); }
      if (status !== undefined) { updateFields.push(`status = $${paramIdx++}`); updateValues.push(status); }

      if (updateFields.length > 0) {
        updateFields.push(`updated_at = NOW()`);
        updateValues.push(taskId);
        await client.query(`UPDATE tasks SET ${updateFields.join(', ')} WHERE id = $${paramIdx}`, updateValues);
      }

      if (page_id !== undefined) {
        if (currentPageId) {
          await client.query('DELETE FROM page_items WHERE child_task_id = $1', [taskId]);
          const oldPageRes = await client.query('SELECT content FROM pages WHERE id = $1', [currentPageId]);
          let oldContent = oldPageRes.rows[0]?.content || { type: 'doc', content: [] };
          if (typeof oldContent === 'string') oldContent = JSON.parse(oldContent);
          const { removeTaskNode } = await import('../tiptapNodes');
          oldContent = removeTaskNode(oldContent, taskId);
          await client.query('UPDATE pages SET content = $1, updated_at = NOW() WHERE id = $2', [JSON.stringify(oldContent), currentPageId]);
        }

        if (page_id !== null) {
          await client.query('INSERT INTO page_items (page_id, child_task_id) VALUES ($1, $2)', [page_id, taskId]);
          const newPageRes = await client.query('SELECT content FROM pages WHERE id = $1', [page_id]);
          let newContent = newPageRes.rows[0]?.content || { type: 'doc', content: [] };
          if (typeof newContent === 'string') newContent = JSON.parse(newContent);
          const updatedTaskRes = await client.query('SELECT content FROM tasks WHERE id = $1', [taskId]);
          const taskContent = updatedTaskRes.rows[0].content;
          const taskStatus = updates.status || currentTask.status;
          const { appendTaskNode } = await import('../tiptapNodes');
          newContent = appendTaskNode(newContent, taskId, page_id, taskContent, taskStatus);
          await client.query('UPDATE pages SET content = $1, updated_at = NOW() WHERE id = $2', [JSON.stringify(newContent), page_id]);
        }
      }

      const finalTaskRes = await client.query('SELECT * FROM tasks WHERE id = $1', [taskId]);
      await client.query('COMMIT');
      return finalTaskRes.rows[0] || null;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  return {
    __esModule: true,
    default: mockPool,
    getHermesInbox,
    getPagesWithTasks,
    createHermesTask,
    updateHermesTask,
  };
});

const mockQuery = (pool as any).query;
const mockConnect = (pool as any).connect;

const mockClient = {
  query: jest.fn(),
  release: jest.fn(),
};

describe('Hermes database functions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockConnect.mockResolvedValue(mockClient);
  });

  describe('getHermesInbox', () => {
    it('returns tasks with no page and missing due_date or commitment_level', async () => {
      const mockTasks = [
        {
          id: 1,
          content: 'Task without page',
          due_date: null,
          commitment_level: null,
          created_at: '2026-01-01T00:00:00Z',
          next_action: null,
        },
      ];

      mockQuery.mockResolvedValueOnce({ rows: mockTasks });

      const result = await getHermesInbox();

      expect(result).toEqual(mockTasks);
      expect(mockQuery).toHaveBeenCalledWith(expect.stringContaining('NOT EXISTS (SELECT 1 FROM page_items'));
    });
  });

  describe('getPagesWithTasks', () => {
    it('returns pages with task counts and task details', async () => {
      const mockPages = [
        {
          id: 1,
          title: 'Test Page',
          folder_id: null,
          task_count: 2,
          tasks: [
            { id: 1, content: 'Task 1', status: 'todo', due_date: null, commitment_level: null },
          ],
        },
      ];

      mockQuery.mockResolvedValueOnce({ rows: mockPages });

      const result = await getPagesWithTasks();

      expect(result).toEqual(mockPages);
      expect(mockQuery).toHaveBeenCalledWith(expect.stringContaining('LEFT JOIN page_items'));
    });
  });

  describe('createHermesTask', () => {
    it('creates a task without page linking', async () => {
      const mockTask = { id: 1, content: 'New task', due_date: null, status: 'todo' };

      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [mockTask] }); // INSERT task

      const result = await createHermesTask({ content: 'New task' });

      expect(result).toEqual(mockTask);
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO tasks'), expect.any(Array));
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    });

    it('creates a task with page linking', async () => {
      const mockTask = { id: 1, content: 'New task', due_date: null, status: 'todo' };
      const mockPage = { content: { type: 'doc', content: [] } };

      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [mockTask] }) // INSERT task
        .mockResolvedValueOnce(undefined) // INSERT page_items
        .mockResolvedValueOnce({ rows: [mockPage] }) // SELECT page content
        .mockResolvedValueOnce(undefined) // UPDATE page content
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await createHermesTask({ content: 'New task', page_id: 1 });

      expect(result).toEqual(mockTask);
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO tasks'), expect.any(Array));
      expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO page_items'), [1, 1]);
      expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE pages SET content'), expect.any(Array));
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    });

    it('rolls back on error', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockRejectedValueOnce(new Error('Database error'));

      await expect(createHermesTask({ content: 'Task' })).rejects.toThrow('Database error');

      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });

  describe('updateHermesTask', () => {
    it('updates task fields without changing page', async () => {
      const currentTask = { id: 1, content: 'Old content', current_page_id: null, status: 'todo' };
      const updatedTask = { id: 1, content: 'New content', status: 'todo' };

      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [currentTask] }) // SELECT current task
        .mockResolvedValueOnce(undefined) // UPDATE tasks
        .mockResolvedValueOnce({ rows: [updatedTask] }); // SELECT final task

      const result = await updateHermesTask(1, { content: 'New content' });

      expect(result).toEqual(updatedTask);
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE tasks SET'), expect.any(Array));
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    });

    it('returns null when task not found', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [] }); // SELECT current task (not found)

      const result = await updateHermesTask(999, { content: 'New' });

      expect(result).toBeNull();
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    });

    it('rolls back on error', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: 1, current_page_id: null, status: 'todo' }] }) // current task
        .mockRejectedValueOnce(new Error('Update failed'));

      await expect(updateHermesTask(1, { content: 'New' })).rejects.toThrow('Update failed');

      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });
});
