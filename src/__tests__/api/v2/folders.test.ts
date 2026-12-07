import { NextApiRequest, NextApiResponse } from 'next';
import handler from '@/pages/api/v2/folders';
import * as db from '@/lib/db';

jest.mock('@/lib/db', () => ({
  __esModule: true,
  default: {
    query: jest.fn(),
  },
  getFolders: jest.fn(),
  createFolder: jest.fn(),
  updateFolder: jest.fn(),
  deleteFolder: jest.fn(),
}));

// BUG-028 regression: the GET /api/v2/folders endpoint must return
// normalized Folder objects with `parentId` (not `parent_id`) and
// string IDs, so the sidebar tree can render nested folders correctly.
describe('GET /api/v2/folders — BUG-028 regression', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('returns folders with parentId and string IDs', async () => {
    const normalizedFolders = [
      { id: '1', name: 'Home', parentId: undefined, createdAt: new Date('2026-01-01T00:00:00Z') },
      { id: '2', name: 'Projects', parentId: undefined, createdAt: new Date('2026-01-01T00:00:00Z') },
      { id: '3', name: 'Work', parentId: '2', createdAt: new Date('2026-01-01T00:00:00Z') },
    ];

    (db.getFolders as jest.Mock).mockResolvedValue(normalizedFolders);

    const req = { method: 'GET' } as NextApiRequest;
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      setHeader: jest.fn(),
      end: jest.fn(),
    } as unknown as NextApiResponse;

    await handler(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalled();

    const folders = (res.json as jest.Mock).mock.calls[0][0];
    expect(Array.isArray(folders)).toBe(true);
    expect(folders).toHaveLength(3);

    // All IDs must be strings
    for (const f of folders) {
      expect(typeof f.id).toBe('string');
    }

    // Root folders must NOT have parentId (should be undefined, not null)
    const home = folders.find((f: any) => f.name === 'Home');
    expect(home.id).toBe('1');
    expect(home.parentId).toBeUndefined();

    const projects = folders.find((f: any) => f.name === 'Projects');
    expect(projects.id).toBe('2');
    expect(projects.parentId).toBeUndefined();

    // Nested folder must have parentId as a string
    const work = folders.find((f: any) => f.name === 'Work');
    expect(work.id).toBe('3');
    expect(work.parentId).toBe('2');
    expect(typeof work.parentId).toBe('string');

    // createdAt should be a Date
    expect(home.createdAt).toBeInstanceOf(Date);
  });

  it('does not leak snake_case column names to the client', async () => {
    const normalizedFolders = [
      { id: '10', name: 'Test', parentId: '5', createdAt: new Date('2026-01-01T00:00:00Z') },
    ];

    (db.getFolders as jest.Mock).mockResolvedValue(normalizedFolders);

    const req = { method: 'GET' } as NextApiRequest;
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      setHeader: jest.fn(),
      end: jest.fn(),
    } as unknown as NextApiResponse;

    await handler(req, res);

    const folders = (res.json as jest.Mock).mock.calls[0][0];
    const folder = folders[0];

    // The response should NOT contain parent_id or created_at
    expect(folder).not.toHaveProperty('parent_id');
    expect(folder).not.toHaveProperty('created_at');
    // It SHOULD contain parentId and createdAt
    expect(folder).toHaveProperty('parentId');
    expect(folder).toHaveProperty('createdAt');
  });
});
