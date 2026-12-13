import { motion, AnimatePresence } from 'framer-motion';
import { useMotionSettings } from './Motion';

export const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } },
};

export const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};

export const slideInLeft = {
  hidden: { opacity: 0, x: -50 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};

export const slideInRight = {
  hidden: { opacity: 0, x: 50 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

export const staggerContainer = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.1, delayChildren: 0.1 },
  },
};

export const pageTransition = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -14 },
  transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
};

export const sidebarTransition = {
  hidden: { x: '100%', opacity: 0 },
  visible: { x: 0, opacity: 1, transition: { type: 'spring', stiffness: 300, damping: 30 } },
  exit: { x: '100%', opacity: 0, transition: { ease: 'easeInOut', duration: 0.25 } },
};

export const modalTransition = {
  hidden: { opacity: 0, scale: 0.95, y: 20 },
  visible: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.95, y: 20 },
  transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
};

export const toastTransition = {
  hidden: { opacity: 0, y: 20, x: 20 },
  visible: { opacity: 1, y: 0, x: 0 },
  exit: { opacity: 0, y: -20, x: 20 },
  transition: { duration: 0.3 },
};

export const buttonHover = {
  rest: { scale: 1 },
  hover: { scale: 1.02 },
  tap: { scale: 0.97 },
};

export const floatingOrb = {
  animate: {
    y: [0, -20, 0],
    transition: { duration: 7, repeat: Infinity, ease: 'easeInOut' },
  },
};

export const kenBurns = {
  animate: {
    scale: [1, 1.12, 1],
    transition: { duration: 16, repeat: Infinity, ease: 'easeInOut' },
  },
};

export const shimmer = {
  animate: {
    backgroundPosition: ['-400px 0', '400px 0'],
    transition: { duration: 1.6, repeat: Infinity, ease: 'linear' },
  },
};

export function FMReveal({
  as: Tag = 'div',
  variant,
  index = 0,
  delay,
  className = '',
  style,
  children,
  once = true,
  ...rest
}) {
  const motionSettings = useMotionSettings();
  const variants = {
    hidden: { opacity: 0, y: 26 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.7,
        ease: [0.22, 1, 0.36, 1],
        delay: delay ?? index * 90,
      },
    },
  };

  if (!motionSettings.enabled) {
    return (
      <Tag className={className} style={style} {...rest}>
        {children}
      </Tag>
    );
  }

  return (
    <motion.div
      as={Tag}
      className={className}
      style={style}
      initial="hidden"
      animate="visible"
      variants={variants}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function FMPageTransition({ children, key }) {
  const motionSettings = useMotionSettings();
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={key}
        initial="initial"
        animate="animate"
        exit="exit"
        variants={pageTransition}
        className="min-h-screen"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

export function FMModal({ open, onClose, children, title, subtitle, size = '2xl', footer }) {
  if (!open) return null;
  const widths = {
    md: 'max-w-lg',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
    '6xl': 'max-w-6xl',
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <motion.div
        initial="hidden"
        animate="visible"
        exit="exit"
        variants={{
          hidden: { opacity: 0 },
          visible: { opacity: 1, transition: { duration: 0.25 } },
          exit: { opacity: 0, transition: { duration: 0.2 } },
        }}
        className="absolute inset-0 bg-[#2E2118]/55 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <motion.div
        initial="hidden"
        animate="visible"
        exit="exit"
        variants={modalTransition}
        className={`relative w-full ${widths[size] || widths['2xl']} max-h-[94vh] flex flex-col bg-ivory rounded-t-3xl sm:rounded-3xl border border-champagne-200 shadow-soft overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-5 sm:px-7 py-4 sm:py-5 border-b border-champagne-200 bg-gradient-to-r from-champagne-50 to-rosegold-50 shrink-0">
          <div className="min-w-0">
            {title && <h2 className="font-playfair text-lg sm:text-xl font-semibold text-ink truncate">{title}</h2>}
            {subtitle && <p className="text-sm text-stone-500 mt-0.5">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-stone-500 hover:text-rosegold-600 hover:bg-white border border-transparent hover:border-champagne-200 transition-colors">
            <span className="text-lg">✕</span>
          </button>
        </div>
        <div className="overflow-y-auto px-5 sm:px-7 py-5">{children}</div>
        {footer && <div className="px-5 sm:px-7 py-4 border-t border-champagne-200 bg-white/60 flex flex-wrap justify-end gap-2.5 shrink-0">{footer}</div>}
      </motion.div>
    </div>
  );
}

export function FMToast({ open, onClose, children }) {
  return (
    <motion.div
      initial="hidden"
      animate={open ? 'visible' : 'hidden'}
      exit="exit"
      variants={toastTransition}
      className="fixed top-5 right-5 z-[100]"
    >
      {children}
    </motion.div>
  );
}

export function FMSidebar({ open, children }) {
  return (
    <motion.div
      initial="hidden"
      animate={open ? 'visible' : 'hidden'}
      exit="exit"
      variants={sidebarTransition}
      className="fixed inset-y-0 left-0 z-[80] w-72 max-w-[85vw] bg-ivory border-r border-champagne-200 shadow-soft"
    >
      {children}
    </motion.div>
  );
}

export function FMBackdrop({ open, onClick }) {
  if (!open) return null;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm"
      onClick={onClick}
    />
  );
}

export function FMCounter({ value, className = '', duration = 1300 }) {
  const motionSettings = useMotionSettings();
  if (!motionSettings.enabled) {
    return <span className={className}>{value}</span>;
  }
  return (
    <motion.span
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
      className={className}
    >
      {value}
    </motion.span>
  );
}

export const FMImage = ({ src, alt, className, imgClassName, lazy = true, ...rest }) => {
  const [loaded, setLoaded] = React.useState(false);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
      className={`relative overflow-hidden ${className || ''}`}
    >
      <img
        src={src}
        alt={alt}
        loading={lazy ? 'lazy' : 'eager'}
        className={`transition-opacity duration-700 ${imgClassName || ''}`}
        onLoad={() => setLoaded(true)}
        {...rest}
      />
    </motion.div>
  );
};

import React from 'react';

export default {
  fadeInUp,
  fadeIn,
  slideInLeft,
  slideInRight,
  scaleIn,
  staggerContainer,
  pageTransition,
  sidebarTransition,
  modalTransition,
  toastTransition,
  buttonHover,
  floatingOrb,
  kenBurns,
  shimmer,
  FMReveal,
  FMPageTransition,
  FMModal,
  FMToast,
  FMSidebar,
  FMBackdrop,
  FMCounter,
  FMImage,
};
