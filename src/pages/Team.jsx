import { supabase } from '../lib/supabase';
import { useState, useEffect } from 'react';
import { Facebook, Twitter, Instagram, Linkedin } from 'lucide-react';
import { motion } from 'framer-motion';

const Team = () => {
  const [team, setTeam] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTeam();
  }, []);

  const fetchTeam = async () => {
    try {
      const { data, error } = await supabase
        .from('staff')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      if (!error && data) setTeam(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const socialIcons = {
    facebook: Facebook,
    twitter: Twitter,
    instagram: Instagram,
    linkedin: Linkedin,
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
              Meet the team
            </motion.p>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="font-playfair text-4xl font-bold text-ink mb-4"
            >
              Our Team
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-stone-600"
            >
              Meet the professionals who make your events special
            </motion.p>
          </div>
          <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-8">
            {loading
              ? (() => {
                  const placeholders = Array.from({ length: 8 });
                  return placeholders.map((_, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.6, delay: i * 0.05 }}
                      className="card text-center p-6 group animate-pulse"
                    >
                      <div className="w-32 h-32 bg-blush rounded-full flex items-center justify-center mx-auto mb-4 overflow-hidden">
                        <div className="w-full h-full bg-stone-200 animate-pulse" />
                      </div>
                      <div className="h-4 bg-stone-200 rounded w-2/3 mx-auto mb-2 animate-pulse" />
                      <div className="h-3 bg-stone-200 rounded w-1/2 mx-auto mb-4 animate-pulse" />
                      <div className="h-10 bg-stone-200 rounded w-full animate-pulse" />
                      <div className="flex justify-center gap-3">
                        {[1, 2, 3].map((j) => (
                          <div key={j} className="w-8 h-8 rounded-full bg-beige animate-pulse" />
                        ))}
                      </div>
                    </motion.div>
                  ));
                })()
              : team.length > 0 ? team.map((member) => (
                  <motion.div
                    key={member.id}
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.05 * (member.sort_order || 0) }}
                    className="card text-center p-6 group"

                  >
                    <div className="w-32 h-32 bg-blush rounded-full flex items-center justify-center mx-auto mb-4 overflow-hidden group-hover:scale-105 transition-transform duration-300">
                      <img
                        src={member.avatar_url || 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + member.full_name}
                        alt={member.full_name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <h3 className="text-lg font-bold text-ink mb-1">{member.full_name}</h3>
                    <p className="text-sm text-primary-600 font-medium mb-4">{member.role || 'Team Member'}</p>
                    <p className="text-xs text-stone-500 mb-6">{member.bio?.slice(0, 100) || 'Event professional dedicated to excellence.'}</p>
                    <div className="flex justify-center gap-3">
                      {['facebook', 'instagram', 'linkedin'].map((social) => {
                        const Icon = socialIcons[social];
                        return (
                          <motion.a
                            key={social}
                            href="#"
                            variants={{
                              rest: { scale: 1, y: 0 },
                              hover: { scale: 1.1, y: -4 },
                              tap: { scale: 0.95 },
                            }}
                            whileHover="hover"
                            whileTap="tap"
                            className="w-8 h-8 rounded-full bg-beige flex items-center justify-center text-stone-500 hover:bg-primary-600 hover:text-white transition-colors"
                          >
                            <Icon size={16} />
                          </motion.a>
                        );
                      })}
                    </div>
                  </motion.div>
                )) : (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="col-span-full text-center py-20"
                  >
                    <p className="text-stone-500">No team members available.</p>
                  </motion.div>
                )}
          </div>
        </div>
      </section>
    </motion.div>
  );
};

export default Team;
