import { supabase } from '../lib/supabase';
import { useState, useEffect } from 'react';
import { Camera, Image, Heart, Share2 } from 'lucide-react';
import { motion } from 'framer-motion';

const Portfolio = () => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      const { data, error } = await supabase
        .from('portfolio')
        .select('*')
        .eq('is_featured', true)
        .order('created_at', { ascending: false });
      if (!error && data) setProjects(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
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
              Our work
            </motion.p>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="font-playfair text-4xl font-bold text-ink mb-4"
            >
              Our Portfolio
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-stone-600"
            >
              Previous events we&apos;ve planned and executed
            </motion.p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {loading
              ? (() => {
                  const placeholders = Array.from({ length: 9 });
                  return placeholders.map((_, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.6, delay: i * 0.05 }}
                      className="card overflow-hidden group animate-pulse"
                    >
                      <div className="h-64 bg-blush relative overflow-hidden">
                        <div className="absolute inset-0 bg-beige animate-pulse" />
                        <div className="absolute inset-0 flex items-center justify-center text-stone-300">
                          <Image size={48} className="animate-pulse" />
                        </div>
                      </div>
                      <div className="p-4">
                        <div className="h-4 bg-stone-200 rounded w-3/4 animate-pulse mb-3" />
                        <div className="h-3 bg-stone-200 rounded w-1/2 animate-pulse" />
                      </div>
                    </motion.div>
                  ));
                })()
              : projects.length > 0 ? projects.map((project) => (
                  <motion.div
                    key={project.id}
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.05 * (project.sort_order || 0) }}
                    className="card overflow-hidden group"

                  >
                    <div className="h-64 bg-blush relative overflow-hidden">
                      <img
                        src={project.image_url || 'https://images.unsplash.com/photo-1519229222308-1c7137991743?w=800&q=80'}
                        alt={project.title}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-6">
                        <h3 className="text-white font-bold text-lg">{project.title}</h3>
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="text-lg font-bold text-ink">{project.title}</h3>
                      <p className="text-sm text-stone-600">{project.event_type}</p>
                      <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
                        <div className="flex items-center gap-2 text-sm text-stone-500">
                          <Camera size={14} /> {project.guest_count || 0} guests
                        </div>
                        <div className="flex gap-2">
                          <button className="p-2 text-gray-400 hover:text-primary-600 transition-colors"><Heart size={18} /></button>
                          <button className="p-2 text-gray-400 hover:text-primary-600 transition-colors"><Share2 size={18} /></button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )) : (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="col-span-full text-center py-20"
                  >
                    <div className="w-16 h-16 bg-blush rounded-full flex items-center justify-center mx-auto mb-4">
                      <Image size={32} className="text-gray-400" />
                    </div>
                    <p className="text-stone-500">No portfolio items available.</p>
                  </motion.div>
                )}
          </div>
        </div>
      </section>
    </motion.div>
  );
};

export default Portfolio;
