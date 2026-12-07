import { render, screen, fireEvent, act } from '@testing-library/react';
import ComposeMode from '../ComposeMode';

describe('ComposeMode', () => {
  const mockOnClose = jest.fn();
  const mockChildren = <div data-testid="test-children">Editor Content</div>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders children when not in compose mode', () => {
    render(
      <ComposeMode isOpen={false} onClose={mockOnClose} pageTitle="Test Page">
        {mockChildren}
      </ComposeMode>
    );

    expect(screen.getByTestId('test-children')).toBeInTheDocument();
  });

  it('renders compose overlay when active', () => {
    render(
      <ComposeMode isOpen={true} onClose={mockOnClose} pageTitle="Test Page">
        {mockChildren}
      </ComposeMode>
    );

    expect(screen.getByTestId('test-children')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /exit compose mode/i })).toBeInTheDocument();
    expect(screen.getByText('Test Page')).toBeInTheDocument();
  });

  it('calls onClose when exit button is clicked', () => {
    render(
      <ComposeMode isOpen={true} onClose={mockOnClose} pageTitle="Test Page">
        {mockChildren}
      </ComposeMode>
    );

    fireEvent.click(screen.getByRole('button', { name: /exit compose mode/i }));
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('shows save indicator when saving', () => {
    render(
      <ComposeMode isOpen={true} onClose={mockOnClose} pageTitle="Test Page" isSaving={true}>
        {mockChildren}
      </ComposeMode>
    );

    const spinner = document.querySelector('.animate-spin');
    expect(spinner).toBeInTheDocument();
  });

  it('shows saved indicator when not saving', () => {
    render(
      <ComposeMode isOpen={true} onClose={mockOnClose} pageTitle="Test Page" isSaving={false}>
        {mockChildren}
      </ComposeMode>
    );

    const savedIndicator = document.querySelector('.bg-\\[\\#444\\]');
    expect(savedIndicator).toBeInTheDocument();
  });

  it('toggles format toolbar visibility', () => {
    render(
      <ComposeMode isOpen={true} onClose={mockOnClose} pageTitle="Test Page">
        {mockChildren}
      </ComposeMode>
    );

    const formatButton = screen.getByRole('button', { name: /toggle formatting toolbar/i });
    
    // Toolbar slot should exist but be hidden initially
    const toolbarSlot = document.querySelector('[data-compose-toolbar-slot]');
    expect(toolbarSlot).toBeInTheDocument();
    expect(toolbarSlot?.parentElement).toHaveClass('hidden');

    // Click format button to show toolbar
    fireEvent.click(formatButton);
    expect(toolbarSlot?.parentElement).toHaveClass('block');
    expect(toolbarSlot?.parentElement).not.toHaveClass('hidden');

    // Click again to hide
    fireEvent.click(formatButton);
    expect(toolbarSlot?.parentElement).toHaveClass('hidden');
  });

  it('locks body scroll when active', () => {
    const { unmount } = render(
      <ComposeMode isOpen={true} onClose={mockOnClose} pageTitle="Test Page">
        {mockChildren}
      </ComposeMode>
    );

    expect(document.body.style.overflow).toBe('hidden');

    unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('renders with "Untitled" when no pageTitle provided', () => {
    render(
      <ComposeMode isOpen={true} onClose={mockOnClose}>
        {mockChildren}
      </ComposeMode>
    );

    expect(screen.getByText('Untitled')).toBeInTheDocument();
  });

  it('renders fullscreen toggle button', () => {
    render(
      <ComposeMode isOpen={true} onClose={mockOnClose} pageTitle="Test Page">
        {mockChildren}
      </ComposeMode>
    );

    const fullscreenButton = screen.getByRole('button', { name: /enter fullscreen/i });
    expect(fullscreenButton).toBeInTheDocument();
    expect(fullscreenButton).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows correct fullscreen button state when in browser fullscreen', () => {
    // Mock fullscreen element
    Object.defineProperty(document, 'fullscreenElement', {
      writable: true,
      value: document.documentElement,
    });

    render(
      <ComposeMode isOpen={true} onClose={mockOnClose} pageTitle="Test Page">
        {mockChildren}
      </ComposeMode>
    );

    // Trigger fullscreen change event to update component state
    act(() => {
      document.dispatchEvent(new Event('fullscreenchange'));
    });

    const fullscreenButton = screen.getByRole('button', { name: /exit fullscreen/i });
    expect(fullscreenButton).toBeInTheDocument();
    expect(fullscreenButton).toHaveAttribute('aria-pressed', 'true');

    // Cleanup
    Object.defineProperty(document, 'fullscreenElement', {
      writable: true,
      value: null,
    });
    act(() => {
      document.dispatchEvent(new Event('fullscreenchange'));
    });
  });

  it('calls requestFullscreen when fullscreen button is clicked', async () => {
    const requestFullscreen = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(document.documentElement, 'requestFullscreen', {
      writable: true,
      value: requestFullscreen,
    });

    render(
      <ComposeMode isOpen={true} onClose={mockOnClose} pageTitle="Test Page">
        {mockChildren}
      </ComposeMode>
    );

    const fullscreenButton = screen.getByRole('button', { name: /enter fullscreen/i });
    fireEvent.click(fullscreenButton);

    expect(requestFullscreen).toHaveBeenCalledTimes(1);
  });

  it('calls exitFullscreen when already in fullscreen and button is clicked', async () => {
    const exitFullscreen = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(document, 'fullscreenElement', {
      writable: true,
      value: document.documentElement,
    });
    Object.defineProperty(document, 'exitFullscreen', {
      writable: true,
      value: exitFullscreen,
    });

    render(
      <ComposeMode isOpen={true} onClose={mockOnClose} pageTitle="Test Page">
        {mockChildren}
      </ComposeMode>
    );

    // Trigger fullscreen change event to update component state
    act(() => {
      document.dispatchEvent(new Event('fullscreenchange'));
    });

    const fullscreenButton = screen.getByRole('button', { name: /exit fullscreen/i });
    fireEvent.click(fullscreenButton);

    expect(exitFullscreen).toHaveBeenCalledTimes(1);

    // Cleanup
    Object.defineProperty(document, 'fullscreenElement', {
      writable: true,
      value: null,
    });
    act(() => {
      document.dispatchEvent(new Event('fullscreenchange'));
    });
  });
});
