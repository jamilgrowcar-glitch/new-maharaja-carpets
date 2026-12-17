import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

/**
 * What pages may load and where they may send data. If someone ever manages to plant a script, it can't load
 * code from, or send customers' details to, another website. Razorpay's payment window is allowed.
 * Next.js needs 'unsafe-inline' for its own small page scripts; 'unsafe-eval' and ws: are only for development.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://checkout.razorpay.com${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https://*.razorpay.com",
  "font-src 'self' data:",
  `connect-src 'self' https://*.razorpay.com${dev ? " ws: wss:" : ""}`,
  "frame-src 'self' blob: https://*.razorpay.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://*.razorpay.com",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // The photo tool (sharp) needs its companion library, which isn't always found by itself when the pages are packed for Vercel.
  // Don't leave folders out with outputFileTracingExcludes here: "./prisma/**" also removed node_modules/@prisma.
  outputFileTracingIncludes: { "/*": ["./node_modules/@img/**/*"] },
  images: {
    formats: ["image/avif", "image/webp"],
    // Only product photo folders may be resized by the image service.
    localPatterns: [
      { pathname: "/demo-photos/**", search: "" },
      { pathname: "/uploads/**", search: "" },
    ],
    // Resized photos change rarely; keep them cached for 30 days.
    minimumCacheTTL: 2592000,
  },
  poweredByHeader: false,
  /** Security headers on every page. */
  async headers() {
    return [
      {
        // Customers' files and the sample pictures set their own, stricter policy; one from here would replace it.
        source: "/((?!quote/[^/]+/file/|media/demo/).*)",
        headers: [{ key: "Content-Security-Policy", value: contentSecurityPolicy }],
      },
      {
        source: "/:path*",
        headers: [
          // Other websites may not show this site inside a frame (stops click-tricking).
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Browsers ignore this on plain http, so it only takes effect on the live https site.
          ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
        ],
      },
    ];
  },
  experimental: {
    serverActions: {
      // Vercel itself stops at 4.5 MB. The forms keep their files under 4 MB (src/lib/upload-limits.ts).
      // Pages without file uploads are held to 1 MB in src/proxy.ts.
      bodySizeLimit: "4.5mb",
    },
  },
};

export default nextConfig;
