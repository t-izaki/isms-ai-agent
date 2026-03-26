import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** 左カラム下部のチャット入力と重ならないよう開発用インジケーターを右下へ */
  devIndicators: {
    position: "bottom-right",
  },
};

export default nextConfig;
