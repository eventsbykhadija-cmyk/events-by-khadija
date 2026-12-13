import { Link } from 'react-router-dom';
import {
  ArrowRight, CheckCircle2, Flame, MapPin, Phone, Mail, Clock, MessageCircle, Play,
} from 'lucide-react';
import FloralDivider from '../FloralDivider';
import TestimonialCarousel from '../TestimonialCarousel';
import { Reveal, Counter, ParallaxImage, useMotionSettings } from '../motion/Motion';
import { money } from '../../lib/finance';
import {
  usePublishedSettings, useLiveServices, useLiveGalleryItems, useLiveTestimonials,
} from '../../lib/cms';

const BG_CLASSES = {
  ivory: 'bg-ivory',
  white: 'bg-white',
  beige: 'bg-beige/70',
  blush: 'bg-blush-light/60',
  sage: 'bg-sage-50',
  gradient: 'bg-ivory',
};

const sectionStyle = (bg) => (bg && bg.startsWith('#') ? { backgroundColor: bg } : undefined);
const sectionClass = (bg) => BG_CLASSES[bg] || 'bg-ivory';

const SectionHead = ({ eyebrow, title, subtitle, center = true }) => (
  <Reveal variant="up" className={`${center ? 'text-center' : ''} mb-10`}>
    {eyebrow && <p className="font-script text-4xl text-rosegold-500 mb-1">{eyebrow}</p>}
    {title && <h2 className="font-playfair text-3xl md:text-4xl font-semibold text-ink mb-4 text-balance">{title}</h2>}
    {center && <FloralDivider className="mb-5" />}
    {subtitle && <p className="text-stone-600 max-w-2xl mx-auto leading-relaxed">{subtitle}</p>}
  </Reveal>
);

export const CmsHero = ({ hero }) => {
  const motion = useMotionSettings();
  if (!hero?.heading && !hero?.description) return null;
  const heroAnim = motion.enabled ? motion.heroAnimation : 'none';
  return (
    <section className="relative overflow-hidden text-center text-white">
      {hero.image ? (
        <img
          src={hero.image}
          alt=""
          className={`absolute inset-0 h-full w-full object-cover ${heroAnim === 'zoom-fade' ? 'hero-kenburns' : ''}`}
          style={heroAnim === 'fade' ? { animation: 'fadeIn 1.2s ease both' } : undefined}
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-primary-700 via-rosegold-600 to-primary-600" />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-[#2E2118]/75 via-[#2E2118]/45 to-[#2E2118]/70" />
      {motion.enabled && heroAnim !== 'none' && (
        <>
          <div className="hero-float absolute -top-16 -left-16 h-64 w-64 rounded-full bg-champagne-300/20 blur-3xl" aria-hidden="true" />
          <div className="hero-float absolute -bottom-20 -right-10 h-72 w-72 rounded-full bg-rosegold-400/20 blur-3xl" style={{ animationDelay: '-3s' }} aria-hidden="true" />
        </>
      )}
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-ivory" />
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-24 md:py-32">
        {hero.eyebrow && (
          <Reveal variant="up" index={0}>
            <p className="font-script text-4xl sm:text-5xl text-champagne-200 mb-3">{hero.eyebrow}</p>
          </Reveal>
        )}
        {hero.heading && (
          <Reveal variant="up" index={1}>
            <h1 className="font-playfair text-4xl sm:text-6xl font-semibold leading-[1.12] mb-6 text-balance">{hero.heading}</h1>
          </Reveal>
        )}
        <Reveal variant="up" index={2}><FloralDivider className="mb-7" /></Reveal>
        {hero.description && (
          <Reveal variant="up" index={3}>
            <p className="text-base sm:text-lg text-ivory/90 mb-10 max-w-2xl mx-auto leading-relaxed">{hero.description}</p>
          </Reveal>
        )}
        {(hero.primaryButtonText || hero.secondaryButtonText) && (
          <Reveal variant="up" index={4}>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            {hero.primaryButtonText && hero.primaryButtonUrl && (
              <Link
                to={hero.primaryButtonUrl}
                className="inline-flex items-center justify-center gap-2 px-9 py-4 text-white text-base font-semibold rounded-full shadow-gold transition-all transform hover:scale-[1.02]"
                style={{ background: 'linear-gradient(90deg, var(--cms-primary, #B98F3E), var(--cms-accent, #B76E79))' }}
              >
                {hero.primaryButtonText} <ArrowRight size={18} />
              </Link>
            )}
            {hero.secondaryButtonText && hero.secondaryButtonUrl && (
              <Link
                to={hero.secondaryButtonUrl}
                className="inline-flex items-center justify-center px-9 py-4 bg-ivory/10 border border-ivory/60 text-ivory text-base font-semibold rounded-full backdrop-blur-sm hover:bg-ivory hover:text-ink transition-all transform hover:scale-[1.02]"
              >
                {hero.secondaryButtonText}
              </Link>
            )}
          </div>
          </Reveal>
        )}
      </div>
    </section>
  );
};

const ServicesSection = ({ section }) => {
  const { services } = useLiveServices();
  if (!services.length) return null;
  return (
    <section className={`py-20 ${sectionClass(section.bg)}`} style={sectionStyle(section.bg)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHead eyebrow={section.eyebrow} title={section.title} subtitle={section.subtitle} />
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {services.map((s, i) => (
            <Reveal key={s.id || s.slug} variant="up" index={i} className="card overflow-hidden group hover:-translate-y-1.5 duration-300 hover:shadow-gold transition-all">
              <div className="h-44 bg-beige overflow-hidden">
                {s.image_url ? (
                  <img src={s.image_url} alt={s.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-rosegold-300"><Flame size={36} /></div>
                )}
              </div>
              <div className="p-6">
                <h3 className="font-playfair text-lg font-semibold text-ink mb-2 group-hover:text-rosegold-600 transition-colors">{s.name}</h3>
                <p className="text-sm text-stone-600 leading-relaxed mb-4 line-clamp-3">{s.short_description || s.description}</p>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-medium text-primary-600">Starting from</span>
                  <span className="font-bold text-ink">{s.price_starting ? money(s.price_starting) : 'Contact us'}</span>
                </div>
                {s.slug && (
                  <Link to={`/services/${s.slug}`} className="block w-full btn-outline text-sm py-2 text-center">View Details</Link>
                )}
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
};

const GallerySection = ({ section }) => {
  const { items } = useLiveGalleryItems();
  const shown = items.filter((i) => i.featured).length >= 3 ? items.filter((i) => i.featured) : items;
  const list = shown.slice(0, 6);
  if (!list.length) return null;
  return (
    <section className={`py-20 ${sectionClass(section.bg)}`} style={sectionStyle(section.bg)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHead eyebrow={section.eyebrow} title={section.title} subtitle={section.subtitle} />
        <div className="grid sm:grid-cols-3 gap-6">
          {list.map((item, i) => (
            <Reveal as="figure" key={item.id} variant="scale" index={i} className="group relative rounded-3xl overflow-hidden gold-frame bg-beige hover:shadow-gold transition-shadow duration-500">
              {item.media_type === 'video' ? (
                <div className="h-72 w-full flex flex-col items-center justify-center bg-[#2E2118] text-ivory">
                  <Play size={40} className="text-champagne-300 mb-2 transition-transform duration-500 group-hover:scale-125" />
                  <span className="text-sm">{item.title}</span>
                </div>
              ) : (
                <img src={item.media_url} alt={item.title || ''} loading="lazy" className="h-72 w-full object-cover transition-transform duration-700 group-hover:scale-110" />
              )}
              {(item.title || item.description) && (
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#2E2118]/85 to-transparent px-5 pb-4 pt-12 text-left translate-y-2 opacity-90 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-500">
                  <span className="font-playfair text-lg italic text-ivory">{item.title}</span>
                  {item.description && <span className="block text-xs text-ivory/80 mt-0.5">{item.description}</span>}
                </figcaption>
              )}
            </Reveal>
          ))}
        </div>
        {section.buttonText && section.buttonUrl && (
          <div className="text-center mt-10">
            <Link to={section.buttonUrl} className="btn-secondary">{section.buttonText}</Link>
          </div>
        )}
      </div>
    </section>
  );
};

const TestimonialsSection = ({ section }) => {
  const { testimonials } = useLiveTestimonials();
  if (!testimonials.length) return null;
  return (
    <section className={`py-20 ${sectionClass(section.bg)}`} style={sectionStyle(section.bg)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHead eyebrow={section.eyebrow} title={section.title} subtitle={section.subtitle} />
        <Reveal variant="up">
          <TestimonialCarousel testimonials={testimonials} />
        </Reveal>
      </div>
    </section>
  );
};

const ContactSection = ({ section }) => {
  const { settings } = usePublishedSettings();
  const c = settings.contact || {};
  const cards = [
    { icon: Phone, title: 'Call Us', value: c.phone, desc: c.hoursNote || '', href: c.phone ? `tel:${c.phone}` : '' },
    { icon: MessageCircle, title: 'WhatsApp', value: c.whatsapp, desc: 'Message us anytime', href: c.whatsapp ? `https://wa.me/${String(c.whatsapp).replace(/[^0-9]/g, '')}` : '' },
    { icon: Mail, title: 'Email Us', value: c.email, desc: 'We respond within 24 hours', href: c.email ? `mailto:${c.email}` : '' },
    { icon: MapPin, title: 'Visit Us', value: c.address, desc: c.city, href: c.mapUrl || '' },
    { icon: Clock, title: 'Business Hours', value: c.hours, desc: c.hoursNote, href: '' },
  ].filter((card) => card.value);
  return (
    <section className={`py-20 ${sectionClass(section.bg)}`} style={sectionStyle(section.bg)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHead eyebrow={section.eyebrow} title={section.title} subtitle={section.subtitle} />
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
          {cards.map((card, i) => {
            const Icon = card.icon;
            const inner = (
              <>
                <div className="w-12 h-12 bg-primary-50 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110">
                  <Icon size={20} className="text-primary-600" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-ink">{card.title}</h4>
                  <p className="text-sm text-stone-600 break-words">{card.value}</p>
                  {card.desc && <p className="text-xs text-gray-400">{card.desc}</p>}
                </div>
              </>
            );
            const classes = 'group flex items-start gap-4 p-6 bg-white rounded-xl border border-champagne-200 hover:border-primary-300 hover:-translate-y-1 hover:shadow-gold transition-all duration-300';
            return card.href ? (
              <Reveal as="a" key={card.title} variant="up" index={i} href={card.href} target={card.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className={classes}>{inner}</Reveal>
            ) : (
              <Reveal key={card.title} variant="up" index={i} className="group flex items-start gap-4 p-6 bg-white rounded-xl border border-champagne-200">{inner}</Reveal>
            );
          })}
        </div>
        {c.mapUrl && (
          <Reveal variant="scale">
            <div className="rounded-3xl overflow-hidden border border-champagne-200 gold-frame">
              <iframe title="Our location on Google Maps" src={c.mapUrl} className="w-full h-80" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
};

const StatsSection = ({ section }) => {
  const { settings } = usePublishedSettings();
  const stats = settings.stats?.length ? settings.stats : [];
  if (!stats.length) return null;
  return (
    <section className={`py-16 ${sectionClass(section.bg)}`} style={sectionStyle(section.bg)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5 text-center">
          {stats.map((stat, i) => (
            <Reveal key={stat.label} variant="up" index={i} className="p-6 bg-[#FFFEFB] rounded-2xl border border-champagne-200/80 shadow-sm hover:shadow-gold hover:-translate-y-1 transition-all duration-300">
              <div className="font-playfair text-3xl md:text-4xl font-semibold text-champagne-600 mb-2">
                <Counter value={stat.value} />
              </div>
              <div className="text-sm text-stone-500 font-medium tracking-wide">{stat.label}</div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
};

const AboutSection = ({ section }) => (
  <section className={`py-20 floral-bg ${sectionClass(section.bg)}`} style={sectionStyle(section.bg)}>
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
        <Reveal variant="left" className="relative">
          <div className="absolute -inset-3 rounded-[2rem] border border-champagne-300/70" aria-hidden="true" />
          {section.image && (
            <ParallaxImage src={section.image} alt="" className="relative rounded-[2rem] shadow-soft h-[420px]" imgClassName="w-full h-full object-cover" />
          )}
          {section.image2 && (
            <img src={section.image2} alt="" loading="lazy" className="hero-float absolute -bottom-8 -right-2 sm:right-8 w-44 h-56 object-cover rounded-2xl border-4 border-ivory shadow-soft hidden sm:block" />
          )}
        </Reveal>
        <Reveal variant="right">
          <div>
          {section.eyebrow && <p className="font-script text-4xl text-rosegold-500 mb-2">{section.eyebrow}</p>}
          {section.title && (
            <h2 className="font-playfair text-3xl md:text-[2.6rem] leading-snug font-semibold text-ink mb-5 text-balance">{section.title}</h2>
          )}
          {section.text && <p className="text-stone-600 leading-relaxed mb-6 whitespace-pre-line">{section.text}</p>}
          {section.points?.length > 0 && (
            <ul className="space-y-3 mb-8">
              {section.points.map((point, i) => (
                <Reveal as="li" key={point} variant="up" index={i} className="flex items-start gap-3 text-stone-700">
                  <CheckCircle2 size={20} className="text-sage-600 mt-0.5 shrink-0" />
                  <span>{point}</span>
                </Reveal>
              ))}
            </ul>
          )}
          {section.buttonText && section.buttonUrl && (
            <Link to={section.buttonUrl} className="btn-secondary">{section.buttonText}</Link>
          )}
          </div>
        </Reveal>
      </div>
    </div>
  </section>
);

const TextSection = ({ section }) => (
  <section className={`py-16 ${sectionClass(section.bg)}`} style={sectionStyle(section.bg)}>
    <Reveal variant="up" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
      {section.eyebrow && <p className="font-script text-4xl text-rosegold-500 mb-1 text-center">{section.eyebrow}</p>}
      {section.title && <h2 className="font-playfair text-3xl font-semibold text-ink mb-5 text-center text-balance">{section.title}</h2>}
      {section.text && section.text.split(/\n\s*\n/).map((para, i) => (
        <Reveal as="p" key={i} variant="up" index={i} className="text-stone-600 leading-relaxed mb-4 whitespace-pre-line">{para}</Reveal>
      ))}
      {section.image && (
        <Reveal variant="scale">
          <img src={section.image} alt="" loading="lazy" className="rounded-3xl w-full max-h-[420px] object-cover shadow-soft my-6 transition-transform duration-700 hover:scale-[1.02]" />
        </Reveal>
      )}
      {section.buttonText && section.buttonUrl && (
        <div className="text-center mt-6"><Link to={section.buttonUrl} className="btn-secondary">{section.buttonText}</Link></div>
      )}
    </Reveal>
  </section>
);

const CtaSection = ({ section }) => (
  <section className="py-20 bg-ivory">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <Reveal variant="scale">
      <div
        className="relative overflow-hidden rounded-[2rem] px-8 py-14 md:p-16 text-center shadow-gold text-white"
        style={{ background: section.bg?.startsWith('#') ? section.bg : 'linear-gradient(135deg, var(--cms-primary, #B98F3E), var(--cms-accent, #B76E79))' }}
      >
        <div className="absolute -top-10 -left-10 h-48 w-48 rounded-full bg-white/15 blur-2xl" aria-hidden="true" />
        <div className="absolute -bottom-12 -right-8 h-56 w-56 rounded-full bg-white/15 blur-2xl" aria-hidden="true" />
        <div className="relative">
          {section.eyebrow && <p className="font-script text-4xl text-blush mb-2">{section.eyebrow}</p>}
          {section.title && <h2 className="font-playfair text-3xl md:text-4xl font-semibold mb-5 text-balance">{section.title}</h2>}
          {section.text && <p className="text-ivory/90 text-lg mb-9 max-w-xl mx-auto leading-relaxed">{section.text}</p>}
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            {section.buttonText && section.buttonUrl && (
              <Link to={section.buttonUrl} className="inline-flex items-center justify-center px-9 py-4 bg-ivory text-rosegold-700 hover:bg-white text-base font-semibold rounded-full shadow-soft transition-all transform hover:scale-[1.02]">
                {section.buttonText}
              </Link>
            )}
            {section.button2Text && section.button2Url && (
              <Link to={section.button2Url} className="inline-flex items-center justify-center px-9 py-4 border border-ivory/70 text-ivory hover:bg-ivory/10 text-base font-semibold rounded-full transition-all transform hover:scale-[1.02]">
                {section.button2Text}
              </Link>
            )}
          </div>
        </div>
      </div>
      </Reveal>
    </div>
  </section>
);

const FeaturesSection = ({ section }) => (
  <section className={`py-20 ${sectionClass(section.bg)}`} style={sectionStyle(section.bg)}>
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <SectionHead eyebrow={section.eyebrow} title={section.title} subtitle={section.subtitle || section.text} />
      {section.points?.length > 0 && (
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {section.points.map((point, i) => (
            <Reveal key={point} variant="up" index={i} className="card p-6 flex items-start gap-3 hover:-translate-y-1 hover:shadow-gold transition-all duration-300">
              <CheckCircle2 size={20} className="text-sage-600 shrink-0 mt-0.5" />
              <p className="text-stone-700 text-sm leading-relaxed">{point}</p>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  </section>
);

const ImageSection = ({ section }) => (
  <section className={`py-16 ${sectionClass(section.bg)}`} style={sectionStyle(section.bg)}>
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
      {section.title && <h2 className="font-playfair text-3xl font-semibold text-ink mb-5">{section.title}</h2>}
      {section.image && (
        <Reveal variant="scale">
          {section.image ? (
            <ParallaxImage src={section.image} alt={section.title || ''} className="rounded-[2rem] shadow-soft gold-frame max-h-[520px]" imgClassName="w-full max-h-[520px] object-cover" />
          ) : null}
        </Reveal>
      )}
      {section.text && <Reveal variant="up"><p className="text-stone-600 leading-relaxed max-w-2xl mx-auto mt-6 whitespace-pre-line">{section.text}</p></Reveal>}
      {section.buttonText && section.buttonUrl && (
        <div className="mt-6"><Link to={section.buttonUrl} className="btn-secondary">{section.buttonText}</Link></div>
      )}
    </div>
  </section>
);

export const CmsSection = ({ section }) => {
  switch (section.type) {
    case 'services': return <ServicesSection section={section} />;
    case 'gallery': return <GallerySection section={section} />;
    case 'testimonials': return <TestimonialsSection section={section} />;
    case 'contact': return <ContactSection section={section} />;
    case 'stats': return <StatsSection section={section} />;
    case 'about': return <AboutSection section={section} />;
    case 'cta': return <CtaSection section={section} />;
    case 'features': return <FeaturesSection section={section} />;
    case 'image': return <ImageSection section={section} />;
    case 'text':
    default: return <TextSection section={section} />;
  }
};

const CmsSections = ({ sections = [] }) => (
  <>
    {sections.filter(Boolean).map((section) => (
      <CmsSection key={section.id || section.title} section={section} />
    ))}
  </>
);

export default CmsSections;
