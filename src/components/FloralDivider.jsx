const FloralDivider = ({ className = '' }) => (
  <div className={`flex items-center justify-center gap-3 ${className}`} aria-hidden="true">
    <span className="h-px w-16 bg-gradient-to-r from-transparent to-champagne-400 sm:w-24" />
    <svg viewBox="0 0 48 48" className="h-7 w-7 shrink-0">
      <path d="M24 10 C29.5 15.5 29.5 22 24 26 C18.5 22 18.5 15.5 24 10 Z" fill="#F3D4DA" stroke="#B76E79" strokeWidth="1" />
      <path d="M11 24 C16 19 22 19 26 24 C22 29 16 29 11 24 Z" fill="#EFC3CB" stroke="#B76E79" strokeWidth="1" />
      <path d="M37 24 C32 19 26 19 22 24 C26 29 32 29 37 24 Z" fill="#EFC3CB" stroke="#B76E79" strokeWidth="1" />
      <path d="M24.5 35 C30 35 34.5 32.5 37 27.5 C31.5 27.5 27 30 24.5 35 Z" fill="#B3C4A3" stroke="#71855F" strokeWidth="0.9" />
      <circle cx="24" cy="23.5" r="3.2" fill="#B76E79" />
    </svg>
    <span className="h-px w-16 bg-gradient-to-l from-transparent to-champagne-400 sm:w-24" />
  </div>
);

export default FloralDivider;
