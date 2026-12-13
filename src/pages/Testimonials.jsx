import { useLiveTestimonials } from '../lib/cms';
import { Star, Quote } from 'lucide-react';
import { motion } from 'framer-motion';

const Testimonials = () => {
  const { testimonials, loading } = useLiveTestimonials();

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
              Kind words
            </motion.p>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="font-playfair text-4xl font-bold text-ink mb-4"
            >
              What Our Clients Say
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-stone-600"
            >
              Hear from our happy clients
            </motion.p>
          </div>
          {loading && !testimonials.length ? (
            <div className="flex justify-center py-16"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" /></div>
          ) : testimonials.length > 0 ? (
            <div className="grid md:grid-cols-3 gap-8">
              {testimonials.map((t) => (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.05 * (t.sort_order || 0) }}
                  className="card p-8 group"

                >
                  <div className="w-10 h-10 bg-primary-100 text-primary-600 rounded-lg flex items-center justify-center mb-6 group-hover:bg-primary-200 transition-colors">
                    <Quote size={20} />
                  </div>
                  <p className="text-stone-600 leading-relaxed mb-6 italic group-hover:text-ink transition-colors">&quot;{t.testimonial_text}&quot;</p>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blush rounded-full flex items-center justify-center font-playfair font-semibold text-rosegold-600">
                      {(t.customer_name || '?').charAt(0)}
                    </div>
                    <div className="text-left">
                      <h4 className="text-sm font-bold text-ink">{t.customer_name}</h4>
                      <p className="text-xs text-stone-500">{t.event_type}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex text-yellow-400">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} size={16} className={Number(t.rating) >= star ? 'fill-yellow-400' : 'text-gray-300'} />
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="col-span-full text-center py-20"
            >
              <p className="text-stone-500">No testimonials available yet.</p>
            </motion.div>
          )}
        </div>
      </section>
    </motion.div>
  );
};

export default Testimonials;
