import { useState } from 'react';
import { Phone, Mail, MapPin, Clock, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { createRecord } from '../lib/store';
import { usePublishedSettings } from '../lib/cms';
import { motion } from 'framer-motion';

const Contact = () => {
  const { settings } = usePublishedSettings();
  const c = settings.contact || {};
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setSubmitSuccess(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createRecord('contact_messages', { ...formData });
      toast.success('Message sent successfully! We will reply within 24 hours.');
      setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
      setSubmitSuccess(true);
    } catch {
      toast.error('Failed to send message. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const contacts = [
    { icon: Phone, title: 'Call Us', value: c.phone, desc: c.hoursNote || 'Available for inquiries', href: c.phone ? `tel:${c.phone}` : '' },
    { icon: MessageCircle, title: 'WhatsApp', value: c.whatsapp, desc: 'Fastest response', href: c.whatsapp ? `https://wa.me/${String(c.whatsapp).replace(/[^0-9]/g, '')}` : '' },
    { icon: Mail, title: 'Email Us', value: c.email, desc: 'We respond within 24 hours', href: c.email ? `mailto:${c.email}` : '' },
    { icon: MapPin, title: 'Visit Us', value: c.address, desc: c.city, href: c.mapUrl || '' },
    { icon: Clock, title: 'Business Hours', value: c.hours, desc: c.hoursNote, href: '' },
  ].filter((x) => x.value);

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
              Get in touch
            </motion.p>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="font-playfair text-4xl font-bold text-ink mb-4"
            >
              Contact Us
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-stone-600"
            >
              Get in touch for your next event
            </motion.p>
          </div>
          <div className="grid lg:grid-cols-2 gap-12">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-stone-700">Full Name</label>
                  <input
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    className="input-field"
                    placeholder="Your name"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-stone-700">Email</label>
                  <input
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    className="input-field"
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-stone-700">Phone Number</label>
                <input
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  className="input-field"
                  placeholder="+92 300 0000000"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-stone-700">Subject</label>
                <input
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  className="input-field"
                  placeholder="Wedding inquiry"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-stone-700">Message</label>
                <textarea
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  rows={4}
                  className="input-field"
                  placeholder="Tell us about your event..."
                  required
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full btn-primary py-3 disabled:opacity-50"

              >
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>

            <div className="space-y-6">
              {contacts.map((contact) => {
                const Icon = contact.icon;
                const inner = (
                  <>
                    <div className="w-12 h-12 bg-primary-50 rounded-lg flex items-center justify-center shrink-0 group-hover:bg-primary-100 transition-colors">
                      <Icon size={20} className="text-primary-600" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-ink">{contact.title}</h4>
                      <p className="text-sm text-stone-600 break-words">{contact.value}</p>
                      {contact.desc && <p className="text-xs text-gray-400">{contact.desc}</p>}
                    </div>
                  </>
                );
                return contact.href ? (
                  <a key={contact.title} href={contact.href} target={contact.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="flex items-start gap-4 p-6 bg-white rounded-xl border border-champagne-200 hover:border-primary-300 hover:-translate-y-1 hover:shadow-gold transition-all duration-300 group">{inner}</a>
                ) : (
                  <div key={contact.title} className="flex items-start gap-4 p-6 bg-white rounded-xl border border-champagne-200">{inner}</div>
                );
              })}
              {c.mapUrl && (
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: contacts.length * 0.05 }}
                  className="rounded-2xl overflow-hidden border border-champagne-200 gold-frame"
                >
                  <iframe title="Our location on Google Maps" src={c.mapUrl} className="w-full h-64" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </section>
      {submitSuccess && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-6 py-4 rounded-full bg-primary-600 text-white shadow-gold flex items-center gap-3"
          transition={{ duration: 0.3 }}
        >
          <span className="text-sm font-medium">Message sent successfully!</span>
        </motion.div>
      )}
    </motion.div>
  );
};

export default Contact;
