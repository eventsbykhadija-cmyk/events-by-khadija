import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Facebook, Instagram, Youtube, Linkedin, Music2, Phone, Mail, MapPin, MessageCircle, ArrowUp } from 'lucide-react';
import Logo from './Logo';
import { Reveal, useMotionSettings } from './motion/Motion';
import { usePublishedSettings, usePublishedNavigation } from '../lib/cms';
import { motion } from 'framer-motion';

const SOCIALS = [
  { key: 'facebook', label: 'Facebook', Icon: Facebook },
  { key: 'instagram', label: 'Instagram', Icon: Instagram },
  { key: 'tiktok', label: 'TikTok', Icon: Music2 },
  { key: 'youtube', label: 'YouTube', Icon: Youtube },
  { key: 'linkedin', label: 'LinkedIn', Icon: Linkedin },
];

const Footer = () => {
  const { settings } = usePublishedSettings();
  const { items } = usePublishedNavigation();
  const motionSettings = useMotionSettings();
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const c = settings.contact || {};
  const branding = settings.branding || {};
  const socials = SOCIALS.filter((s) => settings.socials?.[s.key]);
  const year = new Date().getFullYear();
  const siteName = settings.siteName || 'Events by Khadija';

  const footerReveal = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } },
  };

  const socialHover = {
    rest: { scale: 1, y: 0 },
    hover: { scale: 1.1, y: -4 },
    tap: { scale: 0.95 },
  };

  return (
    <footer className="bg-[#2E2118] text-ivory">
      <motion.div
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{ scaleX: 1, opacity: 1 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="h-1"
        style={{ background: 'linear-gradient(90deg, var(--cms-primary, #B98F3E), var(--cms-accent, #B76E79))' }}
      />
      <motion.div
        initial="hidden"
        animate="visible"
        variants={footerReveal}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14"
      >
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-10">
          <Reveal variant="up" index={0}>
            <Logo
              light
              variant={branding.footerVariant === 'wordmark' ? 'wordmark' : undefined}
              imgSrc={branding.logoLightUrl || branding.logoUrl || settings.logoUrl || undefined}
              name={siteName}
              tagline={settings.tagline || ''}
              showTagline={branding.showTagline}
              animate
            />
            {(branding.footerDescription || settings.footer?.blurb) && (
              <p className="text-sm text-ivory/70 leading-relaxed mt-5">{branding.footerDescription || settings.footer.blurb}</p>
            )}
            {socials.length > 0 && (
              <div className="flex gap-3 mt-5">
                {socials.map(({ key, label, Icon }) => (
                  <motion.a
                    key={key}
                    href={settings.socials[key]}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${siteName} on ${label}`}
                    variants={socialHover}
                    whileHover="hover"
                    whileTap="tap"
                    className="h-9 w-9 rounded-full border border-ivory/25 flex items-center justify-center text-ivory/80 hover:text-white hover:border-champagne-300 transition-all duration-300"
                  >
                    <Icon size={16} />
                  </motion.a>
                ))}
              </div>
            )}
          </Reveal>

          <Reveal variant="up" index={1}>
            <h3 className="font-playfair text-lg font-semibold mb-4">Quick Links</h3>
            <ul className="space-y-2.5 text-sm">
              {items.map((item) => (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    className="text-ivory/70 hover:text-champagne-200 transition-colors flex items-center gap-2"
                  >
                    <span className="text-rosegold-500" aria-hidden="true">•</span>
                    {item.label}
                  </Link>
                </li>
              ))}
              <li><Link to="/page/privacy-policy" className="text-ivory/70 hover:text-champagne-200 hover:translate-x-0.5 inline-block transition-all flex items-center gap-2 while-hover={{x:4}}"><span className="text-rosegold-500" aria-hidden="true">•</span>Privacy Policy</Link></li>
              <li><Link to="/page/terms-conditions" className="text-ivory/70 hover:text-champagne-200 hover:translate-x-0.5 inline-block transition-all flex items-center gap-2 while-hover={{x:4}}"><span className="text-rosegold-500" aria-hidden="true">•</span>Terms &amp; Conditions</Link></li>
            </ul>
          </Reveal>

          <Reveal variant="up" index={2}>
            <h3 className="font-playfair text-lg font-semibold mb-4">Our Services</h3>
            <ul className="space-y-2.5 text-sm text-ivory/70">
              <li><Link to="/services/wedding-planning" className="hover:text-champagne-200 transition-colors flex items-center gap-2 while-hover={{x:4}}"><span className="text-rosegold-500" aria-hidden="true">•</span>Wedding Planning</Link></li>
              <li><Link to="/services/corporate-events" className="hover:text-champagne-200 transition-colors flex items-center gap-2 while-hover={{x:4}}"><span className="text-rosegold-500" aria-hidden="true">•</span>Corporate Events</Link></li>
              <li><Link to="/services/birthday-parties" className="hover:text-champagne-200 transition-colors flex items-center gap-2 while-hover={{x:4}}"><span className="text-rosegold-500" aria-hidden="true">•</span>Birthday Parties</Link></li>
              <li><Link to="/services/stage-decoration" className="hover:text-champagne-200 transition-colors flex items-center gap-2 while-hover={{x:4}}"><span className="text-rosegold-500" aria-hidden="true">•</span>Stage Decoration</Link></li>
              <li><Link to="/packages" className="hover:text-champagne-200 transition-colors flex items-center gap-2 while-hover={{x:4}}"><span className="text-rosegold-500" aria-hidden="true">•</span>Event Packages</Link></li>
            </ul>
          </Reveal>

          <Reveal variant="up" index={3}>
            <h3 className="font-playfair text-lg font-semibold mb-4">Get in Touch</h3>
            <ul className="space-y-3 text-sm text-ivory/70">
              {c.phone && (
                <li className="flex items-start gap-2.5">
                  <Phone size={15} className="mt-0.5 shrink-0 text-champagne-300" />
                  <a href={`tel:${c.phone}`} className="hover:text-champagne-200 transition-colors">{c.phone}</a>
                </li>
              )}
              {c.whatsapp && (
                <li className="flex items-start gap-2.5">
                  <MessageCircle size={15} className="mt-0.5 shrink-0 text-champagne-300" />
                  <a href={`https://wa.me/${String(c.whatsapp).replace(/[^0-9]/g, '')}`} target="_blank" rel="noreferrer" className="hover:text-champagne-200 transition-colors">WhatsApp {c.whatsapp}</a>
                </li>
              )}
              {c.email && (
                <li className="flex items-start gap-2.5">
                  <Mail size={15} className="mt-0.5 shrink-0 text-champagne-300" />
                  <a href={`mailto:${c.email}`} className="hover:text-champagne-200 break-all transition-colors">{c.email}</a>
                </li>
              )}
              {(c.address || c.city) && (
                <li className="flex items-start gap-2.5">
                  <MapPin size={15} className="mt-0.5 shrink-0 text-champagne-300" />
                  <span>{[c.address, c.city].filter(Boolean).join(', ')}</span>
                </li>
              )}
            </ul>
          </Reveal>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="border-t border-ivory/15 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ivory/50"
        >
          <p>© {year} {settings.footer?.copyright || `${siteName}. All rights reserved.`}</p>
          <p className="italic font-playfair text-ivory/60">{settings.tagline || ''}</p>
        </motion.div>
      </motion.div>
      <motion.button
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: showTop ? 1 : 0, y: showTop ? 0 : 20 }}
        transition={{ duration: 0.3 }}
        type="button"
        aria-label="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: motionSettings.enabled ? 'smooth' : 'auto' })}
        className="fixed bottom-5 right-5 z-40 h-11 w-11 rounded-full bg-gradient-to-br from-primary-500 to-rosegold-500 text-white shadow-gold flex items-center justify-center hover:-translate-y-1 active:scale-95 transition-all duration-300"
        style={{
          pointerEvents: showTop ? 'auto' : 'none',
        }}

      >
        <ArrowUp size={18} />
      </motion.button>
      <div className="text-center py-3"><Link to="/dashboard" className="btn-primary">Admin Dashboard</Link></div></footer>
  );
};

export default Footer;
