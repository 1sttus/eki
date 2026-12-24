import type { NextConfig } from "next";

export default {
  poweredByHeader: false,
  serverExternalPackages: ["pg", "sharp", "onnxruntime-node"],
  // The photo studio carries its model with it, and only the Linux build of the program that runs it.
  outputFileTracingIncludes: { "/app/stores/*/studio/*": ["./models/silueta.onnx", "./node_modules/onnxruntime-node/bin/napi-v6/linux/x64/*"] },
  outputFileTracingExcludes: { "/*": ["./node_modules/onnxruntime-node/bin/napi-v6/{darwin,win32}/**", "./node_modules/onnxruntime-node/bin/napi-v6/linux/arm64/**"] },
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
      ],
    },
  ],
} satisfies NextConfig;
