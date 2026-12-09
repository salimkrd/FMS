import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = 'lg'
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const widthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl'
  };

  return (
    <div className="festio-modal-root fixed inset-0 z-50 overflow-y-auto overscroll-contain">
      <div
        className="festio-modal-backdrop fixed inset-0 bg-[#1E1B4B]/45 backdrop-blur-[2px] transition-opacity animate-fade-in"
        onClick={onClose}
      />

      <div className="festio-modal-viewport flex min-h-dvh items-center justify-center p-2.5 sm:min-h-full sm:p-4">
        <div
          role="dialog"
          aria-modal="true"
          className={`festio-modal-dialog relative my-auto flex max-h-[calc(100dvh-1.25rem)] w-full flex-col overflow-hidden rounded-2xl border border-[#DCE4F7] bg-white text-left shadow-2xl shadow-indigo-950/20 sm:my-8 sm:max-h-[calc(100vh-4rem)] ${widthClasses[maxWidth]}`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="festio-modal-header flex shrink-0 items-start justify-between gap-3 border-b border-[#DCE4F7] bg-[#F8FAFF] px-4 py-4 sm:px-6 sm:py-5">
            <div className="min-w-0 flex-1">
              <h3 className="break-words text-base font-bold leading-6 text-[#1E1B4B] sm:text-lg" id="modal-title">
                {title}
              </h3>
              {description && (
                <p className="mt-1.5 break-words text-xs leading-5 text-[#475569]">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#475569] transition hover:bg-[#EEF2FF] hover:text-[#1E1B4B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="festio-modal-body min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
            {children}
          </div>

          {footer && (
            <div className="festio-modal-footer flex shrink-0 items-center justify-end gap-3 border-t border-[#DCE4F7] bg-[#F8FAFF] px-4 py-3.5 sm:px-6 sm:py-4">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
