/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/design-system/components/Modal.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Accessible animated modal dialog overlay
 * WHY: Enables in-context edit forms, review queues, and details modals
 *      with smooth scale-fade transition and backdrop blur.
 * USED BY: Add/Edit supplier modal, edit request proposal, review modal
 * ═══════════════════════════════════════════════════════════════════
 */

import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { modalScaleFade } from '@/lib/motion/presets';
import { cn } from '@/lib/utils';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'md',
}) => {
  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const maxWidthStyles = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
          />

          {/* Modal Card */}
          <motion.div
            variants={modalScaleFade}
            initial="initial"
            animate="animate"
            exit="exit"
            className={cn(
              "relative w-full bg-white rounded-2xl p-6 shadow-modal border border-zinc-200 z-10 overflow-hidden",
              maxWidthStyles[maxWidth]
            )}
          >
            <div className="flex items-start justify-between pb-4 border-b border-zinc-100">
              <div>
                <h3 className="text-lg font-semibold text-zinc-900 tracking-tight">{title}</h3>
                {description && <p className="text-xs text-zinc-500 mt-1">{description}</p>}
              </div>
              <button
                onClick={onClose}
                className="text-zinc-400 hover:text-zinc-700 transition-colors rounded-lg p-1 hover:bg-zinc-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
