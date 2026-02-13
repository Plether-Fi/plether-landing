"use client";

import { Github } from "lucide-react";

export default function Header() {
  const scrollToTop = (e: React.MouseEvent) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <nav className="fixed w-full z-50 border-b border-white/10 bg-slate-950/80 backdrop-blur-md">
      <div className="container mx-auto px-6 h-16 flex items-center justify-between">
        <a
          href="#"
          onClick={scrollToTop}
          className="flex items-center gap-2 text-xl font-bold tracking-tighter text-cyber-neon-green cursor-pointer transition hover:drop-shadow-[0_0_12px_#00FF99]"
        >
          <img src="/icon.svg" alt="Plether" className="w-12 h-12" />
          Plether
        </a>
        <div className="flex items-center gap-4">
          <a
            href="https://github.com/Plether-Fi"
            target="_blank"
            rel="noopener noreferrer"
            className="text-cyber-neon-green transition-[filter] duration-300 hover:[filter:drop-shadow(0_0_8px_#00FF99)_drop-shadow(0_0_16px_#00FF99)]"
          >
            <Github size={20} />
          </a>
          <a
            href="https://x.com/plether_fi"
            target="_blank"
            rel="noopener noreferrer"
            className="text-cyber-neon-green transition-[filter] duration-300 hover:[filter:drop-shadow(0_0_8px_#00FF99)_drop-shadow(0_0_16px_#00FF99)]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
          </a>
          <a
            href="https://app.plether.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-white px-4 py-2 text-sm font-semibold transition hover:opacity-80"
            style={{ backgroundColor: "rgb(255, 0, 204)" }}
          >
            Launch App
          </a>
        </div>
      </div>
    </nav>
  );
}
