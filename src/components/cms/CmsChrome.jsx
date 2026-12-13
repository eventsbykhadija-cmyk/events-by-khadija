import { useEffect } from 'react';
import { usePublishedTheme, usePublishedSeo, usePublishedSettings } from '../../lib/cms';

const FONT_STACKS = {
  'Playfair Display': "'Playfair Display', Georgia, serif",
  Jost: "'Jost', sans-serif",
  'Great Vibes': "'Great Vibes', cursive",
  Poppins: "'Poppins', sans-serif",
  Lora: "'Lora', Georgia, serif",
};

const RADIUS = { pill: '9999px', rounded: '0.9rem', sharp: '0.25rem' };

/** Applies the published CMS theme (colors, fonts, button shape) to CSS variables. */
export const ThemeApplier = () => {
  const { theme } = usePublishedTheme();
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--cms-primary', theme.primary || '#B98F3E');
    root.style.setProperty('--cms-accent', theme.accent || '#B76E79');
    root.style.setProperty('--cms-bg', theme.background || '#FFFBF5');
    root.style.setProperty('--cms-heading-font', FONT_STACKS[theme.headingFont] || FONT_STACKS['Playfair Display']);
    root.style.setProperty('--cms-body-font', FONT_STACKS[theme.bodyFont] || FONT_STACKS.Jost);
    root.style.setProperty('--cms-btn-radius', RADIUS[theme.buttonStyle] || RADIUS.pill);
  }, [theme]);
  return null;
};

function upsertMeta(selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(selector.startsWith('link') ? 'link' : 'meta');
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) {
    if (v) el.setAttribute(k, v);
    else el.removeAttribute(k);
  }
  return el;
}

/** Sets document title + SEO/social meta from the published CMS SEO rows. */
export const SeoApplier = ({ slug }) => {
  const seo = usePublishedSeo(slug);
  const { settings } = usePublishedSettings();

  useEffect(() => {
    const siteName = settings.siteName || 'Events by Khadija';
    const title = seo.title || siteName;
    document.title = title;
    if (seo.description) upsertMeta('meta[name="description"]', { name: 'description', content: seo.description });
    if (seo.keywords) upsertMeta('meta[name="keywords"]', { name: 'keywords', content: seo.keywords });
    upsertMeta('meta[name="robots"]', { name: 'robots', content: seo.indexing || 'index,follow' });
    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: seo.ogTitle || title });
    upsertMeta('meta[property="og:description"]', { property: 'og:description', content: seo.ogDescription || seo.description || '' });
    upsertMeta('meta[property="og:type"]', { property: 'og:type', content: 'website' });
    upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name', content: siteName });
    if (seo.ogImage) upsertMeta('meta[property="og:image"]', { property: 'og:image', content: seo.ogImage });
    if (seo.canonical) upsertMeta('link[rel="canonical"]', { rel: 'canonical', href: seo.canonical });
  }, [seo, settings.siteName]);

  useEffect(() => {
    const favicon = settings.branding?.faviconUrl || settings.faviconUrl;
    if (favicon) {
      upsertMeta('link[rel="icon"]', { rel: 'icon', type: 'image/png', href: favicon });
    }
    if (settings.branding?.appleTouchIconUrl) {
      upsertMeta('link[rel="apple-touch-icon"]', { rel: 'apple-touch-icon', href: settings.branding.appleTouchIconUrl });
    }
  }, [settings.faviconUrl, settings.branding]);

  return null;
};
