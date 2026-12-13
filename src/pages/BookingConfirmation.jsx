import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, Calendar, MapPin, Phone, Mail, Clock } from 'lucide-react';
import Logo from '../components/Logo';
import { motion } from 'framer-motion';

const BookingConfirmation = () => {
  const location = useLocation();
  const state = location.state || {};
  const inquiryId = state.inquiryId || state.inquiry_id || 'INQ-' + Math.random().toString(36).substr(2, 9).toUpperCase();
  const customerName = state.customer_name || state.customerName || 'Valued Client';
  const eventType = state.event_type || state.eventType || 'Event';
  const eventDate = state.event_date || state.eventDate || 'TBD';
  const eventLocation = state.event_location || state.eventLocation || 'TBD';
  const phone = state.phone_number || state.phone || '';
  const email = state.email_address || state.email || '';

  const pageVariants = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.6 } },
  };

  return (
    <motion.div
      initial="initial"
      animate="animate"
      variants={pageVariants}
      className="min-h-screen bg-ivory"
    >
      <section className="py-24">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <Logo
              width={200}
              tagline="Luxury Event Management"
              showTagline
              animate
            />
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mt-8 text-green-600">
              <CheckCircle2 size={32} />
            </div>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="font-playfair text-4xl font-bold text-ink mb-4"
            >
              Booking Confirmed
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="text-stone-600 mb-2"
            >
              Thank you, {customerName}! Your event inquiry has been received.
            </motion.p>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              className="text-stone-500 text-sm"
            >
              Inquiry ID: <span className="font-mono text-rosegold-600 font-semibold">{inquiryId}</span>
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.5 }}
            className="bg-white rounded-3xl border border-champagne-200 shadow-soft overflow-hidden"
          >
            <div className="p-8">
              <h3 className="font-playfair text-xl font-semibold text-ink mb-6 text-center">Your Event Details</h3>
              <div className="space-y-5">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-blush rounded-xl flex items-center justify-center shrink-0">
                    <Calendar size={18} className="text-rosegold-600" />
                  </div>
                  <div>
                    <p className="text-xs text-stone-400 uppercase tracking-wider font-medium">Event Date</p>
                    <p className="text-ink font-medium">{eventDate}</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-blush rounded-xl flex items-center justify-center shrink-0">
                    <MapPin size={18} className="text-rosegold-600" />
                  </div>
                  <div>
                    <p className="text-xs text-stone-400 uppercase tracking-wider font-medium">Location</p>
                    <p className="text-ink font-medium">{eventLocation}</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-blush rounded-xl flex items-center justify-center shrink-0">
                    <Clock size={18} className="text-rosegold-600" />
                  </div>
                  <div>
                    <p className="text-xs text-stone-400 uppercase tracking-wider font-medium">Event Type</p>
                    <p className="text-ink font-medium">{eventType}</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-blush rounded-xl flex items-center justify-center shrink-0">
                    <Phone size={18} className="text-rosegold-600" />
                  </div>
                  <div>
                    <p className="text-xs text-stone-400 uppercase tracking-wider font-medium">Phone</p>
                    <p className="text-ink font-medium">{phone || 'Not provided'}</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-blush rounded-xl flex items-center justify-center shrink-0">
                    <Mail size={18} className="text-rosegold-600" />
                  </div>
                  <div>
                    <p className="text-xs text-stone-400 uppercase tracking-wider font-medium">Email</p>
                    <p className="text-ink font-medium">{email || 'Not provided'}</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.7 }}
            className="mt-10 text-center"
          >
            <p className="text-stone-500 text-sm mb-6">
              What happens next? Our team will review your inquiry and contact you within 24 hours to finalize the details.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link to="/" className="btn-primary py-3" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                Back to Home
              </Link>
              <Link to="/services" className="btn-outline py-3" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                Explore Services
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.9 }}
            className="mt-12 pt-8 border-t border-champagne-100 text-center"
          >
            <p className="text-xs text-stone-400 uppercase tracking-wider">
              Events by Khadija • Luxury Event Management
            </p>
          </motion.div>
        </div>
      </section>
    </motion.div>
  );
};

export default BookingConfirmation;
