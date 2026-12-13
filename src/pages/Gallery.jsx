import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveGalleryItems, useGalleryCategories } from '../lib/cms';
import { Image as ImageIcon, Film, Play, X, ChevronLeft, ChevronRight, Expand } from 'lucide-react';
import { Reveal, useMotionSettings } from '../components/motion/Motion';
import { motion, AnimatePresence } from 'framer-motion';

const Gallery = () => {
  const { items, loading } = useLiveGalleryItems();
  const categories = useGalleryCategories();
  const [tab, setTab] = useState('photos');
  const [category, setCategory] = useState('All');
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const motionSettings = useMotionSettings();

  const categoryNames = useMemo(() => {
    const fromItems = items.map((i) => i.category_name).filter(Boolean);
    const names = [...new Set([...categories.map((c) => c.name), ...fromItems])];
    return ['All', ...names];
  }, [categories, items]);

  const visible = items.filter((item) => {
    const typeOk = tab === 'photos' ? item.media_type !== 'video' : item.media_type === 'video';
    const catOk = category === 'All' || item.category_name === category;
    return typeOk && catOk;
  });

  const photoItems = visible.filter((item) => item.media_type !== 'video');
  const closeLightbox = useCallback(() => setLightboxIndex(null), []);
  const stepLightbox = useCallback((dir) => {
    setLightboxIndex((idx) => (idx === null ? idx : (idx + dir + photoItems.length) % photoItems.length));
  }, [photoItems.length]);

  useEffect(() => {
    if (lightboxIndex === null) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowRight') stepLightbox(1);
      if (e.key === 'ArrowLeft') stepLightbox(-1);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [lightboxIndex, closeLightbox, stepLightbox]);

  const lightboxItem = lightboxIndex !== null ? photoItems[lightboxIndex] : null;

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
          <div className="text-center mb-12">
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="font-script text-4xl text-rosegold-500 mb-1"
            >
              Beautiful moments
            </motion.p>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="font-playfair text-4xl font-bold text-ink mb-4"
            >
              Photo & Video Gallery
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-stone-600"
            >
              Take a look at our previous events
            </motion.p>
          </div>

          <div className="flex flex-wrap gap-4 justify-center mb-6">
            {['photos', 'videos'].map((t) => (
              <motion.button
                key={t}
                onClick={() => setTab(t)}

                className={`px-6 py-2 rounded-lg text-sm font-medium transition-all ${
                  tab === t
                    ? 'bg-primary-600 text-white'
                    : 'bg-white text-stone-600 border border-champagne-200 hover:bg-ivory'
                }`}
              >
                {t === 'photos' ? <ImageIcon size={16} className="mr-2 inline" /> : <Film size={16} className="mr-2 inline" />}
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </motion.button>
            ))}
          </div>

          {categoryNames.length > 2 && (
            <div className="flex flex-wrap gap-2 justify-center mb-12">
              {categoryNames.map((name) => (
                <motion.button
                  key={name}
                  onClick={() => setCategory(name)}

                  className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition-colors ${
                    category === name
                      ? 'bg-rosegold-500 text-white border-rosegold-500'
                      : 'bg-white text-ink border-champagne-300 hover:bg-beige'
                  }`}
                >
                  {name}
                </motion.button>
              ))}
            </div>
          )}

          {loading && !items.length ? (
            <div className="flex justify-center py-16"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" /></div>
          ) : visible.length > 0 ? (
            <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-6">
              {visible.map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.05 * (item.sort_order || 0) }}
                  className="card overflow-hidden group cursor-pointer"

                  onClick={() => {
                    const idx = photoItems.findIndex((p) => p.id === item.id);
                    if (idx >= 0) setLightboxIndex(idx);
                  }}
                >
                  <div className="h-64 bg-blush relative overflow-hidden">
                    {item.media_type === 'video' ? (
                      item.media_url && /\.(mp4|webm|mov)(\?|$)/i.test(item.media_url) ? (
                        <video src={item.media_url} controls preload="metadata" className="w-full h-full object-cover" poster={item.poster_url || undefined} />
                      ) : (
                        <a href={item.media_url} target="_blank" rel="noreferrer" className="w-full h-full flex flex-col items-center justify-center bg-[#2E2118] text-ivory">
                          <Play size={48} className="text-champagne-300 mb-2" />
                          <span className="text-sm px-4 text-center">{item.title || 'Watch video'}</span>
                        </a>
                      )
                    ) : (
                      <img
                        src={item.media_url || 'https://images.unsplash.com/photo-1519229222308-1c7137991743?w=800&q=80'}
                        alt={item.title || ''}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        loading="lazy"
                      />
                    )}
                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Expand size={24} className="text-white" />
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="text-lg font-bold text-ink group-hover:text-rosegold-600 transition-colors">{item.title}</h3>
                    <p className="text-sm text-stone-600">{item.description || item.category_name || item.event_type || ''}</p>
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
              <p className="text-stone-500">No {tab} available{category !== 'All' ? ` in ${category}` : ''} yet.</p>
            </motion.div>
          )}
        </div>
      </section>

      <AnimatePresence>
        {lightboxIndex !== null && lightboxItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4"
            onClick={closeLightbox}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              transition={{ duration: 0.3 }}
              className="relative max-w-[90vw] max-h-[90vh] bg-black rounded-xl overflow-hidden border border-white/10 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={closeLightbox}
                className="absolute -top-4 -right-4 z-10 h-10 w-10 rounded-full bg-white/10 backdrop-blur text-white flex items-center justify-center hover:bg-white/20 transition-colors"
              >
                <X size={20} />
              </button>
              {lightboxItem.media_type === 'video' && /\.(mp4|webm|mov)(\?|$)/i.test(lightboxItem.media_url) ? (
                <video
                  src={lightboxItem.media_url}
                  controls
                  preload="metadata"
                  className="w-full h-full object-cover"
                  poster={lightboxItem.poster_url || undefined}
                />
              ) : (
                <img
                  src={lightboxItem.media_url || 'https://images.unsplash.com/photo-1519229222308-1c7137991743?w=800&q=80'}
                  alt={lightboxItem.title || ''}
                  className="w-full h-full object-contain"
                />
              )}
              <div className="absolute bottom-4 left-4 right-4 p-4 bg-black/60 backdrop-blur rounded-xl">
                <h3 className="text-white font-bold text-lg">{lightboxItem.title}</h3>
                {lightboxItem.description && <p className="text-white/80 text-sm mt-1">{lightboxItem.description}</p>}
              </div>
              <div className="flex justify-between absolute top-1/2 left-0 right-0 -translate-y-1/2 p-6 pointer-events-none">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); stepLightbox(-1); }}
                  className="h-12 w-12 rounded-full bg-white/20 backdrop-blur flex items-center justify-center text-white hover:bg-white/40 transition-colors pointer-events-auto"
                  disabled={lightboxIndex === 0}
                >
                  <ChevronLeft size={24} />
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); stepLightbox(1); }}
                  className="h-12 w-12 rounded-full bg-white/20 backdrop-blur flex items-center justify-center text-white hover:bg-white/40 transition-colors pointer-events-auto"
                  disabled={lightboxIndex === photoItems.length - 1}
                >
                  <ChevronRight size={24} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default Gallery;
