import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  // Turbopack is the default bundler in Next 16; no extra config needed.
  // reactCompiler: true, // opt-in once you've validated your components
};

export default withNextIntl(nextConfig);
