// See https://kit.svelte.dev/docs/types#app
declare global {
  namespace App {
    interface Error {
      code?: string;
      message: string;
    }
    interface Locals {
      user?: { id: string; email: string };
    }
    interface PageData {}
    interface PageState {}
    interface Platform {
      env: {
        DB: D1Database;
        BUCKET: R2Bucket;
        GEMINI_API_KEY?: string;
        GEMINI_MODEL?: string;
        EXTRACTOR?: string;
        DAILY_COST_CAP_USD?: string;
      };
      cf: CfProperties;
      ctx: ExecutionContext;
    }
  }
}

export {};
