import type { NextConfig } from "next";
import path from "path";

const config: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: path.join(__dirname, "../..") },
};
export default config;
