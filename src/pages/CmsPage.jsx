import { Link, useParams } from 'react-router-dom';
import { usePublishedPage } from '../lib/cms';
import CmsSections, { CmsHero } from '../components/cms/CmsSections';
import { motion } from 'framer-motion';

/** Public renderer for CMS-managed pages at /page/:slug (published only). */
const CmsPage = () => {
  const { slug } = useParams();
  const { page, data, loading } = usePublishedPage(slug);

  const pageVariants = {
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  };

  if (loading && !page) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex h-[60vh] items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
      </motion.div>
    );
  }

  if (!page || !data) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col items-center justify-center gap-4 py-32 px-4 text-center"
      >
        <p className="font-script text-5xl text-rosegold-500">Page not found</p>
        <p className="text-stone-500 max-w-md">This page is not published yet. Browse our services or contact us and we will be happy to help.</p>
        <Link to="/" className="btn-primary" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
          Back to Home
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial="initial"
      animate="animate"
      variants={pageVariants}
      className="min-h-screen bg-ivory animate-fade-in"
    >
      <CmsHero hero={data.hero} />
      <CmsSections sections={data.sections} />
    </motion.div>
  );
};

export default CmsPage;
