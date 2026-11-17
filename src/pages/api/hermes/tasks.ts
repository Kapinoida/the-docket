import type { NextApiRequest, NextApiResponse } from 'next';
import { createHermesTask } from '@/lib/db';
import { isValidHermesApiKey } from '@/lib/hermesAuth';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Verify Hermes API key (defense in depth - middleware already checked)
  if (!isValidHermesApiKey(req.headers, process.env.HERMES_API_KEY)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const { content, due_date, recurrence_rule, page_id, commitment_level, next_action, end_time } = req.body;

    if (!content || typeof content !== 'string' || content.trim() === '') {
      return res.status(400).json({ error: 'content is required' });
    }

    const task = await createHermesTask({
      content: content.trim(),
      due_date: due_date || null,
      recurrence_rule: recurrence_rule || null,
      page_id: page_id || null,
      commitment_level: commitment_level || null,
      next_action: next_action || null,
      end_time: end_time || null,
    });

    return res.status(201).json(task);
  } catch (error) {
    console.error('Error creating Hermes task:', error);
    return res.status(500).json({ error: 'Failed to create task' });
  }
}
