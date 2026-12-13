import { usePublishedPage, useLiveServices, DEFAULT_PAGES, clone } from '../lib/cms';
import { money } from '../lib/finance';
import CmsSections, { CmsHero } from '../components/cms/CmsSections';
import { Reveal } from '../components/motion/Motion';
import { Flame } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

const fallbackData = clone(DEFAULT_PAGES.find((p) => p.slug === 'services')?.draft_data);

const Services = () => {
  const { data } = usePublishedPage('services');
  const { services, loading } = useLiveServices();
  const page = data || fallbackData;
  const otherSections = (page?.sections || []).filter((s) => s.type !== 'services');

  const showGrid = services.length > 0;
  if (loading && !showGrid) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex h-[60vh] items-center justify-center"
      >
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
      </motion.div>
    );
  }

  const pageVariants = {
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  };

  return (
    <motion.div
      initial="initial"
      animate="animate"
      variants={pageVariants}
      className="min-h-screen bg-ivory"
    >
      <CmsHero hero={page?.hero} />
      {showGrid && (
        <section className="py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-6">
              {services.map((service, i) => (
                <Reveal
                  key={service.id}
                  variant="up"
                  index={i}
                  className="card group overflow-hidden hover:-translate-y-1.5 hover:shadow-gold transition-all duration-300"

                >
                  <div className="h-48 bg-beige overflow-hidden">
                    {service.image_url ? (
                      <img
                        src={service.image_url}
                        alt={service.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-rosegold-300"><Flame size={36} /></div>
                    )}
                  </div>
                  <div className="p-6">
                    <h3 className="text-lg font-bold text-ink mb-2 group-hover:text-primary-600 transition-colors">
                      {service.name}
                    </h3>
                    <p className="text-sm text-stone-600 mb-4 line-clamp-2">{service.short_description || service.description}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-primary-600">Starting from</span>
                      <span className="text-lg font-bold text-ink">{service.price_starting ? money(service.price_starting) : 'Contact us'}</span>
                    </div>
                    <Link to={`/services/${service.slug}`} className="mt-4 block w-full btn-outline text-sm py-2 text-center">
                      View Details
                    </Link>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}
      <CmsSections sections={otherSections} />
    </motion.div>
  );
};

export default Services;
