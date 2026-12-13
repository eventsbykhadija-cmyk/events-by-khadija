import { usePublishedPage, usePublishedSettings, DEFAULT_PAGES, clone } from '../lib/cms';
import { Reveal, Counter } from '../components/motion/Motion';
import CmsSections, { CmsHero } from '../components/cms/CmsSections';
import { motion } from 'framer-motion';

const fallbackData = clone(DEFAULT_PAGES.find((p) => p.slug === 'home')?.draft_data);

const Home = () => {
  const { data } = usePublishedPage('home');
  const { settings } = usePublishedSettings();
  const page = data || fallbackData;
  const stats = settings.stats?.length ? settings.stats : null;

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

      {stats && (
        <section className="py-16 bg-ivory">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5 text-center">
              {stats.map((stat, i) => (
                <Reveal
                  key={stat.label}
                  variant="up"
                  index={i}
                  className="p-6 bg-[#FFFEFB] rounded-2xl border border-champagne-200/80 shadow-sm hover:shadow-gold hover:-translate-y-1 transition-all duration-300 group"
                >
                  <div className="font-playfair text-3xl md:text-4xl font-semibold text-champagne-600 mb-2 group-hover:text-rosegold-600 transition-colors">
                    <Counter value={stat.value} />
                  </div>
                  <div className="text-sm text-stone-500 font-medium tracking-wide">{stat.label}</div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      <CmsSections sections={page?.sections} />
    </motion.div>
  );
};

export default Home;
