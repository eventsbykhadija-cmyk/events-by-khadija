import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Menu, X, Phone } from 'lucide-react';
import Logo from './Logo';
import Footer from './Footer';
import { ThemeApplier, SeoApplier } from './cms/CmsChrome';
import { PageTransition, useMotionSettings } from './motion/Motion';
import { usePublishedSettings, usePublishedNavigation, usePublishedTheme } from '../lib/cms';
import { motion, AnimatePresence } from 'framer-motion';

const seoSlugFor = (pathname) => {
  if (pathname === '/') return 'home';
  if (pathname.startsWith('/page/')) return pathname.slice('/page/'.length);
  if (pathname.startsWith('/services')) return 'services';
  const slug = pathname.replace(/^\//, '');
  return slug || 'home';
};

const navbarVariants = {
  hidden: { opacity: 0, y: -20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};

const mobileMenuVariants = {
  hidden: { opacity: 0, height: 0 },
  visible: { opacity: 1, height: 'auto', transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, height: 0, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] } },
};

const navLinkVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

const Navbar = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { settings } = usePublishedSettings();
  const { items: navLinks } = usePublishedNavigation();
  const { theme } = usePublishedTheme();
  const motionSettings = useMotionSettings();
  const minimal = theme.headerStyle === 'minimal';
  const phone = settings.contact?.phone || '';
  const branding = settings.branding || {};
  const headerVariant = branding.headerVariant || 'full';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const linkClass = (to) =>
    `nav-link relative text-sm font-medium tracking-wide transition-colors pb-1 $
      location.pathname === to ? 'text-rosegold-600' : 'text-ink/80 hover:text-rosegold-600'
    }`;

  const headerSolid = scrolled || minimal;
  return (
    <div className="cms-public min-h-screen flex flex-col">
      <ThemeApplier />
      <SeoApplier slug={seoSlugFor(location.pathname)} />
      <motion.header
        initial="hidden"
        animate="visible"
        variants={navbarVariants}
        className={`sticky top-0 z-50 border-b transition-all duration-300 ${
          headerSolid
            ? 'bg-ivory/95 backdrop-blur-md border-champagne-200 shadow-[0_2px_18px_rgba(185,143,62,0.12)]'
            : 'bg-ivory/70 backdrop-blur-sm border-transparent shadow-none'
        } ${minimal ? '!shadow-none' : ''}`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20 gap-4">
            <Link
              to="/"
              aria-label={`${settings.siteName || 'Events by Khadija'} — home`}
              className="shrink-0 transition-transform duration-300 hover:scale-[1.02] active:scale-[0.98]"

            >
              <Logo
                variant={headerVariant === 'wordmark' ? 'wordmark' : undefined}
                imgSrc={branding.logoDarkUrl || settings.logoUrl || undefined}
                name={settings.siteName || 'Events by Khadija'}
                tagline={settings.tagline || 'Luxury Event Management'}
                showTagline={branding.showTagline}
                animate
              />
            </Link>

            <nav className="hidden lg:flex items-center space-x-7" aria-label="Primary">
              {navLinks.map((link) => (
                <motion.div
                  key={`${link.path}-${link.label}`}

                  className="cursor-pointer"
                >
                  <Link
                    to={link.path}
                    data-active={location.pathname === link.path}
                    className={linkClass(link.path)}
                  >
                    {link.label}
                  </Link>
                </motion.div>
              ))}
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              {!minimal && phone && (
                <a href={`tel:${phone}`} className="hidden xl:inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-rosegold-600 transition-colors">
                  <Phone size={15} /> {phone}
                </a>
              )}
              <Link to="/contact" className="btn-primary hidden md:inline-flex !px-5 !py-2.5">
                {minimal && phone ? phone : 'Contact Us'}
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((open) => !open)}
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileMenuOpen}
                className="lg:hidden inline-flex items-center justify-center h-10 w-10 rounded-full border border-champagne-300 text-rosegold-600 hover:bg-beige transition-all active:scale-95"
              >
                <motion.span
                  initial={{ rotate: 0 }}
                  animate={{ rotate: mobileMenuOpen ? 90 : 0 }}
                  transition={{ duration: 0.2 }}
                  className="transition-transform duration-300"
                >
                  {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
                </motion.span>
              </button>
            </div>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen ? (
            <motion.div
              initial="hidden"
              animate="visible"
              exit="exit"
              variants={mobileMenuVariants}
              className="lg:hidden overflow-hidden border-t border-champagne-200 bg-ivory/97 backdrop-blur-md"
            >
              <div className="px-4 py-4 space-y-1">
                {navLinks.map((link, i) => (
                  <motion.div
                    key={`${link.path}-${link.label}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.3 } }}
                    exit={{ opacity: 0, y: -10 }}
                  >
                    <Link
                      to={link.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`block px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        location.pathname === link.path
                          ? 'bg-rosegold-50 text-rosegold-600'
                          : 'text-ink/80 hover:bg-beige hover:text-rosegold-600'
                      }`}

                    >
                      {link.label}
                    </Link>
                  </motion.div>
                ))}
                <Link
                  to="/contact"
                  onClick={() => setMobileMenuOpen(false)}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: navLinks.length * 0.05 + 0.05, duration: 0.3 } }}
                  exit={{ opacity: 0, y: -10 }}
                  className="btn-primary w-full mt-3"

                >
                  Contact Us
                </Link>
                {phone && (
                  <motion.a
                    href={`tel:${phone}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: navLinks.length * 0.05 + 0.1, duration: 0.3 } }}
                    exit={{ opacity: 0, y: -10 }}
                    className="block px-3 py-2.5 text-sm font-medium text-stone-500"
                  >
                    <Phone size={15} className="inline mr-2" />{phone}
                  </motion.a>
                )}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.header>
      <main className="flex-1">
        <PageTransition transitionKey={location.pathname}>
          <Outlet />
        </PageTransition>
      </main>
      <Footer />
    </div>
  );
};

export default Navbar;
