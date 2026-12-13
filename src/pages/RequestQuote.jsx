import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { motion } from 'framer-motion';

const serviceOptions = ['Wedding','Birthday','Corporate','Stage Decoration','Catering','Photography','Other'];

const RequestQuote = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    customer_name: '', phone_number: '', whatsapp_number: '', email_address: '',
    event_type: location.state?.service || location.search?.split('service=')[1] || '', required_services: [], event_date: '',
    event_location: '', guest_count: '', estimated_budget: '', additional_requirements: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (type === 'checkbox') {
      setFormData(prev => ({
        ...prev,
        required_services: checked ? [...prev.required_services, value] : prev.required_services.filter(s => s !== value),
      }));
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await supabase.from('inquiries').insert([{
        ...formData,
        status: 'new',
        inquiry_id: 'INQ-' + Math.random().toString(36).substr(2, 9).toUpperCase(),
        created_at: new Date().toISOString(),
      }]);
      navigate('/booking-confirmation', {
        state: {
          inquiryId: 'INQ-' + Math.random().toString(36).substr(2, 9).toUpperCase(),
          customerName: formData.customer_name,
          eventType: formData.event_type,
          eventDate: formData.event_date,
          eventLocation: formData.event_location,
          phone: formData.phone_number,
          email: formData.email_address,
        },
      });
    } catch (_err) {
      alert('Failed to submit inquiry.');
    } finally { setSubmitting(false); }
  };

  const steps = [
    { title: 'Your Details', desc: 'Tell us who you are and how to reach you' },
    { title: 'Event Details', desc: 'What kind of event are you planning?' },
    { title: 'Review & Submit', desc: 'Confirm your details and send your request' },
  ];

  const pageVariants = {
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  };

  const stepFields = [
    ['customer_name', 'phone_number', 'email_address'],
    ['event_type', 'event_date', 'event_location', 'guest_count', 'estimated_budget'],
    ['required_services', 'additional_requirements'],
  ];

  return (
    <motion.div
      initial="initial"
      animate="animate"
      variants={pageVariants}
      className="min-h-screen bg-ivory"
    >
      <section className="py-20">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="font-script text-4xl text-rosegold-500 mb-1"
            >
              Tell us your dream
            </motion.p>
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="font-playfair text-4xl font-bold text-ink mb-4"
            >
              Request a Quote
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-stone-600"
            >
              Tell us about your event
            </motion.p>
          </div>

          {submitSuccess ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-20"
            >
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6 text-green-600">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
              </div>
              <motion.h2
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
                className="font-playfair text-3xl font-bold text-ink mb-4"
              >
                Thank You!
              </motion.h2>
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.3 }}
                className="text-stone-600 mb-8"
              >
                Your inquiry has been submitted successfully. We will get back to you within 24 hours.
              </motion.p>
              <button
                onClick={() => navigate('/')}
                className="btn-primary"

              >
                Back to Home
              </button>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="form-card"
            >
              <div className="w-full flex items-center justify-between mb-6">
                {steps.map((step, i) => (
                  <motion.div
                    key={step.title}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.3, delay: i * 0.1 }}
                    className="flex flex-col items-center gap-2"
                  >
                    <div
                      className={`h-10 w-10 rounded-full flex items-center justify-center font-bold transition-all duration-300 ${
                        currentStep >= i + 1 ? 'bg-primary-600 text-white' : 'bg-champagne-200 text-stone-500'
                      }`}
                    >
                      {i + 1}
                    </div>
                    <p className={`text-xs font-medium ${currentStep >= i + 1 ? 'text-primary-700' : 'text-stone-400'}`}>{step.title}</p>
                    {i < steps.length - 1 && <div className={`h-1 w-8 flex-1 ${currentStep > i + 1 ? 'bg-primary-300' : 'bg-champagne-200'}`} />}
                  </motion.div>
                ))}
              </div>

              <div className="mb-8">
                <h3 className="font-playfair text-xl font-semibold text-ink mb-2">{steps[currentStep - 1].title}</h3>
                <p className="text-stone-500 text-sm">{steps[currentStep - 1].desc}</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {stepFields[currentStep - 1].map((field, idx) => {
                  if (field === 'customer_name') {
                    return (
                      <div key={field} className="space-y-2">
                        <label className="text-sm font-medium text-stone-700">Full Name *</label>
                        <input name="customer_name" value={formData.customer_name} onChange={handleChange} className="input-field" placeholder="John Doe" required />
                      </div>
                    );
                  }
                  if (field === 'phone_number') {
                    return (
                      <div key={field} className="space-y-2">
                        <label className="text-sm font-medium text-stone-700">Phone Number *</label>
                        <input name="phone_number" type="tel" value={formData.phone_number} onChange={handleChange} className="input-field" placeholder="+1 (555) 000-0000" required />
                      </div>
                    );
                  }
                  if (field === 'email_address') {
                    return (
                      <div key={field} className="space-y-2">
                        <label className="text-sm font-medium text-stone-700">Email Address *</label>
                        <input name="email_address" type="email" value={formData.email_address} onChange={handleChange} className="input-field" placeholder="john@example.com" required />
                      </div>
                    );
                  }
                  if (field === 'event_type') {
                    return (
                      <div key={field} className="space-y-2">
                        <label className="text-sm font-medium text-stone-700">Event Type *</label>
                        <select name="event_type" value={formData.event_type} onChange={handleChange} className="input-field" required>
                          <option value="">Select event type</option>
                          {serviceOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                        </select>
                      </div>
                    );
                  }
                  if (field === 'event_date') {
                    return (
                      <div key={field} className="space-y-2">
                        <label className="text-sm font-medium text-stone-700">Event Date</label>
                        <input name="event_date" type="date" value={formData.event_date} onChange={handleChange} className="input-field" />
                      </div>
                    );
                  }
                  if (field === 'event_location') {
                    return (
                      <div key={field} className="space-y-2">
                        <label className="text-sm font-medium text-stone-700">Event Location</label>
                        <input name="event_location" value={formData.event_location} onChange={handleChange} className="input-field" placeholder="Venue or city" />
                      </div>
                    );
                  }
                  if (field === 'guest_count') {
                    return (
                      <div key={field} className="space-y-2">
                        <label className="text-sm font-medium text-stone-700">Guest Count</label>
                        <input name="guest_count" type="number" value={formData.guest_count} onChange={handleChange} className="input-field" placeholder="Number of guests" />
                      </div>
                    );
                  }
                  if (field === 'estimated_budget') {
                    return (
                      <div key={field} className="space-y-2">
                        <label className="text-sm font-medium text-stone-700">Estimated Budget (PKR)</label>
                        <input name="estimated_budget" type="number" value={formData.estimated_budget} onChange={handleChange} className="input-field" placeholder="350000" />
                      </div>
                    );
                  }
                  if (field === 'required_services') {
                    return (
                      <div key={field} className="space-y-3">
                        <label className="text-sm font-medium text-stone-700">Required Services</label>
                        <div className="grid md:grid-cols-2 gap-3">
                          {serviceOptions.map((opt) => (
                            <label key={opt} className="flex items-center gap-2 p-3 rounded-xl border border-champagne-200 hover:border-primary-300 cursor-pointer transition-colors group">
                              <input
                                type="checkbox"
                                name="required_services"
                                value={opt}
                                checked={formData.required_services.includes(opt)}
                                onChange={handleChange}
                                className="accent-primary-600 shrink-0"
                              />
                              {opt}
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  if (field === 'additional_requirements') {
                    return (
                      <div key={field} className="space-y-2">
                        <label className="text-sm font-medium text-stone-700">Additional Requirements</label>
                        <textarea name="additional_requirements" value={formData.additional_requirements} onChange={handleChange} rows={3} className="input-field" placeholder="Any special requests or details..." />
                      </div>
                    );
                  }
                  return null;
                })}

                <div className="flex justify-between">
                  {currentStep > 1 && (
                    <button
                      type="button"
                      onClick={() => setCurrentStep(currentStep - 1)}
                      className="btn-outline px-6 py-2.5"

                    >
                      Previous
                    </button>
                  )}
                  {currentStep < 3 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentStep(currentStep + 1)}
                      className="btn-primary px-6 py-2.5"
                      disabled={currentStep === 1 && (!formData.customer_name || !formData.phone_number || !formData.email_address)}

                    >
                      Next <span className="ml-2">→</span>
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full btn-primary py-3 disabled:opacity-50"

                    >
                      {submitting ? 'Submitting...' : 'Submit Request'}
                    </button>
                  )}
                </div>
              </form>
            </motion.div>
          )}
        </div>
      </section>
    </motion.div>
  );
};

export default RequestQuote;
