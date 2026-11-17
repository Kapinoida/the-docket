import type { NextApiRequest, NextApiResponse } from 'next';
import { updateHermesTask } from '@/lib/db';
import { isValidHermesApiKey } from '@/lib/hermesAuth';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'PUT') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Verify Hermes API key (defense in depth - middleware already checked)
  if (!isValidHermesApiKey(req.headers, process.env.HERMES_API_KEY)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const { id } = req.query;
    const taskId = Number(id);

    if (isNaN(taskId)) {
      return res.status(400).json({ error: 'Invalid task ID' });
    }

    const { content, due_date, commitment_level, next_action, status, page_id } = req.body;

    const task = await updateHermesTask(taskId, {
      content,
      due_date,
      commitment_level,
      next_action,
      status,
      page_id,
    });

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    return res.status(200).json(task);
  } catch (error) {
    console.error('Error updating Hermes task:', error);
    return res.status(500).json({ error: 'Failed to update task' });
  }
}
