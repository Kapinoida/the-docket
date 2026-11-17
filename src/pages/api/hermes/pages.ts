import type { NextApiRequest, NextApiResponse } from 'next';
import { getPagesWithTasks } from '@/lib/db';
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
    const pages = await getPagesWithTasks();
    return res.status(200).json(pages);
  } catch (error) {
    console.error('Error fetching pages for Hermes:', error);
    return res.status(500).json({ error: 'Failed to fetch pages' });
  }
}
