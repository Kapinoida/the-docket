import type { NextApiRequest, NextApiResponse } from 'next';
import { getHermesInbox } from '@/lib/db';
import { isValidHermesApiKey } from '@/lib/hermesAuth';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Verify Hermes API key (defense in depth - middleware already checked)
  if (!isValidHermesApiKey(req.headers, process.env.HERMES_API_KEY)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    // The DB query returns todo tasks with no page assignment and (no due_date or no commitment_level).
    // Optional query params: ?since=ISO&limit=N — applied after the DB call so the filter
    // stays consistent with the existing view semantics.
    const tasks = await getHermesInbox();

    const since = typeof req.query.since === 'string' ? req.query.since : null;
    const limitRaw = typeof req.query.limit === 'string' ? req.query.limit : null;

    let filtered = tasks;

    if (since) {
      const sinceDate = new Date(since);
      if (!isNaN(sinceDate.getTime())) {
        filtered = filtered.filter((task) => new Date(task.created_at) > sinceDate);
      }
    }

    if (limitRaw) {
      const limit = parseInt(limitRaw, 10);
      if (!isNaN(limit) && limit > 0) {
        filtered = filtered.slice(0, limit);
      }
    }

    return res.status(200).json(filtered);
  } catch (error) {
    console.error('Error fetching Hermes inbox:', error);
    return res.status(500).json({ error: 'Failed to fetch inbox' });
  }
}
