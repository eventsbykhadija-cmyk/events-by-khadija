import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Quote, Star } from 'lucide-react';
import { useMotionSettings } from './motion/Motion';

export default function TestimonialCarousel({ testimonials = [] }) {
  const motion = useMotionSettings();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const total = testimonials.length;

  useEffect(() => { setIndex(0); }, [total]);
  useEffect(() => {
    if (paused || !motion.enabled || total <= 1) return undefined;
    const id = setInterval(() => setIndex((i) => (i + 1) % total), 5200);
    return () => clearInterval(id);
  }, [paused, motion.enabled, total]);

  if (!total) return null;
  const go = (dir) => setIndex((i) => (i + dir + total) % total);

  return (
    <div
      className="relative max-w-4xl mx-auto"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Client testimonials"
    >
      <div className="overflow-hidden rounded-[2rem]">
        <div
          className="flex"
          style={{
            transform: `translateX(-${index * 100}%)`,
            transition: motion.enabled ? 'transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
          }}
        >
          {testimonials.map((t) => (
            <article key={t.id} className="min-w-full px-1 py-1" aria-label={`${t.customer_name || 'Client'} testimonial`}>
              <div className="card p-8 md:p-12 text-center gold-frame">
                <div className="mx-auto w-12 h-12 bg-primary-100 text-primary-600 rounded-full flex items-center justify-center mb-6">
                  <Quote size={22} />
                </div>
                <p className="font-playfair text-xl md:text-2xl italic text-stone-700 leading-relaxed mb-7">&ldquo;{t.testimonial_text}&rdquo;</p>
                <div className="flex items-center justify-center gap-3 mb-4">
                  <div className="w-11 h-11 bg-blush rounded-full flex items-center justify-center font-playfair font-semibold text-rosegold-600">
                    {(t.customer_name || '?').charAt(0)}
                  </div>
                  <div className="text-left">
                    <h4 className="text-sm font-bold text-ink">{t.customer_name}</h4>
                    <p className="text-xs text-stone-500">{t.event_type}</p>
                  </div>
                </div>
                <div className="flex justify-center text-yellow-400" aria-label={`Rated ${t.rating || 5} out of 5`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star key={star} size={16} className={Number(t.rating) >= star ? 'fill-yellow-400' : 'text-gray-300'} />
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {total > 1 && (
        <div className="flex items-center justify-center gap-3 mt-7">
          <button
            type="button"
            aria-label="Previous testimonial"
            onClick={() => go(-1)}
            className="h-10 w-10 rounded-full border border-champagne-300 bg-white text-rosegold-600 flex items-center justify-center hover:bg-beige hover:scale-105 active:scale-95 transition-all"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="flex items-center gap-2 px-1">
            {testimonials.map((t, i) => (
              <button
                key={t.id}
                type="button"
                aria-label={`Go to testimonial ${i + 1}`}
                aria-current={i === index}
                onClick={() => setIndex(i)}
                className={`rounded-full transition-all duration-300 ${i === index ? 'w-7 h-2.5 bg-gradient-to-r from-primary-500 to-rosegold-500' : 'w-2.5 h-2.5 bg-champagne-300 hover:bg-champagne-400'}`}
              />
            ))}
          </div>
          <button
            type="button"
            aria-label={paused ? 'Play testimonial auto-play' : 'Pause testimonial auto-play'}
            onClick={() => setPaused((v) => !v)}
            className="h-10 w-10 rounded-full border border-champagne-300 bg-white text-rosegold-600 flex items-center justify-center hover:bg-beige hover:scale-105 active:scale-95 transition-all"
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
          <button
            type="button"
            aria-label="Next testimonial"
            onClick={() => go(1)}
            className="h-10 w-10 rounded-full border border-champagne-300 bg-white text-rosegold-600 flex items-center justify-center hover:bg-beige hover:scale-105 active:scale-95 transition-all"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
