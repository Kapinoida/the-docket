import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import TaskEditor from '../TaskEditor';
import { Task } from '@/types';

// Mock DatePickerPopover to avoid complex rendering
jest.mock('@/components/v2/DatePickerPopover', () => ({
  DatePickerPopover: () => null,
}));

// Mock window.alert to avoid jsdom errors
beforeAll(() => {
  jest.spyOn(window, 'alert').mockImplementation(() => {});
});
afterAll(() => {
  (window.alert as jest.Mock).mockRestore();
});

describe('TaskEditor - BUG-026 fixes', () => {
  const mockTask: Task = {
    id: 1,
    content: 'Test task',
    status: 'todo',
    due_date: null,
    end_time: null,
    recurrence_rule: undefined,
    next_action: null,
    commitment_level: null,
    waiting_on: null,
    follow_up_date: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };

  let onSaveMock: jest.Mock;
  let onCloseMock: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    onSaveMock = jest.fn().mockResolvedValue(undefined);
    onCloseMock = jest.fn();
  });

  describe('Complete button reliability', () => {
    it('Complete button sends status:done immediately without setTimeout', async () => {
      await act(async () => {
        render(
          <TaskEditor
            task={mockTask}
            onSave={onSaveMock}
            onClose={onCloseMock}
            isInTab={false}
          />
        );
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /complete/i }));
      });

      await waitFor(() => {
        expect(onSaveMock).toHaveBeenCalledWith(
          expect.objectContaining({
            status: 'done',
          })
        );
      });

      // TaskEditor itself does not call onClose - it awaits onSave, which
      // is the responsibility of TaskEditModal wrapper to call onClose after.
      expect(onCloseMock).not.toHaveBeenCalled();
    });

    it('Reopen button sends status:todo when task is already done', async () => {
      const doneTask = { ...mockTask, status: 'done' as const };

      await act(async () => {
        render(
          <TaskEditor
            task={doneTask}
            onSave={onSaveMock}
            onClose={onCloseMock}
            isInTab={false}
          />
        );
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /reopen/i }));
      });

      await waitFor(() => {
        expect(onSaveMock).toHaveBeenCalledWith(
          expect.objectContaining({
            status: 'todo',
          })
        );
      });
    });

    it('Complete button keeps modal open when save fails', async () => {
      const failingSave = jest.fn().mockRejectedValue(new Error('Save failed'));

      await act(async () => {
        render(
          <TaskEditor
            task={mockTask}
            onSave={failingSave}
            onClose={onCloseMock}
            isInTab={false}
          />
        );
      });

      // Click Complete and catch the rejected promise
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /complete/i }));
        // Allow microtasks to flush
        await Promise.resolve();
        await Promise.resolve();
      });

      // The save should have been attempted
      expect(failingSave).toHaveBeenCalled();

      // Alert should be shown
      expect(window.alert).toHaveBeenCalledWith('Failed to save task');
      // onClose should not be called
      expect(onCloseMock).not.toHaveBeenCalled();
    });
  });

  describe('Dirty field tracking', () => {
    it('only sends content when only content changed', async () => {
      await act(async () => {
        render(
          <TaskEditor
            task={mockTask}
            onSave={onSaveMock}
            onClose={onCloseMock}
            isInTab={false}
          />
        );
      });

      const contentTextarea = screen.getByPlaceholderText(/what needs to be done/i);
      await act(async () => {
        fireEvent.change(contentTextarea, { target: { value: 'Updated content' } });
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /update/i }));
      });

      await waitFor(() => {
        expect(onSaveMock).toHaveBeenCalled();
      });

      const savedUpdates = onSaveMock.mock.calls[0][0];
      expect(savedUpdates).toHaveProperty('content', 'Updated content');
      expect(Object.keys(savedUpdates)).toEqual(['content']);
    });

    it('only sends commitment_level when only commitment changed', async () => {
      await act(async () => {
        render(
          <TaskEditor
            task={mockTask}
            onSave={onSaveMock}
            onClose={onCloseMock}
            isInTab={false}
          />
        );
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /must/i }));
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /update/i }));
      });

      await waitFor(() => {
        expect(onSaveMock).toHaveBeenCalled();
      });

      const savedUpdates = onSaveMock.mock.calls[0][0];
      expect(savedUpdates).toHaveProperty('commitment_level', 'must');
      expect(Object.keys(savedUpdates)).toEqual(['commitment_level']);
    });

    it('only sends next_action when only next action changed', async () => {
      await act(async () => {
        render(
          <TaskEditor
            task={mockTask}
            onSave={onSaveMock}
            onClose={onCloseMock}
            isInTab={false}
          />
        );
      });

      const nextActionInput = screen.getByPlaceholderText(/what is the next physical step/i);
      await act(async () => {
        fireEvent.change(nextActionInput, { target: { value: 'Call John' } });
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /update/i }));
      });

      await waitFor(() => {
        expect(onSaveMock).toHaveBeenCalled();
      });

      const savedUpdates = onSaveMock.mock.calls[0][0];
      expect(savedUpdates).toHaveProperty('next_action', 'Call John');
      expect(Object.keys(savedUpdates)).toEqual(['next_action']);
    });

    it('sends multiple changed fields when multiple are modified', async () => {
      await act(async () => {
        render(
          <TaskEditor
            task={mockTask}
            onSave={onSaveMock}
            onClose={onCloseMock}
            isInTab={false}
          />
        );
      });

      await act(async () => {
        fireEvent.change(screen.getByPlaceholderText(/what needs to be done/i), {
          target: { value: 'Updated content' },
        });
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /must/i }));
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /update/i }));
      });

      await waitFor(() => {
        expect(onSaveMock).toHaveBeenCalled();
      });

      const savedUpdates = onSaveMock.mock.calls[0][0];
      expect(savedUpdates).toHaveProperty('content', 'Updated content');
      expect(savedUpdates).toHaveProperty('commitment_level', 'must');
      // Only content and commitment_level should be sent
      const keys = Object.keys(savedUpdates).sort();
      expect(keys).toEqual(['commitment_level', 'content']);
    });

    it('does not call onSave when nothing changed', async () => {
      await act(async () => {
        render(
          <TaskEditor
            task={mockTask}
            onSave={onSaveMock}
            onClose={onCloseMock}
            isInTab={false}
          />
        );
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /update/i }));
      });

      // Should not call onSave when nothing changed
      expect(onSaveMock).not.toHaveBeenCalled();
    });

    it('does not send due_date when it was not set and not touched', async () => {
      await act(async () => {
        render(
          <TaskEditor
            task={mockTask}
            onSave={onSaveMock}
            onClose={onCloseMock}
            isInTab={false}
          />
        );
      });

      // Change only content
      await act(async () => {
        fireEvent.change(screen.getByPlaceholderText(/what needs to be done/i), {
          target: { value: 'Updated content' },
        });
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /update/i }));
      });

      await waitFor(() => {
        expect(onSaveMock).toHaveBeenCalled();
      });

      const savedUpdates = onSaveMock.mock.calls[0][0];
      expect(savedUpdates).not.toHaveProperty('due_date');
      expect(savedUpdates).not.toHaveProperty('end_time');
    });
  });

  describe('Waiting state handling', () => {
    it('clears waiting metadata when status changes from waiting to active', async () => {
      const waitingTask: Task = {
        ...mockTask,
        status: 'waiting',
        waiting_on: 'John',
        follow_up_date: '2026-02-01',
      };

      await act(async () => {
        render(
          <TaskEditor
            task={waitingTask}
            onSave={onSaveMock}
            onClose={onCloseMock}
            isInTab={false}
          />
        );
      });

      // Change status to todo (Active)
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /active/i }));
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /update/i }));
      });

      await waitFor(() => {
        expect(onSaveMock).toHaveBeenCalled();
      });

      const savedUpdates = onSaveMock.mock.calls[0][0];
      expect(savedUpdates).toHaveProperty('status', 'todo');
      expect(savedUpdates).toHaveProperty('waiting_on', null);
      expect(savedUpdates).toHaveProperty('follow_up_date', null);
    });

    it('sends waiting metadata when status changes to waiting', async () => {
      await act(async () => {
        render(
          <TaskEditor
            task={mockTask}
            onSave={onSaveMock}
            onClose={onCloseMock}
            isInTab={false}
          />
        );
      });

      // Change status to waiting
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /waiting/i }));
      });

      // Fill in waiting metadata
      await act(async () => {
        fireEvent.change(
          screen.getByPlaceholderText(/who or what are you waiting on/i),
          { target: { value: 'Jane' } }
        );
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /update/i }));
      });

      await waitFor(() => {
        expect(onSaveMock).toHaveBeenCalled();
      });

      const savedUpdates = onSaveMock.mock.calls[0][0];
      expect(savedUpdates).toHaveProperty('status', 'waiting');
      expect(savedUpdates).toHaveProperty('waiting_on', 'Jane');
    });
  });

  describe('Update vs Complete behavior', () => {
    it('Update button does not include status when status unchanged', async () => {
      await act(async () => {
        render(
          <TaskEditor
            task={mockTask}
            onSave={onSaveMock}
            onClose={onCloseMock}
            isInTab={false}
          />
        );
      });

      // Change only content
      await act(async () => {
        fireEvent.change(screen.getByPlaceholderText(/what needs to be done/i), {
          target: { value: 'Updated content' },
        });
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /update/i }));
      });

      await waitFor(() => {
        expect(onSaveMock).toHaveBeenCalled();
      });

      const savedUpdates = onSaveMock.mock.calls[0][0];
      expect(savedUpdates).not.toHaveProperty('status');
    });
  });
});
