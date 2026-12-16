declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    CLUBHUB_ADMIN_CODE_SHA256?: string;
  }
}
