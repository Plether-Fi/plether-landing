export const SPLITTER_ADDRESS = "0x45c1135fab0A0532cC2945f6b0b31eA12B54A2f9" as const;
export const CURVE_POOL_ADDRESS = "0x95D51D6F312DbE66BACC2ed677aD64790f48aa87" as const;

export const USDC_DECIMALS = 6;

export const splitterAbi = [
  {
    name: "getSystemStatus",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [
      {
        name: "status",
        type: "tuple",
        components: [
          { name: "currentPrice", type: "uint256" },
          { name: "capPrice", type: "uint256" },
          { name: "liquidated", type: "bool" },
          { name: "isPaused", type: "bool" },
          { name: "totalAssets", type: "uint256" },
          { name: "totalLiabilities", type: "uint256" },
          { name: "collateralRatio", type: "uint256" },
          { name: "adapterAssets", type: "uint256" },
        ],
      },
    ],
  },
] as const;

export const curvePoolAbi = [
  {
    name: "coins",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "i", type: "uint256" }],
    outputs: [{ name: "", type: "address" }],
  },
] as const;
