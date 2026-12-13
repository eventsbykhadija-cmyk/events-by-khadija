import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLivePackages } from '../lib/cms';
import { money, toNum, round2 } from '../lib/finance';
import { Check } from 'lucide-react';
import { Reveal } from '../components/motion/Motion';
import { motion } from 'framer-motion';

const Packages = () => {
  const { packages, loading } = useLivePackages();
  const [selected, setSelected] = useState(null);

  const priceOf = (pkg) => {
    const base = toNum(pkg.price);
    const disc = Math.min(Math.max(toNum(pkg.discount_percent), 0), 100);
    return { base, disc, final: round2(base * (1 - disc / 100)) };
  };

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
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="font-script text-4xl text-rosegold-500 mb-1"
            >
              Celebrate in style
            </motion.p>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="font-playfair text-4xl font-bold text-ink mb-4"
            >
              Event Packages
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-stone-600 max-w-2xl mx-auto"
            >
              Choose the package that fits your event needs. All prices in Pakistani Rupees (PKR).
            </motion.p>
          </div>

          {loading && !packages.length ? (
            <div className="flex justify-center py-16"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" /></div>
          ) : (
            <div className="grid md:grid-cols-3 gap-8 items-stretch">
              {packages.map((pkg, i) => {
                const { base, disc, final } = priceOf(pkg);
                const featured = pkg.featured || pkg.highlight;
                const features = pkg.features?.length ? pkg.features : (pkg.included_services || []);
                return (
                  <Reveal
                    key={pkg.id || pkg.name}
                    variant="up"
                    index={i}
                    className={`card overflow-hidden relative h-full hover:-translate-y-2 hover:shadow-gold transition-all duration-500 ${featured ? 'border-primary-500 bg-primary-50 !shadow-gold md:scale-[1.03]' : ''}`}

                  >
                    {pkg.image_url && (
                      <img
                        src={pkg.image_url}
                        alt={pkg.name}
                        loading="lazy"
                        className="h-44 w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    )}
                    <div className="p-8 relative">
                      {featured && (
                        <div className="absolute -top-0 right-6 bg-primary-600 text-white text-xs font-bold px-4 py-1 rounded-full uppercase tracking-wider">
                          Most Popular
                        </div>
                      )}
                      <h3 className="text-2xl font-bold text-ink mb-2">{pkg.name}</h3>
                      <div className="mb-6">
                        {disc > 0 && <span className="text-lg text-stone-400 line-through mr-2">{money(base)}</span>}
                        <span className="text-4xl font-bold text-ink">{money(final)}</span>
                        <span className="text-stone-500"> /event</span>
                        {disc > 0 && (
                          <span className="ml-2 inline-block bg-rosegold-100 text-rosegold-700 text-xs font-bold px-2 py-1 rounded-full">-{disc}%</span>
                        )}
                      </div>
                      <p className="text-sm text-stone-600 mb-6">{pkg.description}</p>
                      <ul className="space-y-3 mb-8">
                        {features.map((feature) => (
                          <li key={feature} className="flex items-start gap-3 text-sm text-stone-600">
                            <span className="w-4 h-4 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center shrink-0 mt-1">
                              <Check size={11} strokeWidth={3} />
                            </span>
                            {feature}
                          </li>
                        ))}
                      </ul>
                      <Link
                        to={`/request-quote?package=${encodeURIComponent(pkg.name)}`}
                        onClick={() => setSelected(pkg.name)}
                        className={`w-full py-3 rounded-lg font-semibold transition-all duration-300 text-center block active:scale-[0.97] ${
                          featured ? 'bg-primary-600 text-white hover:bg-primary-700 hover:shadow-gold' : 'bg-white text-ink border border-champagne-200 hover:bg-ivory hover:border-champagne-400'
                        }`}

                      >
                        {featured ? `Choose ${pkg.name}` : 'Select Package'}
                      </Link>
                      {selected === pkg.name && (
                        <motion.p
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 10 }}
                          className="text-xs text-sage-700 mt-3 text-center"
                        >
                          Added to your quote request…
                        </motion.p>
                      )}
                    </div>
                  </Reveal>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </motion.div>
  );
};

export default Packages;
