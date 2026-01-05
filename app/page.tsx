import Link from "next/link";
import { ArrowRight, Shield, TrendingUp, Lock } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 selection:bg-blue-500/30">
      {/* 1. Navbar */}
      <nav className="fixed w-full z-50 border-b border-white/10 bg-slate-950/80 backdrop-blur-md">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <div className="text-xl font-bold tracking-tighter">Plether.</div>
          <div className="flex gap-6 text-sm font-medium text-slate-400">
             <Link href="#" className="hover:text-white transition">Docs</Link>
             <Link href="#" className="hover:text-white transition">Security</Link>
             <Link href="https://github.com/Plether-Fi" className="hover:text-white transition">GitHub</Link>
          </div>
          <Link 
            href="https://waitlist.plether.com" 
            className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-full text-sm font-semibold transition"
          >
            Join Alpha
          </Link>
        </div>
      </nav>

      {/* 2. Hero Section */}
      <section className="pt-32 pb-20 px-6 container mx-auto text-center">
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6">
          The On-Chain <br />
          <span className="text-blue-500">Dollar Index</span> Standard
        </h1>
        <p className="text-xl text-slate-400 max-w-2xl mx-auto mb-10">
          Decentralized DXY exposure. <br />
          Zero-fee Flash Loans for institutional hedging.
        </p>
        <div className="flex justify-center gap-4">
          <Link 
            href="https://waitlist.plether.com"
            className="flex items-center gap-2 bg-white text-slate-950 px-8 py-3 rounded-full font-bold hover:bg-slate-200 transition"
          >
            Join Waitlist <ArrowRight size={18} />
          </Link>
          <button className="px-8 py-3 rounded-full font-bold border border-white/10 hover:bg-white/5 transition">
            Read Docs
          </button>
        </div>
      </section>

      {/* 3. Tech Specs Grid */}
      <section className="py-20 bg-slate-900/50">
        <div className="container mx-auto px-6 grid md:grid-cols-3 gap-8">
          <FeatureCard 
            icon={<TrendingUp className="text-blue-400" />}
            title="Synthetic Splitter"
            desc="Mint DXY-BEAR and DXY-BULL pairs from USDC collateral with zero slippage."
          />
          <FeatureCard
            icon={<Shield className="text-blue-400" />}
            title="Deep Liquidity"
            desc="Optimized vaults with fee-free flash loan capabilities."
          />
          <FeatureCard 
            icon={<Lock className="text-blue-400" />}
            title="Oracle Aggregation"
            desc="Chainlink feeds validated by Curve EMA bounds for maximum security."
          />
        </div>
      </section>
    </main>
  );
}

function FeatureCard({ icon, title, desc }: { icon: any, title: string, desc: string }) {
  return (
    <div className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-blue-500/50 transition">
      <div className="mb-4">{icon}</div>
      <h3 className="text-xl font-bold mb-2">{title}</h3>
      <p className="text-slate-400 leading-relaxed">{desc}</p>
    </div>
  );
}
