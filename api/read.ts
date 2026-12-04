// Vercel serverless function (Node runtime): POST /api/read reads one costume photo with a vision model.
// The key is env OPENROUTER_API_KEY, set in the Vercel project settings, never in the repo or the browser.
// All logic and guards live in server/read-api.ts (tested in server/read-api.test.ts).
import { createReadApi } from "../server/read-api.js";

const handle = createReadApi({ fetch, env: process.env });

export const GET = handle;
export const POST = handle;
export const OPTIONS = handle;
