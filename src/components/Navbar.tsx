import React from 'react';

export const Navbar: React.FC = () => {
  return (
    <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200 py-3 px-4 shadow-sm">
      <div className="max-w-4xl mx-auto flex items-center justify-center">
        <a href="#" className="inline-block focus:outline-none">
          <img
            src="/logo.png"
            alt="NapZone"
            className="h-12 w-auto object-contain mx-auto transition-transform duration-300 hover:scale-105"
          />
        </a>
      </div>
    </header>
  );
};

export default Navbar;
