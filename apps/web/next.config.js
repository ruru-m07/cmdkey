/** @type {import('next').NextConfig} */
const nextConfig = {
  agentRules: false,
  output: "export",
  experimental: {
    agentUpgrade: "latest",
  },
};

export default nextConfig;
