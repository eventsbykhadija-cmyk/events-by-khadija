import { usePublishedPage, DEFAULT_PAGES, clone } from '../lib/cms';
import CmsSections, { CmsHero } from '../components/cms/CmsSections';
import { motion } from 'framer-motion';

const fallbackData = clone(DEFAULT_PAGES.find((p) => p.slug === 'about')?.draft_data);

const About = () => {
  const { data } = usePublishedPage('about');
  const page = data || fallbackData;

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
      <CmsSections sections={page?.sections} />
    </motion.div>
  );
};

export default About;
