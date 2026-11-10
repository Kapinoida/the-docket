import type { NextApiRequest, NextApiResponse } from 'next';
import pool, { addItemToPage, createTombstone, deleteTaskReferences, updateTask, deleteTask } from '../../../../lib/db';
import { spawnNextRecurrence } from '../../../../lib/recurrence';
import { isValidEndTime } from '../../../../lib/taskTime';
import type { TaskStatus, CommitmentLevel, RecurrenceRule } from '../../../../types';

interface TaskUpdateFields {
  content?: string;
  status?: TaskStatus;
  due_date?: string | null;
  end_time?: Date | string | null;
  recurrence_rule?: RecurrenceRule;
  next_action?: string | null;
  commitment_level?: CommitmentLevel | null;
  waiting_on?: string | null;
  waiting_since?: string | null;
  follow_up_date?: Date | string | null;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const { method } = req;
  const { id } = req.query;
  const taskId = Number(id);

  if (isNaN(taskId)) return res.status(400).json({ error: 'Invalid Task ID' });

  try {
    switch (method) {
      case 'PUT':
        const { content, status, due_date, end_time, addToPageId, next_action, commitment_level, waiting_on, follow_up_date } = req.body;
        
        if (addToPageId) {
            const taskRes = await pool.query("SELECT content FROM tasks WHERE id = $1", [taskId]);
            const taskContent = taskRes.rows[0]?.content || "";
            const pageRes = await pool.query("SELECT content FROM pages WHERE id = $1", [addToPageId]);
            if (pageRes.rows.length > 0) {
                let pageContent = pageRes.rows[0].content;
                if (!pageContent || typeof pageContent !== "object" || pageContent.type !== "doc") {
                    pageContent = { type: "doc", content: [] };
                }
                pageContent.content.push({
                    type: "v2Task",
                    attrs: { taskId, pageId: Number(addToPageId), status: "todo", autoFocus: false, due_date: null },
                    content: [{ type: "text", text: taskContent }]
                });
                await pool.query("UPDATE pages SET content = $1, updated_at = NOW() WHERE id = $2", [JSON.stringify(pageContent), addToPageId]);
            }
            await addItemToPage(Number(addToPageId), taskId, "task");
        }

        const fields: TaskUpdateFields = {};
        if (content !== undefined) fields.content = content;
        if (status !== undefined) {
            fields.status = status;
            if (status === 'done') {
                await spawnNextRecurrence(taskId);
            }
            if (status === 'waiting') {
                fields.waiting_since = new Date().toISOString();
            } else {
                fields.waiting_on = null;
                fields.waiting_since = null;
                fields.follow_up_date = null;
            }
        }
        if (due_date !== undefined) {
          fields.due_date = due_date;
          if (due_date === null) fields.end_time = null;
        }
        if (end_time !== undefined) {
          const existingRes = await pool.query('SELECT due_date FROM tasks WHERE id = $1', [taskId]);
          const existingDue = existingRes.rows[0]?.due_date ?? undefined;
          const parsedEnd = end_time === null ? null : new Date(end_time);
          if (parsedEnd && isNaN(parsedEnd.getTime())) return res.status(400).json({ error: 'Invalid end_time' });
          if (parsedEnd && !isValidEndTime(fields.due_date !== undefined ? fields.due_date : existingDue, parsedEnd)) {
            return res.status(400).json({ error: 'end_time must be after due_date and on the same calendar day' });
          }
          fields.end_time = parsedEnd;
        }

        const { recurrenceRule, recurrence_rule } = req.body;
        const ruleToUse = recurrenceRule !== undefined ? recurrenceRule : recurrence_rule;
        if (ruleToUse !== undefined) fields.recurrence_rule = ruleToUse;
        if (next_action !== undefined) fields.next_action = typeof next_action === 'string' ? (next_action.trim() || null) : null;
        if (commitment_level !== undefined) {
          if (commitment_level === null) {
            fields.commitment_level = null;
          } else if (typeof commitment_level === 'string' && ['must', 'should', 'could'].includes(commitment_level)) {
            fields.commitment_level = commitment_level;
          } else {
            return res.status(400).json({ error: 'commitment_level must be null, must, should, or could' });
          }
        }
        if (waiting_on !== undefined) fields.waiting_on = typeof waiting_on === 'string' ? (waiting_on.trim() || null) : null;
        if (follow_up_date !== undefined) {
          if (follow_up_date === null) {
            fields.follow_up_date = null;
          } else {
            const parsedFollowUp = new Date(follow_up_date);
            if (isNaN(parsedFollowUp.getTime())) return res.status(400).json({ error: 'Invalid follow_up_date' });
            fields.follow_up_date = parsedFollowUp;
          }
        }

        if (Object.keys(fields).length === 0) return res.status(200).json({ message: 'No updates' });

        const updatedTask = await updateTask(taskId, fields);
        if (!updatedTask) return res.status(404).json({ error: 'Task not found' });
        
        return res.status(200).json(updatedTask);

      case 'DELETE':
        await deleteTask(taskId);
        return res.status(200).json({ success: true });

      default:
        res.setHeader('Allow', ['PUT', 'DELETE']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }
  } catch (error: unknown) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}