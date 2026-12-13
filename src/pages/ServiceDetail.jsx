import { useParams, Link, useNavigate } from 'react-router-dom';
import { useLiveServices, usePublishedSettings } from '../lib/cms';
import { money } from '../lib/finance';
import { Phone, MapPin, Clock, CheckCircle } from 'lucide-react';
import { Reveal, useMotionSettings } from '../components/motion/Motion';
import { motion } from 'framer-motion';

const ServiceDetail = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { services, loading } = useLiveServices();
  const { settings } = usePublishedSettings();
  const motionSettings = useMotionSettings();
  const service = services.find((s) => s.slug === slug) || null;

  if (loading && !service) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex h-[60vh] items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
      </motion.div>
    );
  }

  if (!service) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col gap-4 h-[60vh] items-center justify-center"
      >
        <p className="text-stone-600">Service not found.</p>
        <Link to="/services" className="btn-secondary">Back to Services</Link>
      </motion.div>
    );
  }

  const features = Array.isArray(service.features) ? service.features : [];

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
      <section className="relative">
        <div className="h-96 bg-blush flex items-center justify-center relative overflow-hidden">
          {service.image_url && (
            <img
              src={service.image_url}
              alt=""
              className={`absolute inset-0 h-full w-full object-cover ${motionSettings.enabled && motionSettings.heroAnimation === 'zoom-fade' ? 'hero-kenburns' : ''}`}
            />
          )}
          <div className="absolute inset-0 bg-primary-900/80" />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center">
            <Reveal variant="up" className="text-center mx-auto">
              {service.category && (
                <span className="inline-block px-4 py-1.5 bg-accent-500/20 text-accent-400 text-xs font-semibold uppercase rounded-full mb-4">
                  {service.category}
                </span>
              )}
              <h1 className="font-playfair text-4xl md:text-5xl font-bold text-white mb-4">{service.name}</h1>
              <p className="text-primary-200 text-lg">{service.short_description || service.description?.slice(0, 150)}</p>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-3 gap-12">
            <div className="lg:col-span-2">
              <div className="text-stone-600 leading-relaxed max-w-none whitespace-pre-line">
                {service.description}
              </div>
              {features.length > 0 && (
                <div className="mt-12 grid grid-cols-2 gap-6">
                  {features.map((feature, i) => (
                    <Reveal key={feature} variant="up" index={i} className="flex items-start gap-3 p-4 bg-white rounded-xl border border-champagne-200 hover:-translate-y-0.5 hover:shadow-gold transition-all duration-300 group">
                      <div className="w-8 h-8 bg-primary-100 text-primary-600 rounded-lg flex items-center justify-center shrink-0 mt-1">
                        <CheckCircle size={20} />
                      </div>
                      <p className="text-sm text-stone-700 group-hover:text-rosegold-600 transition-colors">{feature}</p>
                    </Reveal>
                  ))}
                </div>
              )}
            </div>
            <div className="lg:col-span-1">
              <div className="sticky top-24">
                <Reveal variant="right" className="card p-6">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-xs font-medium text-primary-600 uppercase">Starting Price</span>
                    <span className="text-2xl font-bold text-ink">{service.price_starting ? money(service.price_starting) : 'Contact us'}</span>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 text-sm">
                      <MapPin size={16} className="text-gray-400" />
                      <span className="text-stone-600">{settings.contact?.city || 'Available for all locations'}</span>
                    </div>
                    <div className="flex items-center gap-3 text-sm">
                      <Clock size={16} className="text-gray-400" />
                      <span className="text-stone-600">Flexible scheduling</span>
                    </div>
                    <div className="flex items-center gap-3 text-sm">
                      <Phone size={16} className="text-gray-400" />
                      <span className="text-stone-600">{settings.contact?.phone ? `Dedicated coordinator · ${settings.contact.phone}` : 'Dedicated coordinator'}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => navigate(`/request-quote?service=${slug}`)}
                    className="w-full mt-6 btn-primary py-3"

                  >
                    Request a Quote
                  </button>
                  <p className="mt-4 text-xs text-stone-500 text-center">
                    Or <Link to="/contact" className="text-primary-600 hover:underline transition-colors">contact us directly</Link>
                  </p>
                </Reveal>
              </div>
            </div>
          </div>
        </div>
      </section>
    </motion.div>
  );
};

export default ServiceDetail;
