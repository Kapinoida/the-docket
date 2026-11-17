/**
 * Pure helpers for manipulating TipTap JSON documents.
 *
 * These functions walk and mutate TipTap content trees — specifically the
 * `v2Task` nodes that appear inside page content. Kept separate from the
 * database layer so they can be unit tested without any DB mocking.
 */

export interface TipTapNode {
  type: string;
  attrs?: Record<string, any>;
  content?: TipTapNode[];
  text?: string;
  [key: string]: any;
}

/**
 * Ensure a TipTap document has the minimum valid structure.
 * Returns a new doc with at least `{ type: 'doc', content: [] }`.
 */
export function ensureDocStructure(doc: any): TipTapNode {
  if (!doc || typeof doc !== 'object' || doc.type !== 'doc') {
    return { type: 'doc', content: [] };
  }
  if (!Array.isArray(doc.content)) {
    return { ...doc, content: [] };
  }
  return doc;
}

/**
 * Deep-clone a TipTap node tree. Uses JSON round-trip for simplicity.
 */
export function cloneDoc(doc: any): TipTapNode {
  return JSON.parse(JSON.stringify(doc));
}

/**
 * Collect all text content from a TipTap node tree.
 */
export function collectText(node: TipTapNode | null | undefined): string {
  if (!node) return '';
  if (node.type === 'text') return node.text || '';
  if (node.content && Array.isArray(node.content)) {
    return node.content.map(collectText).join('');
  }
  return '';
}

/**
 * Check whether a TipTap doc contains a v2Task node with the given taskId.
 */
export function hasTaskNode(doc: TipTapNode, taskId: number): boolean {
  const walk = (node: TipTapNode | null | undefined): boolean => {
    if (!node) return false;
    if (node.type === 'v2Task' && node.attrs && node.attrs.taskId === taskId) {
      return true;
    }
    if (node.content && Array.isArray(node.content)) {
      return node.content.some(walk);
    }
    return false;
  };
  return walk(doc);
}

/**
 * Append a v2Task node to a TipTap doc. Returns a new doc (does not mutate).
 */
export function appendTaskNode(
  doc: any,
  taskId: number,
  pageId: number,
  taskContent: string,
  status: string = 'todo'
): TipTapNode {
  const cloned = cloneDoc(ensureDocStructure(doc));

  const node: TipTapNode = {
    type: 'v2Task',
    attrs: {
      taskId,
      pageId,
      status,
      autoFocus: false,
      due_date: null,
    },
    content: taskContent ? [{ type: 'text', text: taskContent }] : [],
  };

  cloned.content = cloned.content || [];
  cloned.content.push(node);
  return cloned;
}

/**
 * Remove a v2Task node by taskId from a TipTap doc. Returns a new doc (does not mutate).
 */
export function removeTaskNode(doc: any, taskId: number): TipTapNode {
  const cloned = cloneDoc(ensureDocStructure(doc));

  const walk = (node: TipTapNode): TipTapNode => {
    if (node.type === 'v2Task' && node.attrs && node.attrs.taskId === taskId) {
      // Signal removal by returning null — caller filters
      return null as any;
    }
    if (node.content && Array.isArray(node.content)) {
      node.content = node.content
        .map((child) => walk(child))
        .filter((child) => child !== null);
    }
    return node;
  };

  const result = walk(cloned);
  if (result === null) {
    return { type: 'doc', content: [] };
  }
  return result;
}
