import { createConfig, fallback, http, injected } from "wagmi";
import { avalancheFuji } from "viem/chains";

export const wagmiConfig = createConfig({
  chains: [avalancheFuji],
  connectors: [injected()],
  transports: {
    [avalancheFuji.id]: fallback([
      http("https://avalanche-fuji-c-chain-rpc.publicnode.com", {
        batch: true,
        retryCount: 1,
        timeout: 8_000,
      }),
      http("https://avalanche-fuji.drpc.org", {
        batch: true,
        retryCount: 1,
        timeout: 8_000,
      }),
      http("https://api.avax-test.network/ext/bc/C/rpc", {
        batch: true,
        retryCount: 0,
        timeout: 8_000,
      }),
    ]),
  },
  ssr: true,
});
