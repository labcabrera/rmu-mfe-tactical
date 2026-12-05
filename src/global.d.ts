// Runtime configuration: webpack rewrites `process.env.<KEY>` to window.__RMU_CONFIG__ (see webpack.config.ts).
declare const process: {
  env: Record<string, string | undefined>;
};
