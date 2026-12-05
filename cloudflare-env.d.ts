interface ImportMetaEnv { readonly VITE_STANDALONE: string; }
declare namespace Cloudflare {
  interface Env {
    BUCKET?: R2Bucket;
    DB?: D1Database;
  }
}
