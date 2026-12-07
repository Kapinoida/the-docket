"use client";

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronRight, Folder, FileText, Trash2, Hash, X, Plus, Star, FolderInput, Download, RefreshCw, CheckSquare, Link as LinkIcon, Maximize2 } from 'lucide-react';
import V2Editor from '../../../components/v2/editor/Editor';
import ComposeMode from '../../../components/v2/editor/ComposeMode';
import { Page, Task } from '../../../types';

import { ConfirmationModal } from '../../../components/modals/ConfirmationModal';
import { MovePageModal } from '../../../components/modals/MovePageModal';
import { PageSkeleton } from '../../../components/v2/Skeleton';

interface Tag {
    id: number;
    name: string;
    color: string;
}

interface PageWithTags extends Page {
    tags?: Tag[];
}

export default function PageView() {
  const params = useParams();
  const id = params?.id;
  const router = useRouter();
  
  const [page, setPage] = useState<PageWithTags | null>(null);
  const [loading, setLoading] = useState(true);

  // Tag state
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [tagInput, setTagInput] = useState('');
  
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [isComposeMode, setIsComposeMode] = useState(false);
  const [composeToolbarContainer, setComposeToolbarContainer] = useState<HTMLElement | null>(null);
  const exportRef = useRef<(() => void) | null>(null);

  // Get the toolbar container element when compose mode is active
  useEffect(() => {
    if (isComposeMode) {
      // Wait for the compose mode to render, then find the toolbar slot
      const timer = setTimeout(() => {
        const slot = document.querySelector('[data-compose-toolbar-slot]') as HTMLElement;
        setComposeToolbarContainer(slot);
      }, 0);
      return () => clearTimeout(timer);
    } else {
      setComposeToolbarContainer(null);
    }
  }, [isComposeMode]);

  const handleSaveStateChange = (saving: boolean, saved: Date | null) => {
    setIsSaving(saving);
    setLastSaved(saved);
  };

  const handleExportReady = (fn: () => void) => {
    exportRef.current = fn;
  };

  const handleExport = () => exportRef.current?.();

  // Keyboard shortcuts for compose mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl/Cmd + Shift + Enter to toggle compose mode
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'Enter') {
        e.preventDefault();
        setIsComposeMode(prev => !prev);
        return;
      }

      // F11 to toggle browser fullscreen when in compose mode
      if (e.key === 'F11' && isComposeMode) {
        e.preventDefault();
        const fullscreenButton = document.querySelector('[aria-label*="fullscreen"]') as HTMLButtonElement;
        if (fullscreenButton) {
          fullscreenButton.click();
        }
        return;
      }

      // Escape to exit compose mode (only if no other modal/menu is open)
      if (e.key === 'Escape' && isComposeMode) {
        // Don't exit if a compose format toolbar or other popup is open
        const target = e.target as HTMLElement;
        const isInPopup = target.closest('[data-compose-format]') || 
                          target.closest('[role="dialog"]') ||
                          target.closest('[role="listbox"]') ||
                          target.closest('.ProseMirror-suggestion');
        if (!isInPopup) {
          e.preventDefault();
          setIsComposeMode(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isComposeMode]);

  useEffect(() => {
    if (id) {
      fetch(`/api/v2/pages?id=${id}&backlinks=true`)
         .then(res => res.json())
         .then(data => {
             setPage(data);
             setLoading(false);
         })
         .catch(err => {
             console.error(err);
             setLoading(false);
         });
    }
  }, [id]);

  const handleDelete = async () => {
      if (!page) return;
      
      try {
          const res = await fetch(`/api/v2/pages?id=${page.id}`, { method: 'DELETE' });
          if (res.ok) {
              router.replace('/');
          }
      } catch (err) {
          console.error("Failed to delete page", err);
      }
  };

  const handleToggleFavorite = async () => {
    if (!page) return;

    // Optimistic update
    const newStatus = !page.is_favorite;
    setPage({ ...page, is_favorite: newStatus });

    try {
      await fetch(`/api/v2/pages?id=${page.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_favorite: newStatus })
      });
      // Notify sidebar
      window.dispatchEvent(new Event('pageUpdated'));
    } catch (err) {
      console.error("Failed to toggle favorite", err);
      // Revert on failure
      setPage({ ...page, is_favorite: !newStatus });
    }
  };

  const handleMove = async (newFolderId: string | null) => {
      if (!page) return;
      try {
          // Explicitly pass null for "no folder" which is equivalent to root/home conceptually here.
          // Wait, 'newFolderId' is passed. If "Home" is selected, it might pass null or '1'.
          // Wait: what is newFolderId from the select? '1' is Home in the tree but the selector uses fetched folders.
          // Actually Home is folder_id=1. So if 'null' is passed from select (value="") it sets to null.
          // But folder Tree treats null parent as root or folderId=1 as Home. Let's look at Folder tree: Home folder has ID 1.
          // The fetch(`/api/v2/folders`) will return it. If user selects "Home" folder they get ID 1.
          
          const res = await fetch(`/api/v2/pages?id=${page.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ folderId: newFolderId })
          });
          if (res.ok) {
              const freshRes = await fetch(`/api/v2/pages?id=${page.id}`);
              const freshData = await freshRes.json();
              setPage(freshData);
              window.dispatchEvent(new Event('pageUpdated'));
          }
      } catch (err) {
          console.error("Failed to move page", err);
      }
  };

  const handleTitleBlur = async (e: React.FocusEvent<HTMLHeadingElement>) => {
      const newTitle = e.currentTarget.textContent;
      if (!page || !newTitle || newTitle === page.title) return;

      try {
        const res = await fetch(`/api/v2/pages?id=${page.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: newTitle })
        });

        if (res.ok) {
          const updatedPage = await res.json();
          setPage({ ...page, title: updatedPage.title });
          // Notify sidebar/others
          window.dispatchEvent(new Event('pageUpdated'));
        }
      } catch (err) {
        console.error("Failed to update page title", err);
      }
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLHeadingElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.blur();
    }
  };

  const handleTaskToggle = async (taskId: number) => {
    if (!page || !page.items) return;

    // Optimistic Update
    const updatedItems = page.items.map(pItem => {
        if (pItem.type === 'task' && pItem.item && (pItem.item as Task).id === taskId) {
            const task = pItem.item as Task;
            const newStatus = (task.status === 'done' ? 'todo' : 'done') as any; // Cast for TS
            return {
                ...pItem,
                item: { ...task, status: newStatus }
            };
        }
        return pItem;
    });

    setPage({ ...page, items: updatedItems });

    // API Call
    const targetItem = page.items.find(pItem => pItem.type === 'task' && (pItem.item as Task).id === taskId);
    if (targetItem && targetItem.item) {
        const task = targetItem.item as Task;
        const newStatus = task.status === 'done' ? 'todo' : 'done';
        await fetch(`/api/v2/tasks/${taskId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus })
        });
    }
  };

  const handleAddTag = async () => {
      if (!page || !tagInput.trim()) return;
      const tagName = tagInput.trim();
      
      try {
          // 1. Create or Get Tag
          const tagRes = await fetch('/api/v2/tags', {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({ name: tagName })
          });
          
          if (tagRes.ok) {
              const tag = await tagRes.json();
              
              // 2. Assign Tag
              await fetch('/api/v2/tags/assign', {
                  method: 'POST',
                  headers: {'Content-Type': 'application/json'},
                  body: JSON.stringify({
                      action: 'assign',
                      tagId: tag.id,
                      itemId: page.id,
                      itemType: 'page'
                  })
              });
              
              // 3. Update State
              const newTags = [...(page.tags || [])];
              if (!newTags.find(t => t.id === tag.id)) {
                  newTags.push(tag);
              }
              setPage({ ...page, tags: newTags });
              setTagInput('');
              setIsAddingTag(false);
              
              // Refresh Sidebar
              window.dispatchEvent(new Event('pageUpdated'));
          }
      } catch (e) {
          console.error(e);
      }
  };

  const handleRemoveTag = async (tagId: number) => {
      if (!page) return;
      try {
          await fetch('/api/v2/tags/assign', {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({
                  action: 'remove',
                  tagId,
                  itemId: page.id,
                  itemType: 'page'
              })
          });
          
          setPage({
              ...page,
              tags: page.tags?.filter(t => t.id !== tagId)
          });
          
          window.dispatchEvent(new Event('pageUpdated'));
      } catch (e) {
          console.error(e);
      }
  };

  const handlePageKindChange = async (newKind: string) => {
      if (!page) return;
      try {
          const res = await fetch(`/api/v2/pages?id=${page.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ page_kind: newKind })
          });
          if (res.ok) {
              const updatedPage = await res.json();
              setPage({ ...page, page_kind: updatedPage.page_kind });
              window.dispatchEvent(new Event('pageUpdated'));
          }
      } catch (err) {
          console.error("Failed to update page kind", err);
      }
  };

  const handleDesiredOutcomeChange = async (newOutcome: string) => {
      if (!page) return;
      try {
          const res = await fetch(`/api/v2/pages?id=${page.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ desired_outcome: newOutcome })
          });
          if (res.ok) {
              const updatedPage = await res.json();
              setPage({ ...page, desired_outcome: updatedPage.desired_outcome });
          }
      } catch (err) {
          console.error("Failed to update desired outcome", err);
      }
  };

  const handleCurrentStateChange = async (newState: string) => {
      if (!page) return;
      try {
          const res = await fetch(`/api/v2/pages?id=${page.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ current_state: newState })
          });
          if (res.ok) {
              const updatedPage = await res.json();
              setPage({ ...page, current_state: updatedPage.current_state });
          }
      } catch (err) {
          console.error("Failed to update current state", err);
      }
  };

  const handleReviewDateChange = async (newDate: string) => {
      if (!page) return;
      try {
          const res = await fetch(`/api/v2/pages?id=${page.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ review_date: newDate || null })
          });
          if (res.ok) {
              const updatedPage = await res.json();
              setPage({ ...page, review_date: updatedPage.review_date });
          }
      } catch (err) {
          console.error("Failed to update review date", err);
      }
  };

  if (loading) return <PageSkeleton />;
  if (!page) return <div className="p-8">Page not found</div>;

  return (
    <div className="min-h-screen bg-bg-primary">
      <div className="max-w-6xl mx-auto pt-8 px-4 md:px-8">
        
        {/* Header Row: Breadcrumbs + Actions */}
        <div className="flex items-center justify-between mb-4">
             {/* Breadcrumbs */}
            <div className="flex items-center gap-2 text-sm text-text-secondary">
                {page.folder && (
                    <div className="flex items-center gap-1">
                        <Folder size={14} />
                        <span>{page.folder.name}</span>
                    </div>
                )}
                
                {page.folder && page.parent_page && <ChevronRight size={14} className="text-gray-300" />}
                
                {page.parent_page && (
                    <Link href={`/page/${page.parent_page.id}`} className="flex items-center gap-1 hover:text-blue-600 transition-colors">
                        <FileText size={14} />
                        <span>{page.parent_page.title}</span>
                    </Link>
                )}
                
                {(page.folder || page.parent_page) && <ChevronRight size={14} className="text-text-muted" />}
                
                <div className="font-medium text-text-primary line-clamp-1">
                    {page.title}
                </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1">
            {/* Compose mode toggle */}
            <button
                onClick={() => setIsComposeMode(true)}
                className="p-2 text-text-muted hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                title="Enter compose mode (Ctrl+Shift+Enter)"
            >
                <Maximize2 size={18} />
            </button>
            {/* Save indicator */}
            <div className="flex items-center mr-1 h-6 min-w-[24px] justify-end" title={lastSaved ? `Last saved at ${lastSaved.toLocaleTimeString()}` : 'Unsaved'}>
                {isSaving ? (
                    <RefreshCw size={16} className="text-blue-500 animate-spin" />
                ) : lastSaved ? (
                     <CheckSquare size={16} className="text-green-500/50" />
                ) : (
                    <div className="w-4 h-4 rounded-full border-2 border-gray-300 border-t-transparent animate-spin" />
                )}
            </div>
            <button
                onClick={handleExport}
                className="p-2 text-text-muted hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                title="Export as Markdown"
            >
                <Download size={18} />
            </button>
            <button
                onClick={() => setShowMoveModal(true)}
                className="p-2 text-text-muted hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                title="Move Page"
            >
                <FolderInput size={18} />
            </button>
            <button
                onClick={() => setShowDeleteModal(true)}
                className="p-2 text-text-muted hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                title="Delete Page"
            >
                <Trash2 size={18} />
            </button>
            <button 
                onClick={handleToggleFavorite}
                className={`p-2 rounded-lg transition-colors ${
                  page.is_favorite 
                    ? 'text-yellow-500 hover:bg-yellow-50 dark:hover:bg-yellow-900/20' 
                    : 'text-text-muted hover:text-yellow-500 hover:bg-yellow-50 dark:hover:bg-yellow-900/20'
                }`}
                title={page.is_favorite ? "Remove from favorites" : "Add to favorites"}
            >
                <Star size={18} fill={page.is_favorite ? "currentColor" : "none"} />
            </button>
            </div>
        </div>

        <h1 
            className="text-4xl font-bold mb-4 outline-none placeholder:text-text-muted text-text-primary" 
            contentEditable 
            suppressContentEditableWarning
            onBlur={handleTitleBlur}
            onKeyDown={handleTitleKeyDown}
        >
            {page.title}
        </h1>

        {/* Tags */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
            {page.tags?.map(tag => (
                <div key={tag.id} className="flex items-center gap-1 px-2 py-1 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-200 rounded-full text-sm">
                    <Hash size={12} />
                    <span>{tag.name}</span>
                    <button 
                        onClick={() => handleRemoveTag(tag.id)}
                        className="hover:text-blue-900 dark:hover:text-white p-0.5 rounded-full"
                    >
                        <X size={12} />
                    </button>
                </div>
            ))}
            
            {isAddingTag ? (
                <div className="flex items-center gap-1">
                    <input 
                        className="px-2 py-1 text-sm border rounded outline-none focus:border-blue-500 bg-transparent text-text-primary w-32"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        placeholder="Tag name..."
                        autoFocus
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleAddTag();
                            if (e.key === 'Escape') setIsAddingTag(false);
                        }}
                        onBlur={() => {
                            if (tagInput.trim()) handleAddTag();
                            else setIsAddingTag(false);
                        }}
                    />
                </div>
            ) : (
                <button 
                    onClick={() => setIsAddingTag(true)}
                    className="flex items-center gap-1 px-2 py-1 text-sm text-text-secondary hover:bg-bg-tertiary rounded-full hover:text-text-primary transition-colors"
                >
                    <Plus size={14} />
                    <span>Add Tag</span>
                </button>
            )}
        </div>

        {/* Page Kind and Project Metadata */}
        <div className="mb-6 space-y-4">
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-text-secondary">Type:</label>
            <select
              value={page.page_kind || 'reference'}
              onChange={(e) => handlePageKindChange(e.target.value)}
              className="px-3 py-1.5 text-sm border border-border rounded-md bg-bg-secondary text-text-primary focus:outline-none focus:ring-2 focus:ring-accent-primary"
            >
              <option value="reference">Reference</option>
              <option value="project">Project</option>
              <option value="meeting">Meeting Notes</option>
              <option value="journal">Journal</option>
            </select>
          </div>

          {page.page_kind === 'project' && (
            <div className="p-4 bg-bg-secondary border border-border rounded-lg space-y-4">
              <h3 className="text-sm font-semibold text-text-primary">Project Details</h3>
              
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">
                  Desired Outcome
                </label>
                <textarea
                  value={page.desired_outcome || ''}
                  onChange={(e) => handleDesiredOutcomeChange(e.target.value)}
                  placeholder="What does success look like?"
                  rows={2}
                  className="w-full px-3 py-2 text-sm border border-border rounded-md bg-bg-primary text-text-primary focus:outline-none focus:ring-2 focus:ring-accent-primary resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">
                  Current State
                </label>
                <textarea
                  value={page.current_state || ''}
                  onChange={(e) => handleCurrentStateChange(e.target.value)}
                  placeholder="Where are we now?"
                  rows={2}
                  className="w-full px-3 py-2 text-sm border border-border rounded-md bg-bg-primary text-text-primary focus:outline-none focus:ring-2 focus:ring-accent-primary resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">
                  Review Date
                </label>
                <input
                  type="date"
                  value={page.review_date ? page.review_date.split('T')[0] : ''}
                  onChange={(e) => handleReviewDateChange(e.target.value)}
                  className="px-3 py-2 text-sm border border-border rounded-md bg-bg-primary text-text-primary focus:outline-none focus:ring-2 focus:ring-accent-primary"
                />
              </div>
            </div>
          )}
        </div>

        {/* Backlinks */}
        {page.backlinks && page.backlinks.length > 0 && (
          <div className="mb-6 p-4 bg-bg-secondary border border-border rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <LinkIcon size={16} className="text-text-secondary" />
              <h3 className="text-sm font-semibold text-text-primary">Linked from</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {page.backlinks.map((backlink: any) => (
                <Link
                  key={backlink.id}
                  href={`/page/${backlink.id}`}
                  className="inline-flex items-center gap-1 px-2 py-1 text-sm bg-bg-primary hover:bg-bg-tertiary border border-border rounded-md transition-colors"
                >
                  <FileText size={12} className="text-text-muted" />
                  <span className="text-text-primary">{backlink.title}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
      
      {/* Editor wrapped in ComposeMode - always renders once, ComposeMode handles positioning */}
      <ComposeMode
        isOpen={isComposeMode}
        onClose={() => setIsComposeMode(false)}
        pageTitle={page.title}
        isSaving={isSaving}
      >
        <V2Editor
            pageId={page.id}
            pageTitle={page.title}
            initialContent={page.content}
            initialUpdatedAt={page.updated_at}
            onSaveStateChange={handleSaveStateChange}
            onExportReady={handleExportReady}
            composeMode={isComposeMode}
            composeToolbarContainer={composeToolbarContainer}
        />
      </ComposeMode>


      <ConfirmationModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        title="Delete Page"
        message={`Are you sure you want to delete "${page?.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
      />
      
      <MovePageModal
        isOpen={showMoveModal}
        onClose={() => setShowMoveModal(false)}
        onConfirm={handleMove}
        title={page?.title || ''}
        currentFolderId={page?.folder_id ? String(page.folder_id) : null}
      />
    </div>
  );
}
