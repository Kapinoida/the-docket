import {
  ensureDocStructure,
  cloneDoc,
  collectText,
  hasTaskNode,
  appendTaskNode,
  removeTaskNode,
  TipTapNode,
} from '@/lib/tiptapNodes';

describe('ensureDocStructure', () => {
  it('returns valid doc for null/undefined input', () => {
    expect(ensureDocStructure(null)).toEqual({ type: 'doc', content: [] });
    expect(ensureDocStructure(undefined)).toEqual({ type: 'doc', content: [] });
  });

  it('returns valid doc for non-doc object', () => {
    expect(ensureDocStructure({ type: 'paragraph' })).toEqual({ type: 'doc', content: [] });
  });

  it('returns valid doc when content is not an array', () => {
    expect(ensureDocStructure({ type: 'doc', content: null })).toEqual({ type: 'doc', content: [] });
  });

  it('returns the same doc when already valid', () => {
    const doc = { type: 'doc', content: [{ type: 'text', text: 'test' }] };
    expect(ensureDocStructure(doc)).toEqual(doc);
  });
});

describe('cloneDoc', () => {
  it('deep-clones a doc', () => {
    const doc = { type: 'doc', content: [{ type: 'text', text: 'test' }] };
    const cloned = cloneDoc(doc);
    expect(cloned).toEqual(doc);
    expect(cloned).not.toBe(doc);
    expect(cloned.content).not.toBe(doc.content);
  });
});

describe('collectText', () => {
  it('collects text from a text node', () => {
    expect(collectText({ type: 'text', text: 'hello' })).toBe('hello');
  });

  it('collects text from nested nodes', () => {
    const doc: TipTapNode = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'hello ' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'world' }] },
      ],
    };
    expect(collectText(doc)).toBe('hello world');
  });

  it('returns empty string for null/undefined', () => {
    expect(collectText(null)).toBe('');
    expect(collectText(undefined)).toBe('');
  });
});

describe('hasTaskNode', () => {
  it('returns true when task node exists', () => {
    const doc: TipTapNode = {
      type: 'doc',
      content: [
        { type: 'v2Task', attrs: { taskId: 5, pageId: 1, status: 'todo' } },
      ],
    };
    expect(hasTaskNode(doc, 5)).toBe(true);
  });

  it('returns false when task node does not exist', () => {
    const doc: TipTapNode = {
      type: 'doc',
      content: [
        { type: 'v2Task', attrs: { taskId: 5, pageId: 1, status: 'todo' } },
      ],
    };
    expect(hasTaskNode(doc, 99)).toBe(false);
  });

  it('returns false for empty doc', () => {
    const doc: TipTapNode = { type: 'doc', content: [] };
    expect(hasTaskNode(doc, 1)).toBe(false);
  });
});

describe('appendTaskNode', () => {
  it('appends a v2Task node to an empty doc', () => {
    const doc = { type: 'doc', content: [] };
    const result = appendTaskNode(doc, 10, 5, 'Test task', 'todo');
    expect(result.content).toHaveLength(1);
    expect(result.content![0]).toEqual({
      type: 'v2Task',
      attrs: { taskId: 10, pageId: 5, status: 'todo', autoFocus: false, due_date: null },
      content: [{ type: 'text', text: 'Test task' }],
    });
  });

  it('appends to existing content', () => {
    const doc = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'existing' }] }],
    };
    const result = appendTaskNode(doc, 10, 5, 'New task');
    expect(result.content).toHaveLength(2);
    expect(result.content![1].type).toBe('v2Task');
  });

  it('does not mutate the original doc', () => {
    const doc = { type: 'doc', content: [] };
    appendTaskNode(doc, 10, 5, 'Test');
    expect(doc.content).toHaveLength(0);
  });

  it('handles empty task content', () => {
    const doc = { type: 'doc', content: [] };
    const result = appendTaskNode(doc, 10, 5, '');
    expect(result.content![0].content).toEqual([]);
  });
});

describe('removeTaskNode', () => {
  it('removes a v2Task node by taskId', () => {
    const doc: TipTapNode = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'keep' }] },
        { type: 'v2Task', attrs: { taskId: 10, pageId: 5, status: 'todo' } },
        { type: 'paragraph', content: [{ type: 'text', text: 'also keep' }] },
      ],
    };
    const result = removeTaskNode(doc, 10);
    expect(result.content).toHaveLength(2);
    expect(result.content![0].type).toBe('paragraph');
    expect(result.content![1].type).toBe('paragraph');
  });

  it('does not mutate the original doc', () => {
    const doc: TipTapNode = {
      type: 'doc',
      content: [
        { type: 'v2Task', attrs: { taskId: 10, pageId: 5, status: 'todo' } },
      ],
    };
    removeTaskNode(doc, 10);
    expect(doc.content).toHaveLength(1);
  });

  it('returns empty doc when only node is removed', () => {
    const doc: TipTapNode = {
      type: 'doc',
      content: [
        { type: 'v2Task', attrs: { taskId: 10, pageId: 5, status: 'todo' } },
      ],
    };
    const result = removeTaskNode(doc, 10);
    expect(result.content).toHaveLength(0);
  });

  it('does nothing when taskId not found', () => {
    const doc: TipTapNode = {
      type: 'doc',
      content: [
        { type: 'v2Task', attrs: { taskId: 10, pageId: 5, status: 'todo' } },
      ],
    };
    const result = removeTaskNode(doc, 99);
    expect(result.content).toHaveLength(1);
  });
});
