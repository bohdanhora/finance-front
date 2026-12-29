import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
    agentRules: false,
    headers: async () => [
        {
            source: "/:path*",
            headers: [
                { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
                { key: "X-Frame-Options", value: "DENY" },
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            ],
        },
    ],
    experimental: {
        agentUpgrade: false,
    },
};

export default withNextIntl(nextConfig);
