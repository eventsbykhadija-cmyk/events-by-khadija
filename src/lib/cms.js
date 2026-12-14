import { useEffect, useMemo, useRef, useState } from 'react';
import { useCollection, listCollection, createRecord, updateRecord } from './store';

/* ---------------------------------------------------------------------------
   Website CMS data layer.

   Content model (app field names match the database columns in
   supabase/schema.sql exactly):
   - Singleton rows (website_settings / website_navigation / website_themes /
     website_seo): { item_key, draft_data, published_data }
     Public pages only ever read published_data. Admins edit draft_data,
     then publish copies draft -> published and stores a revision snapshot.
   - website_pages: { slug, title, status, sort_order, draft_data, published_data }
     draft_data = { title, description, hero{...}, sections[...] }
   - services / service_packages / gallery_items / testimonials: normal rows
     with status + active/published flags.
   - website_revisions: snapshots taken on every publish, restorable to draft.

   Everything works against Supabase when configured and falls back to the
   same row shapes in localStorage (see lib/store.js). Defaults below mirror
   the previously hard-coded public content, so seeding changes nothing
   visually until an admin edits and publishes.
--------------------------------------------------------------------------- */

export const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));

export const slugify = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'page';

const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : `sec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
export const newSection = (type = 'text', overrides = {}) => ({
  id: uid(),
  type,
  eyebrow: '',
  title: '',
  subtitle: '',
  text: '',
  image: '',
  image2: '',
  buttonText: '',
  buttonUrl: '',
  button2Text: '',
  button2Url: '',
  bg: 'ivory',
  points: [],
  ...overrides,
});

const HERO_PHOTO = 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=1920&q=80&auto=format&fit=crop';
const ABOUT_PHOTO = 'https://images.unsplash.com/photo-1519741497674-611481863552?w=900&q=80&auto=format&fit=crop';
const ABOUT_PHOTO_SMALL = 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?w=700&q=80&auto=format&fit=crop';

export const DEFAULT_BRANDING = {
  logoUrl: '',
  logoLightUrl: '',
  logoDarkUrl: '',
  faviconUrl: '',
  appleTouchIconUrl: '',
  logoWidth: 210,
  logoMaxHeight: 56,
  headerVariant: 'full',
  footerVariant: 'full',
  showTagline: true,
  footerDescription: '',
};

export const DEFAULT_ANIMATION = {
  enabled: true,
  intensity: 'medium',
  parallax: true,
  pageTransitions: true,
  heroAnimation: 'zoom-fade',
  scrollAnimation: 'fade-up',
  speed: 'normal',
};

export const DEFAULT_SETTINGS = {
  siteName: 'Events by Khadija',
  tagline: 'Luxury Wedding & Event Management',
  logoUrl: '',
  faviconUrl: '',
  branding: { ...DEFAULT_BRANDING },
  contact: {
    phone: '+92 333 5581511',
    phone2: '+92 315 1934980',
    whatsapp: '+923335581511',
    email: 'eventsbykhadija@gmail.com',
    address: 'House No. 320, Street No. 45, Margalla Town Phase 2, Islamabad, Pakistan.',
    city: 'Lahore, Pakistan',
    hours: 'Mon - Sat: 9AM - 6PM',
    hoursNote: 'Sunday by appointment',
    mapUrl: 'https://www.google.com/maps?q=Margalla+Town+Phase+2+Islamabad&output=embed',
  },
  socials: { facebook: '', instagram: '', tiktok: '', youtube: '', linkedin: '' },
  footer: {
    blurb: 'Full-service luxury event management crafting unforgettable weddings, corporate events and celebrations across Pakistan.',
    copyright: '',
  },
  stats: [
    { value: '500+', label: 'Events Completed' },
    { value: '100+', label: 'Happy Clients' },
    { value: '15+', label: 'Years Experience' },
    { value: '24/7', label: 'Support Available' },
  ],
};

export const DEFAULT_NAVIGATION = {
  items: [
    { label: 'Home', path: '/', visible: true },
    { label: 'About', path: '/about', visible: true },
    { label: 'Services', path: '/services', visible: true },
    { label: 'Packages', path: '/packages', visible: true },
    { label: 'Portfolio', path: '/portfolio', visible: true },
    { label: 'Gallery', path: '/gallery', visible: true },
    { label: 'Contact', path: '/contact', visible: true },
  ],
};

export const DEFAULT_THEME = {
  primary: '#B98F3E',
  accent: '#B76E79',
  background: '#FFFBF5',
  headingFont: 'Playfair Display',
  bodyFont: 'Jost',
  buttonStyle: 'pill',
  headerStyle: 'classic',
  animation: { ...DEFAULT_ANIMATION },
};

export const defaultSeoFor = (title, description = '') => ({
  title: title ? `${title} | Events by Khadija` : 'Events by Khadija | Luxury Wedding & Event Management in Pakistan',
  description: description || 'Luxury wedding and event management across Pakistan — weddings, corporate events, birthdays and stage decoration by Events by Khadija.',
  keywords: 'wedding planner Pakistan, event management Lahore, luxury events, corporate events, birthday parties',
  ogImage: '',
  ogTitle: '',
  ogDescription: '',
  canonical: '',
  indexing: 'index,follow',
});

const hero = (overrides = {}) => ({
  eyebrow: 'Events by Khadija',
  heading: '',
  description: '',
  image: '',
  primaryButtonText: 'Contact Us',
  primaryButtonUrl: '/contact',
  secondaryButtonText: 'Explore Services',
  secondaryButtonUrl: '/services',
  ...overrides,
});

const pageData = (data) => ({
  title: '', description: '', sections: [], ...clone(data),
  hero: { ...hero(), ...(data.hero || {}) },
});

export const DEFAULT_PAGES = [
  {
    slug: 'home',
    title: 'Home',
    status: 'published',
    sort_order: 1,
    draft_data: pageData({
      title: 'Home',
      description: 'Events by Khadija — luxury wedding and event management.',
      hero: hero({
        heading: 'Creating Unforgettable Event Experiences',
        description: 'Full-service event management specializing in weddings, corporate events, birthday parties, and special celebrations. From concept to completion, we handle every detail.',
        image: HERO_PHOTO,
      }),
      sections: [
        newSection('about', {
          eyebrow: 'Welcome to our world',
          title: 'Where every celebration becomes a timeless memory',
          text: 'Events by Khadija is a premier event management studio devoted to bringing your vision to life. From intimate gatherings to grand celebrations, our team blends elegant design, careful planning and heartfelt detail into every moment.',
          image: ABOUT_PHOTO,
          image2: ABOUT_PHOTO_SMALL,
          points: [
            'Personalized themes tailored to your love story',
            'Floral styling, décor and venue transformation',
            'End-to-end coordination, so you can simply enjoy',
          ],
          buttonText: 'Discover Our Story',
          buttonUrl: '/about',
          bg: 'blush',
        }),
        newSection('services', {
          eyebrow: 'What we do',
          title: 'Our Signature Services',
          subtitle: 'Comprehensive event management services, thoughtfully tailored to your needs.',
          bg: 'ivory',
        }),
        newSection('gallery', {
          eyebrow: "Moments we've crafted",
          title: 'A Glimpse of Our Celebrations',
          buttonText: 'View Our Portfolio',
          buttonUrl: '/portfolio',
          bg: 'sage',
        }),
        newSection('testimonials', {
          eyebrow: 'Kind words',
          title: 'What Our Clients Say',
          bg: 'ivory',
        }),
        newSection('cta', {
          eyebrow: 'Begin your celebration',
          title: 'Ready to Plan Your Event?',
          text: 'Let us help you create a memorable event that exceeds your expectations.',
          buttonText: 'Request Your Quote',
          buttonUrl: '/request-quote',
          button2Text: 'Contact Us',
          button2Url: '/contact',
          bg: 'gradient',
        }),
      ],
    }),
  },
  {
    slug: 'about',
    title: 'About Us',
    status: 'published',
    sort_order: 2,
    draft_data: pageData({
      title: 'About Us',
      description: 'The story behind Events by Khadija.',
      hero: hero({ eyebrow: 'Our story', heading: 'About Events by Khadija', description: 'Creating unforgettable events since 2010.', primaryButtonText: 'Get in Touch', primaryButtonUrl: '/contact', secondaryButtonText: 'Our Services', secondaryButtonUrl: '/services' }),
      sections: [
        newSection('stats', { bg: 'ivory' }),
        newSection('text', {
          title: 'Our Story',
          text: "Events by Khadija is a premier event management company dedicated to bringing your vision to life. With years of experience, we've successfully planned and executed hundreds of events ranging from intimate celebrations to grand corporate gatherings.",
          bg: 'white',
        }),
        newSection('cta', { title: 'Let’s plan something beautiful together', buttonText: 'Get in Touch', buttonUrl: '/contact', bg: 'gradient' }),
      ],
    }),
  },
  {
    slug: 'services',
    title: 'Services',
    status: 'published',
    sort_order: 3,
    draft_data: pageData({
      title: 'Services',
      description: 'Signature event management services.',
      hero: hero({ eyebrow: 'What we offer', heading: 'Our Services', description: 'Comprehensive event management services for every occasion.' }),
      sections: [
        newSection('services', { bg: 'ivory' }),
        newSection('cta', { title: 'Not sure which service you need?', text: 'Tell us about your event and we will craft a tailor-made plan.', buttonText: 'Request a Quote', buttonUrl: '/request-quote', bg: 'gradient' }),
      ],
    }),
  },
  {
    slug: 'events',
    title: 'Events',
    status: 'published',
    sort_order: 4,
    draft_data: pageData({
      title: 'Events',
      description: 'Book your next event with Events by Khadija.',
      hero: hero({ eyebrow: 'Celebrate with us', heading: 'Events', description: 'From dream weddings to polished corporate gatherings — tell us the occasion and we will handle every detail.' }),
      sections: [
        newSection('text', {
          title: 'Planning an event?',
          text: 'Share your date, venue and guest count and our team will respond with ideas, availability and a transparent PKR quotation. No obligation — just inspiration.',
          bg: 'white',
        }),
        newSection('cta', { title: 'Start planning today', buttonText: 'Request a Quote', buttonUrl: '/request-quote', button2Text: 'View Packages', button2Url: '/packages', bg: 'gradient' }),
      ],
    }),
  },
  {
    slug: 'gallery',
    title: 'Gallery',
    status: 'published',
    sort_order: 5,
    draft_data: pageData({
      title: 'Gallery',
      description: 'Moments we have crafted.',
      hero: hero({ eyebrow: 'Beautiful moments', heading: 'Photo & Video Gallery', description: 'Take a look at our previous events.' }),
      sections: [newSection('gallery', { bg: 'ivory' })],
    }),
  },
  {
    slug: 'contact',
    title: 'Contact Us',
    status: 'published',
    sort_order: 6,
    draft_data: pageData({
      title: 'Contact Us',
      description: 'Get in touch with Events by Khadija.',
      hero: hero({ eyebrow: 'Get in touch', heading: 'Contact Us', description: 'We would love to hear about your celebration.' }),
      sections: [
        newSection('contact', { bg: 'white' }),
        newSection('cta', { title: 'Prefer to talk?', text: 'Call or WhatsApp us and we will respond within office hours.', buttonText: 'Request a Quote', buttonUrl: '/request-quote', bg: 'gradient' }),
      ],
    }),
  },
  {
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    status: 'published',
    sort_order: 7,
    draft_data: pageData({
      title: 'Privacy Policy',
      description: 'How Events by Khadija handles your information.',
      hero: hero({ heading: 'Privacy Policy', description: 'Your privacy matters to us.' }),
      sections: [
        newSection('text', { title: 'Information we collect', text: 'When you contact us or request a quotation, we collect the details you share — such as your name, phone number, email address and event details — solely to plan and deliver your event.', bg: 'white' }),
        newSection('text', { title: 'How we use it', text: 'Your information is used to respond to enquiries, prepare quotations, coordinate vendors and manage your booking. We never sell your personal data, and we only share details with vendors involved in your event where necessary.', bg: 'ivory' }),
        newSection('text', { title: 'Contact us', text: 'For any privacy questions, reach out via the contact page and our team will be happy to help.', bg: 'white' }),
      ],
    }),
  },
  {
    slug: 'terms-conditions',
    title: 'Terms & Conditions',
    status: 'published',
    sort_order: 8,
    draft_data: pageData({
      title: 'Terms & Conditions',
      description: 'Booking terms for Events by Khadija.',
      hero: hero({ heading: 'Terms & Conditions', description: 'The fine print, plainly stated.' }),
      sections: [
        newSection('text', { title: 'Bookings & payments', text: 'A booking is confirmed once the agreed advance payment is received. Balances are payable as stated in your quotation/invoice, in PKR via the payment methods we confirm to you.', bg: 'white' }),
        newSection('text', { title: 'Cancellations', text: 'Cancellation terms depend on how close the event date is and any non-refundable vendor deposits already paid. We always aim for a fair outcome and will discuss options with you first.', bg: 'ivory' }),
        newSection('text', { title: 'Day-of changes', text: 'We work hard to deliver everything as planned, but venue conditions, weather and vendor availability can occasionally require small adjustments on the day — our coordinator will keep you informed.', bg: 'white' }),
      ],
    }),
  },
];

export const DEFAULT_SERVICES = [
  { name: 'Wedding Planning', slug: 'wedding-planning', category: 'Wedding', short_description: 'Complete wedding management from concept to execution.', description: 'Our signature wedding planning service covers venue selection, décor, catering coordination, photography, entertainment and flawless day-of execution — so the only thing you need to do is enjoy your day.', price_starting: 350000, features: ['Venue selection & booking', 'Theme & décor design', 'Catering coordination', 'Photography & videography', 'Guest management', 'Day-of coordination'], image_url: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=900&q=80&auto=format&fit=crop', sort_order: 1, is_active: true, status: 'published' },
  { name: 'Corporate Events', slug: 'corporate-events', category: 'Corporate', short_description: 'Professional corporate events and conferences.', description: 'Polished, reliable corporate events: conferences, launches, award nights and gala dinners with AV, staging, branding and guest logistics handled end to end.', price_starting: 250000, features: ['Stage & AV production', 'Branding & signage', 'Catering for delegates', 'Registration desk', 'Live streaming options'], image_url: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=900&q=80&auto=format&fit=crop', sort_order: 2, is_active: true, status: 'published' },
  { name: 'Birthday Parties', slug: 'birthday-parties', category: 'Birthday', short_description: 'Memorable birthday celebrations for all ages.', description: 'From first birthdays to milestone celebrations: themed décor, entertainment, cakes and catering wrapped into one joyful, stress-free party.', price_starting: 150000, features: ['Theme décor & styling', 'Entertainment & host', 'Cake & catering', 'Photo booth', 'Party favours'], image_url: 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?w=900&q=80&auto=format&fit=crop', sort_order: 3, is_active: true, status: 'published' },
  { name: 'Stage Decoration', slug: 'stage-decoration', category: 'Decoration', short_description: 'Stunning stage and venue decoration services.', description: 'Breathtaking stage, backdrop and venue decoration — florals, lighting, draping and bespoke installations tailored to your theme and colours.', price_starting: 180000, features: ['Stage & backdrop design', 'Fresh & silk florals', 'Lighting design', 'Table styling', 'Entrance décor'], image_url: 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?w=900&q=80&auto=format&fit=crop', sort_order: 4, is_active: true, status: 'published' },
];

export const DEFAULT_PACKAGES = [
  { name: 'Basic', description: 'Perfect for small intimate gatherings', price: 150000, discount_percent: 0, features: ['Venue selection', 'Basic decoration', 'Catering coordination', 'Day-of coordination'], included_services: ['Venue selection', 'Basic decoration'], image_url: '', featured: false, is_active: true, sort_order: 1, status: 'published' },
  { name: 'Premium', description: 'Ideal for medium-sized celebrations', price: 350000, discount_percent: 0, features: ['Venue selection', 'Premium decoration', 'Catering services', 'Photography', 'Entertainment', 'Day-of coordination'], included_services: ['Photography', 'Entertainment'], image_url: '', featured: true, is_active: true, sort_order: 2, status: 'published' },
  { name: 'Luxury', description: 'Grand events with full-service planning', price: 750000, discount_percent: 0, features: ['Venue selection', 'Luxury decoration', 'Gourmet catering', 'Photography & videography', 'Entertainment', 'Full planning & coordination', 'Transportation'], included_services: ['Photography & videography', 'Transportation'], image_url: '', featured: false, is_active: true, sort_order: 3, status: 'published' },
];

export const DEFAULT_GALLERY_CATEGORIES = [
  { name: 'Weddings', slug: 'weddings', sort_order: 1 },
  { name: 'Corporate', slug: 'corporate', sort_order: 2 },
  { name: 'Birthdays', slug: 'birthdays', sort_order: 3 },
  { name: 'Decoration', slug: 'decoration', sort_order: 4 },
];

export const DEFAULT_GALLERY_ITEMS = [
  { title: 'Wedding Celebrations', description: 'Sparklers and celebration under the stars.', media_type: 'photo', media_url: 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?w=900&q=80&auto=format&fit=crop', category_name: 'Weddings', featured: true, is_published: true, sort_order: 1 },
  { title: 'Reception Styling', description: 'An elegant reception table setting.', media_type: 'photo', media_url: 'https://images.unsplash.com/photo-1519229222308-1c7137991743?w=900&q=80&auto=format&fit=crop', category_name: 'Weddings', featured: true, is_published: true, sort_order: 2 },
  { title: 'Venue Decoration', description: 'Romantic venue flowers and lights.', media_type: 'photo', media_url: 'https://images.unsplash.com/photo-1478146896981-b80fe463b330?w=900&q=80&auto=format&fit=crop', category_name: 'Decoration', featured: true, is_published: true, sort_order: 3 },
  { title: 'Royal Wedding Hall', description: 'A grand ballroom dressed in gold and ivory.', media_type: 'photo', media_url: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=900&q=80&auto=format&fit=crop', category_name: 'Weddings', featured: false, is_published: true, sort_order: 4 },
  { title: 'Bride & Groom', description: 'A joyful portrait moment.', media_type: 'photo', media_url: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=900&q=80&auto=format&fit=crop', category_name: 'Weddings', featured: false, is_published: true, sort_order: 5 },
  { title: 'Corporate Gala', description: 'An evening gala with stage lighting.', media_type: 'photo', media_url: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=900&q=80&auto=format&fit=crop', category_name: 'Corporate', featured: false, is_published: true, sort_order: 6 },
];

export const DEFAULT_TESTIMONIALS = [
  { customer_name: 'Ayesha & Hamza', event_type: 'Wedding — Lahore', testimonial_text: 'Events by Khadija turned our wedding into a fairytale. Every detail was perfect, from the décor to the food — we simply enjoyed our day while they handled everything.', rating: 5, is_published: true, sort_order: 1 },
  { customer_name: 'Fatima Khan', event_type: 'Corporate Event — Karachi', testimonial_text: 'Professional, punctual and creative. Our product launch ran flawlessly and the feedback from guests was outstanding. Highly recommended for corporate events.', rating: 5, is_published: true, sort_order: 2 },
  { customer_name: 'Ahmed Raza', event_type: 'Birthday Party — Islamabad', testimonial_text: 'They made my daughter’s first birthday magical. Beautiful theme, great entertainment and not a single stress for us. Worth every rupee.', rating: 5, is_published: true, sort_order: 3 },
];

/* ---------------- Seeding (runs once, only fills empty collections) ---------------- */

const SEED_FLAG = 'ebk_cms_seeded_v1';
let seedPromise = null;

async function seedCollection(name, rowsFactory) {
  const existing = await listCollection(name).catch(() => []);
  if (existing.length) return;
  for (const row of rowsFactory()) {
    await createRecord(name, row).catch(() => {});
  }
}

export function ensureCmsSeeded() {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      if (localStorage.getItem(SEED_FLAG)) return;
    } catch { /* storage unavailable */ }
    const singleton = (key, data) => [{ item_key: key, draft_data: clone(data), published_data: clone(data) }];
    await seedCollection('website_settings', () => singleton('site', DEFAULT_SETTINGS));
    await seedCollection('website_navigation', () => singleton('main', DEFAULT_NAVIGATION));
    await seedCollection('website_themes', () => singleton('main', DEFAULT_THEME));
    await seedCollection('website_seo', () => [
      { item_key: 'site', draft_data: clone(defaultSeoFor('', '')), published_data: clone(defaultSeoFor('', '')) },
      ...DEFAULT_PAGES.map((p) => ({
        item_key: p.slug,
        draft_data: clone(defaultSeoFor(p.title, p.draft_data.description)),
        published_data: clone(defaultSeoFor(p.title, p.draft_data.description)),
      })),
    ]);
    await seedCollection('website_pages', () => DEFAULT_PAGES.map((p) => ({
      slug: p.slug, title: p.title, status: p.status, sort_order: p.sort_order,
      draft_data: clone(p.draft_data), published_data: clone(p.draft_data),
    })));
    await seedCollection('services', () => clone(DEFAULT_SERVICES));
    await seedCollection('service_packages', () => clone(DEFAULT_PACKAGES));
    await seedCollection('gallery_categories', () => clone(DEFAULT_GALLERY_CATEGORIES));
    await seedCollection('gallery_items', () => clone(DEFAULT_GALLERY_ITEMS));
    await seedCollection('testimonials', () => clone(DEFAULT_TESTIMONIALS));
    try { localStorage.setItem(SEED_FLAG, new Date().toISOString()); } catch { /* ignore */ }
  })();
  return seedPromise;
}

/* ---------------- Public (published-only) hooks ---------------- */

function useCmsCollection(name) {
  const state = useCollection(name);
  const [, setSeedTick] = useState(0);
  const retriedRef = useRef(false);
  useEffect(() => {
    let cancelled = false;
    ensureCmsSeeded()
      .then(() => { if (!cancelled) setSeedTick((t) => t + 1); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [name]);
  // After seeding completes, reload once so seeded rows appear without refresh.
  useEffect(() => {
    if (!state.loading && state.rows.length === 0 && !retriedRef.current) {
      retriedRef.current = true;
      ensureCmsSeeded().then(() => state.reload()).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.loading, state.rows.length]);
  return state;
}

function publishedRow(rows, itemKey) {
  return rows.find((r) => r.item_key === itemKey) || null;
}

export function usePublishedSettings() {
  const { rows, loading } = useCmsCollection('website_settings');
  const row = publishedRow(rows, 'site');
  const settings = useMemo(() => {
    const pub = row?.published_data || {};
    return {
      ...clone(DEFAULT_SETTINGS),
      ...pub,
      contact: { ...DEFAULT_SETTINGS.contact, ...(pub.contact || {}) },
      socials: { ...DEFAULT_SETTINGS.socials, ...(pub.socials || {}) },
      footer: { ...DEFAULT_SETTINGS.footer, ...(pub.footer || {}) },
      branding: {
        ...DEFAULT_BRANDING,
        ...(pub.branding || {}),
        logoUrl: pub.branding?.logoUrl || pub.logoUrl || DEFAULT_BRANDING.logoUrl,
        faviconUrl: pub.branding?.faviconUrl || pub.faviconUrl || DEFAULT_BRANDING.faviconUrl,
      },
      stats: pub.stats?.length ? pub.stats : DEFAULT_SETTINGS.stats,
    };
  }, [row]);
  return { settings, row, loading };
}

export function usePublishedNavigation() {
  const { rows } = useCmsCollection('website_navigation');
  const row = publishedRow(rows, 'main');
  const items = useMemo(() => {
    const pub = row?.published_data?.items;
    const list = Array.isArray(pub) && pub.length ? pub : DEFAULT_NAVIGATION.items;
    return list.filter((i) => i.visible !== false && i.label && i.path);
  }, [row]);
  return { items, row };
}

export function usePublishedTheme() {
  const { rows } = useCmsCollection('website_themes');
  const row = publishedRow(rows, 'main');
  const theme = useMemo(() => {
    const pub = row?.published_data || {};
    return {
      ...DEFAULT_THEME,
      ...pub,
      animation: { ...DEFAULT_ANIMATION, ...(pub.animation || {}) },
    };
  }, [row]);
  return { theme, row };
}

export function usePublishedSeo(slug) {
  const { rows } = useCmsCollection('website_seo');
  return useMemo(() => {
    const pageRow = slug ? publishedRow(rows, slug) : null;
    const siteRow = publishedRow(rows, 'site');
    return { ...defaultSeoFor(''), ...(siteRow?.published_data || {}), ...(pageRow?.published_data || {}) };
  }, [rows, slug]);
}

export function usePublishedPages() {
  const { rows, loading } = useCmsCollection('website_pages');
  const pages = useMemo(
    () => rows
      .filter((p) => p.status === 'published' && p.published_data)
      .sort((a, b) => (a.sort_order || 99) - (b.sort_order || 99)),
    [rows],
  );
  return { pages, loading, rows };
}

export function usePublishedPage(slug) {
  const { pages, loading } = usePublishedPages();
  const page = pages.find((p) => p.slug === slug) || null;
  return { page, data: page?.published_data || null, loading };
}

const isLive = (r) => (r.status ? r.status === 'published' : true);

export function useLiveServices() {
  const { rows, loading } = useCmsCollection('services');
  const services = useMemo(() => {
    const live = rows.filter((s) => s.is_active !== false && isLive(s));
    const list = live.length ? live : [];
    return [...list].sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));
  }, [rows]);
  return { services, loading, rows };
}

export function useLivePackages() {
  const { rows, loading } = useCmsCollection('service_packages');
  const packages = useMemo(
    () => rows.filter((p) => p.is_active !== false && isLive(p)).sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99)),
    [rows],
  );
  return { packages: packages.length ? packages : clone(DEFAULT_PACKAGES), loading, rows };
}

export function useLiveGalleryItems() {
  const { rows, loading } = useCmsCollection('gallery_items');
  const items = useMemo(
    () => rows.filter((i) => i.is_published !== false).sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99)),
    [rows],
  );
  return { items: items.length ? items : clone(DEFAULT_GALLERY_ITEMS), loading, rows };
}

export function useLiveTestimonials() {
  const { rows, loading } = useCmsCollection('testimonials');
  const testimonials = useMemo(
    () => rows.filter((t) => t.is_published !== false).sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99)),
    [rows],
  );
  return { testimonials: testimonials.length ? testimonials : clone(DEFAULT_TESTIMONIALS), loading, rows };
}

export function useGalleryCategories() {
  const { rows } = useCmsCollection('gallery_categories');
  return useMemo(
    () => [...rows].sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99)),
    [rows],
  );
}

/* ---------------- Publishing + revisions ---------------- */

const ENTITY_COLLECTION = {
  settings: 'website_settings',
  navigation: 'website_navigation',
  theme: 'website_themes',
  seo: 'website_seo',
  page: 'website_pages',
};

export async function pushRevision(entityType, entityKey, entityLabel, snapshotRow, action = 'publish', createdBy = 'admin') {
  try {
    await createRecord('website_revisions', {
      entity_type: entityType,
      entity_key: entityKey,
      entity_label: entityLabel || entityKey,
      snapshot: clone(snapshotRow),
      action,
      created_by: createdBy,
    });
  } catch { /* revisions are best-effort; publishing must not fail because of them */ }
}

/** Publish a singleton CMS row (settings/navigation/theme/seo/page). */
export async function publishCmsRow(collection, row, { entityType, entityKey, entityLabel, createdBy } = {}) {
  if (!row?.draft_data) throw new Error('Nothing to publish — save a draft first.');
  await pushRevision(entityType || collection, entityKey || row.item_key || row.slug, entityLabel, row, 'publish', createdBy);
  const patch = { published_data: clone(row.draft_data) };
  if (collection === 'website_pages') patch.status = 'published';
  return updateRecord(collection, row.id, patch);
}

/** Move a page back to draft-only (public stops serving published_data). */
export async function unpublishPage(row, createdBy) {
  await pushRevision('page', row.slug, row.title, row, 'unpublish', createdBy);
  return updateRecord('website_pages', row.id, { status: 'draft' });
}

/** Restore a revision snapshot into the entity's draft_data.
    The snapshot captures the row as it was BEFORE that publish, so the
    previously-live published_data is what "restore previous version" means. */
export async function restoreRevision(revision) {
  const collection = ENTITY_COLLECTION[revision.entity_type];
  const snapshot = revision.snapshot || {};
  const source = (snapshot.published_data && Object.keys(snapshot.published_data).length)
    ? snapshot.published_data
    : snapshot.draft_data;
  if (!collection || !source) throw new Error('This revision cannot be restored.');
  const rows = await listCollection(collection).catch(() => []);
  const matchKey = revision.entity_type === 'page' ? 'slug' : 'item_key';
  const target = rows.find((r) => r[matchKey] === revision.entity_key);
  if (!target) throw new Error('The original record no longer exists.');
  return updateRecord(collection, target.id, { draft_data: clone(source) });
}

export function hasUnpublishedChanges(row) {
  if (!row) return false;
  if (row.draft_data && !row.published_data) return true;
  return JSON.stringify(row.draft_data || null) !== JSON.stringify(row.published_data || null);
}
