import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { QrCodeItem } from '../data/testBuildFolders';

export interface QrLightboxSession {
  photoId: string;
  qr: QrCodeItem;
}

interface QrLightboxProps {
  session: QrLightboxSession | null;
  siblings: QrCodeItem[];
  onSelectQr: (qr: QrCodeItem) => void;
  onClose: () => void;
}

export const QrLightbox: React.FC<QrLightboxProps> = ({
  session,
  siblings,
  onSelectQr,
  onClose,
}) => {
  useEffect(() => {
    if (!session) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
        return;
      }

      if (siblings.length > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const idx = siblings.findIndex((item) => item.id === session.qr.id);
        if (idx === -1) return;
        const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
        onSelectQr(siblings[(idx + step + siblings.length) % siblings.length]);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose, onSelectQr, session, siblings]);

  return (
    <AnimatePresence>
      {session && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`QR 코드 확대: ${session.qr.label}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          onWheel={(e) => e.stopPropagation()}
          onClick={onClose}
          className="fixed inset-0 z-[115] flex items-center justify-center touch-none select-none cursor-zoom-out"
        >
          <div
            className="absolute inset-0 bg-black/32 backdrop-blur-[7px]"
            style={{ WebkitBackdropFilter: 'blur(7px)' }}
          />

          <motion.div
            key={session.qr.id}
            initial={{ scale: 0.86, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30, mass: 0.8 }}
            className="relative bg-white p-3 shadow-[0_28px_72px_rgba(0,0,0,0.36),0_6px_18px_rgba(0,0,0,0.16)]"
            style={{ width: 'min(300px, 68vw)' }}
          >
            <img
              src={session.qr.src}
              alt={`${session.qr.label} QR 코드`}
              draggable={false}
              className="w-full h-auto block pointer-events-none select-none"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
