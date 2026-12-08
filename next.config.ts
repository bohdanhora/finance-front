import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
    agentRules: false,
    experimental: {
        agentUpgrade: false,
    },
};

export default withNextIntl(nextConfig);
