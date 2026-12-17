import type { NextConfig } from "next";

// All data lives in Firebase and is read in the browser, so the app does not
// use Cache Components / Partial Prerendering.
const nextConfig: NextConfig = {};

export default nextConfig;
