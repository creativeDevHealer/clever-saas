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
};

export default withBundleAnalyzer(nextConfig);
