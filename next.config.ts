import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // next dev が AGENTS.md を自動生成しないようにする
  agentRules: false,
};

export default nextConfig;
