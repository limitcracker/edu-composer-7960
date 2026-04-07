import { useEffect, useRef, type ReactNode } from "react";

interface Props {
  onClose: () => void;
  children: ReactNode;
}

/**
 * Modal backdrop that:
 * 1. Auto-focuses itself so the iframe receives keyboard events
 * 2. Closes on Escape
 * 3. Closes on backdrop click
 */
export function Modal({ onClose, children }: Props) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Pull focus into the iframe so keyboard events register in the platform
    window.focus();
    overlayRef.current?.focus();
  }, []);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
    }
  }

  return (
    <div
      ref={overlayRef}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
      className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 outline-none"
    >
      {children}
    </div>
  );
}
