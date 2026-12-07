import { render, screen, fireEvent } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import ProvidersWrapper from '@/components/ProvidersWrapper';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';

// Mock next/navigation to control pathname
jest.mock('next/navigation', () => ({
  usePathname: jest.fn(),
}));

// Mock LayoutWrapper to avoid heavy TipTap/extension imports
jest.mock('@/components/v2/LayoutWrapper', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="layout-wrapper" className="flex w-full h-full overflow-hidden">
      {children}
    </div>
  ),
}));

// Mock CommandPalette to avoid extension imports
jest.mock('@/components/CommandPalette', () => ({
  CommandPalette: () => null,
}));

// Mock PwaRegister
jest.mock('@/components/PwaRegister', () => ({
  __esModule: true,
  default: () => null,
}));

// Mock context providers
jest.mock('@/contexts/TaskEditContext', () => ({
  TaskEditProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('@/contexts/ToastContext', () => ({
  ToastProvider: ({ children }: { children: React.ReactNode }) => children,
  useToast: () => ({ showToast: jest.fn() }),
}));

jest.mock('@/contexts/SyncContext', () => ({
  SyncProvider: ({ children }: { children: React.ReactNode }) => children,
  usePeriodicSync: jest.fn(),
}));

jest.mock('@/contexts/SoundContext', () => ({
  SoundProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const mockUsePathname = usePathname as jest.Mock;

// Mock window.matchMedia for next-themes
beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
});

describe('BUG-027: Login route normalization', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders without LayoutWrapper on /login', () => {
    mockUsePathname.mockReturnValue('/login');
    render(
      <ProvidersWrapper>
        <div data-testid="login-content">Login Page</div>
      </ProvidersWrapper>
    );
    
    // Should render the login content
    expect(screen.getByTestId('login-content')).toBeInTheDocument();
    // Should NOT render LayoutWrapper (no sidebar, no main content area)
    expect(document.querySelector('.flex.w-full.h-full.overflow-hidden')).not.toBeInTheDocument();
  });

  it('renders without LayoutWrapper on /login/ (trailing slash)', () => {
    mockUsePathname.mockReturnValue('/login/');
    render(
      <ProvidersWrapper>
        <div data-testid="login-content">Login Page</div>
      </ProvidersWrapper>
    );
    
    expect(screen.getByTestId('login-content')).toBeInTheDocument();
    expect(document.querySelector('.flex.w-full.h-full.overflow-hidden')).not.toBeInTheDocument();
  });

  it('renders with LayoutWrapper on non-login routes', () => {
    mockUsePathname.mockReturnValue('/');
    render(
      <ProvidersWrapper>
        <div data-testid="page-content">Dashboard</div>
      </ProvidersWrapper>
    );
    
    // Should render the page content
    expect(screen.getByTestId('page-content')).toBeInTheDocument();
    // Should render LayoutWrapper
    expect(document.querySelector('.flex.w-full.h-full.overflow-hidden')).toBeInTheDocument();
  });

  it('renders with LayoutWrapper on /page/123', () => {
    mockUsePathname.mockReturnValue('/page/123');
    render(
      <ProvidersWrapper>
        <div data-testid="page-content">Page View</div>
      </ProvidersWrapper>
    );
    
    expect(screen.getByTestId('page-content')).toBeInTheDocument();
    expect(document.querySelector('.flex.w-full.h-full.overflow-hidden')).toBeInTheDocument();
  });
});

describe('BUG-027: ConfirmationModal portal', () => {
  it('renders modal dialog on document.body', () => {
    const onClose = jest.fn();
    const onConfirm = jest.fn();
    
    render(
      <div data-testid="container">
        <ConfirmationModal
          isOpen={true}
          onClose={onClose}
          onConfirm={onConfirm}
          title="Delete Page"
          message="Are you sure?"
          confirmLabel="Delete"
        />
      </div>
    );
    
    // Modal should be rendered on document.body via portal
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    
    // Verify it's NOT inside the container (portaled to body)
    const container = document.querySelector('[data-testid="container"]');
    expect(container?.contains(dialog)).toBeFalsy();
    // Verify it's in the document body
    expect(document.body.contains(dialog)).toBe(true);
  });

  it('calls onClose when cancel button is clicked', () => {
    const onClose = jest.fn();
    const onConfirm = jest.fn();
    
    render(
      <ConfirmationModal
        isOpen={true}
        onClose={onClose}
        onConfirm={onConfirm}
        title="Test"
        message="Test message"
      />
    );
    
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('calls onConfirm and onClose when confirm button is clicked', () => {
    const onClose = jest.fn();
    const onConfirm = jest.fn();
    
    render(
      <ConfirmationModal
        isOpen={true}
        onClose={onClose}
        onConfirm={onConfirm}
        title="Test"
        message="Test message"
      />
    );
    
    fireEvent.click(screen.getByRole('button', { name: /delete/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not render when isOpen is false', () => {
    render(
      <ConfirmationModal
        isOpen={false}
        onClose={jest.fn()}
        onConfirm={jest.fn()}
        title="Test"
        message="Test message"
      />
    );
    
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
