'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { X, Type, Maximize, Minimize } from 'lucide-react';

interface ComposeModeProps {
  isOpen: boolean;
  onClose: () => void;
  pageTitle?: string;
  isSaving?: boolean;
  children: React.ReactNode;
  /** Optional render prop for the toolbar area - called when format button is clicked */
  onFormatClick?: () => void;
}

/**
 * Compose mode shell - a distraction-free full-screen writing environment.
 * Renders as a fixed overlay above the app shell with a centered writing column.
 * Always renders children; the overlay styling is conditional.
 */
export default function ComposeMode({
  isOpen,
  onClose,
  pageTitle,
  isSaving = false,
  children,
  onFormatClick,
}: ComposeModeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const [showToolbar, setShowToolbar] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const lastMouseY = useRef(0);
  const idleTimer = useRef<NodeJS.Timeout | null>(null);

  // Fullscreen change handler
  const handleFullscreenChange = useCallback(() => {
    setIsFullscreen(!!document.fullscreenElement);
  }, []);

  // Listen for fullscreen changes
  useEffect(() => {
    if (!isOpen) return;

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [isOpen, handleFullscreenChange]);

  // Toggle browser fullscreen
  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (error) {
      console.error('Fullscreen toggle failed:', error);
    }
  }, []);

  // Body scroll lock when compose mode is active
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  // Hide header when mouse moves away from top area
  useEffect(() => {
    if (!isOpen) return;

    const handleMouseMove = (e: MouseEvent) => {
      const threshold = 100;
      if (e.clientY < threshold) {
        setHeaderVisible(true);
        resetIdleTimer();
      } else if (e.clientY > lastMouseY.current + 5) {
        // Mouse moving down - start hiding
        resetIdleTimer();
        idleTimer.current = setTimeout(() => {
          setHeaderVisible(false);
        }, 2000);
      }
      lastMouseY.current = e.clientY;
    };

    const resetIdleTimer = () => {
      if (idleTimer.current) {
        clearTimeout(idleTimer.current);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      resetIdleTimer();
    };
  }, [isOpen]);

  // Handle format button click
  const handleFormat = useCallback(() => {
    setShowToolbar(prev => !prev);
    onFormatClick?.();
  }, [onFormatClick]);

  // Close format toolbar when clicking outside
  useEffect(() => {
    if (!showToolbar) return;

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-compose-format]')) {
        setShowToolbar(false);
      }
    };

    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showToolbar]);

  // When compose mode is not active, just render children normally
  if (!isOpen) {
    return <>{children}</>;
  }

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[100] flex flex-col bg-[#1a1a1a]"
      data-compose-mode="true"
    >
      {/* Header - subtle, fades when idle */}
      <div
        ref={headerRef}
        className={`flex items-center justify-between px-4 py-2 bg-[#1f1f1f] border-b border-[#2a2a2a] transition-opacity duration-300 ${
          headerVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="p-2 text-[#888] hover:text-white hover:bg-[#333] rounded-lg transition-colors"
            title="Exit compose mode (Esc)"
            aria-label="Exit compose mode"
          >
            <X size={18} />
          </button>
          <span className="text-sm text-[#666] truncate max-w-[200px] md:max-w-[400px]">
            {pageTitle || 'Untitled'}
          </span>
        </div>

        <div className="flex items-center gap-2" data-compose-format>
          {/* Save indicator */}
          <div className="flex items-center mr-2">
            {isSaving ? (
              <div className="w-3 h-3 rounded-full border-2 border-[#666] border-t-transparent animate-spin" />
            ) : (
              <div className="w-2 h-2 rounded-full bg-[#444]" title="Saved" />
            )}
          </div>

          {/* Format button - reveals toolbar */}
          <button
            onClick={handleFormat}
            className={`p-2 rounded-lg transition-colors ${
              showToolbar
                ? 'text-white bg-[#333]'
                : 'text-[#888] hover:text-white hover:bg-[#333]'
            }`}
            title="Show formatting tools"
            aria-label="Toggle formatting toolbar"
            aria-expanded={showToolbar}
          >
            <Type size={16} />
          </button>

          {/* Fullscreen button - toggles browser fullscreen */}
          <button
            onClick={toggleFullscreen}
            className={`p-2 rounded-lg transition-colors ${
              isFullscreen
                ? 'text-white bg-[#333]'
                : 'text-[#888] hover:text-white hover:bg-[#333]'
            }`}
            title={isFullscreen ? 'Exit fullscreen (F11)' : 'Enter fullscreen (F11)'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            aria-pressed={isFullscreen}
          >
            {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
          </button>
        </div>
      </div>

      {/* Format toolbar - always rendered, visibility controlled by CSS */}
      <div 
        className={`bg-[#1f1f1f] border-b border-[#2a2a2a] px-4 py-2 ${
          showToolbar ? 'block' : 'hidden'
        }`} 
        data-compose-format
      >
        {/* Toolbar content will be injected here by the editor */}
        <div data-compose-toolbar-slot="true" />
      </div>

      {/* Writing area - scrollable */}
      <div
        className="flex-1 overflow-y-auto"
        data-compose-scroll="true"
      >
        <div className="max-w-[720px] mx-auto px-4 md:px-8 py-8 md:py-16">
          {children}
        </div>
      </div>
    </div>
  );
}
