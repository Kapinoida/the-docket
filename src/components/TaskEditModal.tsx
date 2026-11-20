'use client';

import React from 'react';
import { Task } from '@/types';
import TaskEditor from '@/components/TaskEditor';

interface TaskEditModalProps {
  task: Task;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updates: Partial<Task>) => Promise<void>;
  onDelete?: (taskId: number) => void;
}

export default function TaskEditModal({ task, isOpen, onClose, onSave }: TaskEditModalProps) {
  if (!isOpen) return null;

  return (
    <TaskEditor
      task={task}
      onSave={async (updates) => {
        await onSave(updates);
        onClose();
      }}
      onClose={onClose}
      isInTab={false}
    />
  );
}