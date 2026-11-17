/**
 * @jest-environment node
 */
import {
  appendTaskNode,
  cloneDoc,
  collectText,
  ensureDocStructure,
  hasTaskNode,
  removeTaskNode,
} from '@/lib/tiptapNodes';

describe('tiptapNodes', () => {
  describe('ensureDocStructure', () => {
    it('returns an empty doc when input is null', () => {
      expect(ensureDocStructure(null)).toEqual({ type: 'doc', content: [] });
    });

    it('returns an empty doc when input is not an object', () => {
      expect(ensureDocStructure('not an object')).toEqual({ type: 'doc', content: [] });
    });

    it('returns an empty doc when type is not doc', () => {
      expect(ensureDocStructure({ type: 'paragraph' })).toEqual({ type: 'doc', content: [] });
    });

    it('initializes content array when missing', () => {
      const doc = { type: 'doc' };
      expect(ensureDocStructure(doc)).toEqual({ type: 'doc', content: [] });
    });

    it('preserves existing content when present', () => {
      const doc = { type: 'doc', content: [{ type: 'text', text: 'hi' }] };
      expect(ensureDocStructure(doc)).toEqual(doc);
    });
  });

  describe('cloneDoc', () => {
    it('returns a deep copy (mutation does not affect original)', () => {
      const original = { type: 'doc', content: [{ type: 'text', text: 'hello' }] };
      const cloned = cloneDoc(original);
      cloned.content![0].text = 'changed';
      expect(original.content[0].text).toBe('hello');
    });
  });

  describe('collectText', () => {
    it('returns empty string for null', () => {
      expect(collectText(null)).toBe('');
    });

    it('returns text from a text node', () => {
      expect(collectText({ type: 'text', text: 'hello' })).toBe('hello');
    });

    it('concatenates nested text nodes', () => {
      const node = {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'hello ' },
          { type: 'text', text: 'world' },
        ],
      };
      expect(collectText(node)).toBe('hello world');
    });
  });

  describe('hasTaskNode', () => {
    it('returns false when no task node is present', () => {
      const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'hi' }] }] };
      expect(hasTaskNode(doc, 42)).toBe(false);
    });

    it('returns true when a v2Task node with matching taskId exists', () => {
      const doc = {
        type: 'doc',
        content: [
          { type: 'v2Task', attrs: { taskId: 42, pageId: 1 }, content: [] },
        ],
      };
      expect(hasTaskNode(doc, 42)).toBe(true);
    });

    it('returns false when taskId does not match', () => {
      const doc = {
        type: 'doc',
        content: [
          { type: 'v2Task', attrs: { taskId: 99, pageId: 1 }, content: [] },
        ],
      };
      expect(hasTaskNode(doc, 42)).toBe(false);
    });

    it('finds task nodes nested inside other nodes', () => {
      const doc = {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'v2Task', attrs: { taskId: 7 }, content: [] },
            ],
          },
        ],
      };
      expect(hasTaskNode(doc, 7)).toBe(true);
    });
  });

  describe('appendTaskNode', () => {
    it('creates a doc with a v2Task node when input is null', () => {
      const result = appendTaskNode(null, 5, 10, 'My task');
      expect(result.type).toBe('doc');
      expect(result.content).toHaveLength(1);
      expect(result.content![0].type).toBe('v2Task');
      expect(result.content![0].attrs).toEqual({
        taskId: 5,
        pageId: 10,
        status: 'todo',
        autoFocus: false,
        due_date: null,
      });
      expect(result.content![0].content).toEqual([
        { type: 'text', text: 'My task' },
      ]);
    });

    it('appends to an existing doc without mutating it', () => {
      const original = { type: 'doc', content: [{ type: 'text', text: 'existing' }] };
      const result = appendTaskNode(original, 3, 1, 'New task');
      expect(result.content).toHaveLength(2);
      expect(original.content).toHaveLength(1);
    });

    it('uses provided status', () => {
      const result = appendTaskNode(null, 1, 1, 'Task', 'in_progress');
      expect(result.content![0]!.attrs!.status).toBe('in_progress');
    });

    it('creates an empty content array when task content is empty', () => {
      const result = appendTaskNode(null, 1, 1, '');
      expect(result.content![0].content).toEqual([]);
    });
  });

  describe('removeTaskNode', () => {
    it('returns the doc unchanged when no task node matches', () => {
      const doc = { type: 'doc', content: [{ type: 'text', text: 'hello' }] };
      const result = removeTaskNode(doc, 999);
      expect(result.content).toHaveLength(1);
      expect(result.content![0].type).toBe('text');
    });

    it('removes a matching v2Task node', () => {
      const doc = {
        type: 'doc',
        content: [
          { type: 'text', text: 'before' },
          { type: 'v2Task', attrs: { taskId: 42 }, content: [{ type: 'text', text: 'task' }] },
          { type: 'text', text: 'after' },
        ],
      };
      const result = removeTaskNode(doc, 42);
      expect(result.content).toHaveLength(2);
      expect(result.content![0].text).toBe('before');
      expect(result.content![1].text).toBe('after');
    });

    it('does not remove task nodes with different taskId', () => {
      const doc = {
        type: 'doc',
        content: [
          { type: 'v2Task', attrs: { taskId: 10 }, content: [] },
          { type: 'v2Task', attrs: { taskId: 20 }, content: [] },
        ],
      };
      const result = removeTaskNode(doc, 10);
      expect(result.content).toHaveLength(1);
      expect(result.content![0]!.attrs!.taskId).toBe(20);
    });

    it('returns empty doc when the only content is the removed task', () => {
      const doc = {
        type: 'doc',
        content: [
          { type: 'v2Task', attrs: { taskId: 42 }, content: [] },
        ],
      };
      const result = removeTaskNode(doc, 42);
      expect(result.content).toHaveLength(0);
    });

    it('does not mutate the original doc', () => {
      const original = {
        type: 'doc',
        content: [
          { type: 'v2Task', attrs: { taskId: 1 }, content: [] },
          { type: 'v2Task', attrs: { taskId: 2 }, content: [] },
        ],
      };
      removeTaskNode(original, 1);
      expect(original.content).toHaveLength(2);
    });
  });
});
