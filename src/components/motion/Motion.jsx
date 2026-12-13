import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePublishedTheme, usePublishedSettings, DEFAULT_ANIMATION } from '../../lib/cms';
import Logo from '../Logo';

const MotionContext = createContext({
  enabled: true,
  intensity: 'medium',
  speed: 'normal',
  parallax: true,
  pageTransitions: true,
  heroAnimation: 'zoom-fade',
  scrollAnimation: 'fade-up',
  reduced: false,
});

export function useMotionSettings() {
  return useContext(MotionContext);
}

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
}

export function MotionProvider({ children }) {
  const { theme } = usePublishedTheme();
  const reduced = usePrefersReducedMotion();
  const anim = { ...DEFAULT_ANIMATION, ...(theme.animation || {}) };
  const value = useMemo(() => ({
    enabled: anim.enabled !== false && !reduced,
    rawEnabled: anim.enabled !== false,
    intensity: ['subtle', 'medium', 'premium'].includes(anim.intensity) ? anim.intensity : 'medium',
    speed: ['fast', 'normal', 'slow'].includes(anim.speed) ? anim.speed : 'normal',
    parallax: anim.parallax !== false && !reduced,
    pageTransitions: anim.pageTransitions !== false && !reduced && anim.enabled !== false,
    heroAnimation: anim.heroAnimation || 'zoom-fade',
    scrollAnimation: anim.scrollAnimation || 'fade-up',
    reduced,
   
  }), [anim.enabled, anim.intensity, anim.speed, anim.parallax, anim.pageTransitions, anim.heroAnimation, anim.scrollAnimation, reduced]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.motion = value.enabled ? 'on' : 'off';
    root.dataset.motionIntensity = value.intensity;
    root.dataset.motionSpeed = value.speed;
    root.classList.toggle('motion-reduced', reduced);
  }, [value.enabled, value.intensity, value.speed, reduced]);

  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

export function useInView({ threshold = 0.15, rootMargin = '0px 0px -8% 0px', once = true } = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setInView(true); return undefined; }
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) obs.disconnect();
        } else if (!once) {
          setInView(false);
        }
      });
    }, { threshold, rootMargin });
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold, rootMargin, once, inView]);
  return [ref, inView];
}

const DISTANCE = { subtle: 14, medium: 26, premium: 40 };
const DURATION = { fast: 450, normal: 720, slow: 1050 };

const variantTransform = (variant, distance) => {
  switch (variant) {
    case 'left': return `translate3d(${-distance}px, 0, 0)`;
    case 'right': return `translate3d(${distance}px, 0, 0)`;
    case 'scale': return 'scale(0.96)';
    case 'fade': return 'none';
    case 'up':
    default: return `translate3d(0, ${distance}px, 0)`;
  }
};

export function Reveal({
  as: Tag = 'div',
  variant,
  index = 0,
  delay,
  className = '',
  style,
  children,
  ...rest
}) {
  const motion = useMotionSettings();
  const [ref, inView] = useInView();
  const scrollMode = motion.scrollAnimation || 'fade-up';
  const effectiveVariant = variant || (scrollMode === 'slide' ? 'up' : scrollMode === 'fade' ? 'fade' : 'up');
  const active = motion.enabled && scrollMode !== 'none';
  const shown = !active || inView;
  const distance = DISTANCE[motion.intensity] || DISTANCE.medium;
  const duration = DURATION[motion.speed] || DURATION.normal;
  const stagger = Math.min(index, 8) * 90;
  const transitionDelay = delay ?? stagger;
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!inView || !active) { setSettled(!active); return undefined; }
    const t = setTimeout(() => setSettled(true), transitionDelay + duration + 80);
    return () => clearTimeout(t);
  }, [inView, active, transitionDelay, duration]);
  return (
    <Tag
      ref={ref}
      className={className}
      style={{
        ...style,
        opacity: settled ? style?.opacity : shown ? 1 : 0,
        transform: settled ? style?.transform : shown ? 'none' : variantTransform(effectiveVariant, distance),
        transitionProperty: active && !settled ? 'opacity, transform' : 'none',
        transitionDuration: `${duration}ms`,
        transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        transitionDelay: shown && !settled ? `${transitionDelay}ms` : '0ms',
        willChange: active && !inView ? 'opacity, transform' : undefined,
      }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function Counter({ value, className = '', duration = 1300 }) {
  const motion = useMotionSettings();
  const [ref, inView] = useInView({ threshold: 0.4 });
  const text = String(value ?? '');
  const match = text.match(/^([^0-9-]*?)(-?[0-9][0-9,]*(?:\.[0-9]+)?)(.*)$/);
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    if (!match) { setDisplay(text); return undefined; }
    if (!motion.enabled || !inView) {
      if (inView || !motion.enabled) setDisplay(text);
      return undefined;
    }
    const [, prefix, numRaw, suffix] = match;
    const target = Number(numRaw.replace(/,/g, ''));
    if (!Number.isFinite(target) || target === 0) { setDisplay(text); return undefined; }
    const decimals = (numRaw.split('.')[1] || '').length;
    let raf = 0;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = target * eased;
      const formatted = current.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
      setDisplay(`${prefix}${formatted}${suffix}`);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, motion.enabled, text, duration]);

  return <span ref={ref} className={className}>{display}</span>;
}

export function ParallaxImage({ src, alt = '', className = '', imgClassName = '' }) {
  const motion = useMotionSettings();
  const wrapRef = useRef(null);
  const imgRef = useRef(null);
  useEffect(() => {
    if (!motion.parallax || !motion.enabled) return undefined;
    let raf = 0;
    const update = () => {
      const wrap = wrapRef.current;
      const img = imgRef.current;
      if (!wrap || !img) return;
      const rect = wrap.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const progress = (rect.top + rect.height / 2 - vh / 2) / vh;
      const shift = Math.max(-1, Math.min(1, progress)) * -26;
      img.style.transform = `translate3d(0, ${shift}px, 0) scale(1.12)`;
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [motion.parallax, motion.enabled, src]);

  return (
    <div ref={wrapRef} className={`overflow-hidden ${className}`}>
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading="lazy"
        className={imgClassName}
        style={motion.parallax && motion.enabled ? { willChange: 'transform' } : undefined}
      />
    </div>
  );
}

export function PageTransition({ transitionKey, children, className = '' }) {
  const motion = useMotionSettings();
  return (
    <div
      key={transitionKey}
      className={className}
      style={motion.pageTransitions ? { animation: 'pageIn 0.55s cubic-bezier(0.22, 1, 0.36, 1) both' } : undefined}
    >
      {children}
    </div>
  );
}

export function BrandLoader() {
  const motion = useMotionSettings();
  const { settings } = usePublishedSettings();
  const [phase, setPhase] = useState('show');

  useEffect(() => {
    if (!motion.rawEnabled || motion.reduced) { setPhase('gone'); return undefined; }
    const t1 = setTimeout(() => setPhase('closing'), 950);
    const t2 = setTimeout(() => setPhase('gone'), 1450);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [motion.rawEnabled, motion.reduced]);

  if (phase === 'gone') return null;
  const closing = phase === 'closing';
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-ivory floral-bg"
      style={{
        opacity: closing ? 0 : 1,
        transform: closing ? 'translateY(-10px)' : 'none',
        transition: 'opacity 0.45s ease, transform 0.45s ease',
        pointerEvents: closing ? 'none' : 'auto',
      }}
    >
      <div className="text-center px-6" style={{ animation: 'logoIn 0.8s cubic-bezier(0.22, 1, 0.36, 1) both' }}>
        <Logo
          light={false}
          imgSrc={settings.branding?.logoDarkUrl || settings.logoUrl || ''}
          name={settings.siteName || 'Events by Khadija'}
          tagline={settings.tagline || 'Luxury Event Management'}
          width={240}
        />
        <div className="mx-auto mt-7 h-1 w-44 overflow-hidden rounded-full bg-champagne-100">
          <div
            className="h-full rounded-full"
            style={{
              width: '40%',
              background: 'linear-gradient(90deg, #B98F3E, #B76E79)',
              animation: 'loaderBar 1.1s ease-in-out infinite',
            }}
          />
        </div>
        <p className="mt-4 text-[10px] font-medium uppercase tracking-[0.28em] text-stone-400">
          {settings.tagline || 'Luxury Event Management'}
        </p>
      </div>
    </div>
  );
}
