import type { NextConfig } from "next";
import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const nextConfig: NextConfig = {
  reactCompiler: true,
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "iconsax-react",
      "@supabase/supabase-js",
      "sonner",
      "formik",
      "yup",
      "emoji-picker-react",
      "react-easy-crop",
    ],
  },
  serverExternalPackages: ["@prisma/client", "prisma"],
  // Allow Stripe Elements (loaded inside js.stripe.com iframe) to fetch
  // our Discovery FS font files so the Payment Element matches the rest
  // of the app's typography. Cross-origin font requests fail without
  // this header. Cached aggressively because the .ttf URLs are
  // content-stable.
  async headers() {
    return [
      {
        source: "/fonts/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
