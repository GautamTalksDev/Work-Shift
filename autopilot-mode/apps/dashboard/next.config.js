/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@autopilot-mode/types", "@autopilot-mode/config", "@autopilot-mode/database"],
};

module.exports = nextConfig;
