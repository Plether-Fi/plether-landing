import { ArrowRight, Shield, TrendingUp, BarChart3, Github } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 selection:bg-blue-500/30">
      {/* 1. Navbar */}
      <nav className="fixed w-full z-50 border-b border-white/10 bg-slate-950/80 backdrop-blur-md">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <div className="text-xl font-bold tracking-tighter">Plether</div>
          <div className="flex items-center gap-4">
            <a
              href="https://github.com/Plether-Fi"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-400 hover:text-white transition"
            >
              <Github size={20} />
            </a>
            <a
              href="https://x.com/plether_fi"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-400 hover:text-white transition"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
            <a
              href="https://stanislaw-te88cxe4.scoreapp.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-full text-sm font-semibold transition"
            >
              Join Waitlist
            </a>
          </div>
        </div>
      </nav>

      {/* 2. Hero Section */}
      <section className="pt-32 pb-20 px-6 container mx-auto text-center">
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6">
          DeFi has no way to trade USD direction.{" "}
          <span className="text-blue-500">Until now.</span>
        </h1>
        <p className="text-xl text-slate-400 max-w-2xl mx-auto mb-10">
          Plether protocol brings synthetic USD exposure on-chain. Go long or short on the dollar with leverage, hedge your currency risk, or earn real yield — all self-custodial.
        </p>
        <a
          href="https://stanislaw-te88cxe4.scoreapp.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-white text-slate-950 px-8 py-3 rounded-full font-bold hover:bg-slate-200 transition"
        >
          Join Waitlist <ArrowRight size={18} />
        </a>
      </section>

      {/* 3. Use Case Cards */}
      <section className="py-20 bg-slate-900/50">
        <div className="container mx-auto px-6 grid md:grid-cols-3 gap-8">
          <FeatureCard
            icon={<TrendingUp className="text-blue-400" />}
            title="Earn Real Yield"
            desc="Provide liquidity to BULL/BEAR pairs with minimal impermanent loss. Earn sustainable yield generated from actual protocol activity — not inflationary token emissions."
          />
          <FeatureCard
            icon={<Shield className="text-blue-400" />}
            title="Protect Your Purchasing Power"
            desc="Shield your portfolio from USD volatility. Whether the dollar strengthens or weakens, Plether lets you hedge your exposure without leaving the chain."
          />
          <FeatureCard
            icon={<BarChart3 className="text-blue-400" />}
            title="Leveraged USD Exposure"
            desc="Take leveraged positions on USD direction with isolated risk. Your position stands alone — no cross-collateral liquidation cascades from other users."
          />
        </div>
      </section>

      {/* 4. Trust Section */}
      <section className="py-12 px-6">
        <p className="text-center text-slate-400 text-sm max-w-xl mx-auto">
          Non-custodial by design. Your positions can always be redeemed — the protocol never holds your funds.
        </p>
      </section>

      {/* 5. CTA Section */}
      <section className="py-16 px-6 text-center">
        <a
          href="https://stanislaw-te88cxe4.scoreapp.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-full font-bold transition"
        >
          Join Waitlist <ArrowRight size={18} />
        </a>
      </section>

      {/* 6. Footer */}
      <footer className="py-8 px-6 border-t border-white/10">
        <div className="container mx-auto flex flex-col md:flex-row items-center justify-center gap-2 md:gap-4 text-sm text-slate-500">
          <span>© 2025 Plether</span>
          <span className="hidden md:inline">·</span>
          <span>0% Protocol Fees</span>
          <span className="hidden md:inline">·</span>
          <a
            href="https://github.com/Plether-Fi"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition"
          >
            GitHub
          </a>
          <span className="hidden md:inline">·</span>
          <a
            href="https://x.com/plether_fi"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition"
          >
            X
          </a>
        </div>
      </footer>
    </main>
  );
}

function FeatureCard({ icon, title, desc }: { icon: React.ReactNode, title: string, desc: string }) {
  return (
    <div className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-blue-500/50 transition">
      <div className="mb-4">{icon}</div>
      <h3 className="text-xl font-bold mb-2">{title}</h3>
      <p className="text-slate-400 leading-relaxed">{desc}</p>
    </div>
  );
}
