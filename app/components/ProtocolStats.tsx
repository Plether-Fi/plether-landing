"use client";

import { useEffect, useState } from "react";
import { createPublicClient, http, formatUnits, parseAbiItem } from "viem";
import { mainnet } from "viem/chains";
import {
  SPLITTER_ADDRESS,
  CURVE_POOL_ADDRESS,
  USDC_DECIMALS,
  splitterAbi,
  curvePoolAbi,
} from "@/app/lib/contracts";

const USDC_ADDRESS = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";
const POLL_INTERVAL = 60_000;

const client = createPublicClient({
  chain: mainnet,
  transport: http("https://eth-mainnet.g.alchemy.com/v2/7RXotrWbfzbfZZvA4ARaZ"),
});

interface Stats {
  tvl: string;
  collateral: string;
  volume24h: string;
}

function formatUsd(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(2)}K`;
  return `$${value.toFixed(2)}`;
}

async function fetchStats(): Promise<Stats> {
  const systemStatus = await client.readContract({
    address: SPLITTER_ADDRESS,
    abi: splitterAbi,
    functionName: "getSystemStatus",
  });

  const tvl = Number(formatUnits(systemStatus.totalAssets, USDC_DECIMALS));
  const collateral = Number(systemStatus.collateralRatio) / 100;

  const blockNumber = await client.getBlockNumber();
  const fromBlock = blockNumber - BigInt(7200);

  const [coin0, coin1] = await Promise.all([
    client.readContract({
      address: CURVE_POOL_ADDRESS,
      abi: curvePoolAbi,
      functionName: "coins",
      args: [BigInt(0)],
    }),
    client.readContract({
      address: CURVE_POOL_ADDRESS,
      abi: curvePoolAbi,
      functionName: "coins",
      args: [BigInt(1)],
    }),
  ]);

  const usdcIndex =
    coin0.toLowerCase() === USDC_ADDRESS.toLowerCase()
      ? BigInt(0)
      : coin1.toLowerCase() === USDC_ADDRESS.toLowerCase()
        ? BigInt(1)
        : null;

  let volume24h = 0;

  if (usdcIndex !== null) {
    const logs = await client.getLogs({
      address: CURVE_POOL_ADDRESS,
      event: parseAbiItem(
        "event TokenExchange(address indexed buyer, uint256 sold_id, uint256 tokens_sold, uint256 bought_id, uint256 tokens_bought)"
      ),
      fromBlock,
      toBlock: blockNumber,
    });

    for (const log of logs) {
      const { sold_id, tokens_sold, bought_id, tokens_bought } = log.args;
      if (sold_id === usdcIndex) {
        volume24h += Number(formatUnits(tokens_sold!, USDC_DECIMALS));
      } else if (bought_id === usdcIndex) {
        volume24h += Number(formatUnits(tokens_bought!, USDC_DECIMALS));
      }
    }
  }

  return {
    tvl: formatUsd(tvl),
    collateral: `${collateral.toFixed(1)}%`,
    volume24h: formatUsd(volume24h),
  };
}

function StatCard({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="p-6 rounded-2xl bg-white/5 border border-white/10">
      <div className="text-slate-400 text-sm mb-2">{label}</div>
      <div className="text-2xl font-bold">{value}</div>
    </div>
  );
}

export default function ProtocolStats() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const data = await fetchStats();
        if (active) setStats(data);
      } catch {
        // keep previous values on error
      }
    }

    load();
    const id = setInterval(load, POLL_INTERVAL);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="container mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-6">
      <StatCard label="Collateral" value={stats?.collateral ?? "—"} />
      <StatCard label="Total Value Locked" value={stats?.tvl ?? "—"} />
      <StatCard
        label="APY"
        value={
          <div className="space-y-1">
            <div>splDXY-BULL: <span className="text-cyber-neon-green">0%</span></div>
            <div>splDXY-BEAR: <span className="text-cyber-neon-green">0%</span></div>
          </div>
        }
      />
      <StatCard label="24h Volume" value={stats?.volume24h ?? "—"} />
    </div>
  );
}
