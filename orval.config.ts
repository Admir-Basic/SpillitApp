/**
 * API client generation (PLAN.md §13.2). Run via `pnpm api:generate`, never edit src/api/generated/ by hand.
 * Spec: API_SPEC_URL if set, otherwise ../spillit-backend/contracts/openapi.json.
 */
import { defineConfig } from 'orval';

const target = process.env.API_SPEC_URL || '../spillit-backend/contracts/openapi.json';
/** The app never calls the admin dashboard API (/v1/admin/*, tags admin-*): keep those hooks/types out of the bundle. */
const input = { target, filters: { mode: 'exclude' as const, tags: [/^admin-/] } };

export default defineConfig({
  spillit: {
    input,
    output: {
      client: 'react-query',
      httpClient: 'fetch',
      mode: 'tags-split',
      target: './src/api/generated/endpoints',
      schemas: './src/api/generated/model',
      clean: true,
      override: {
        mutator: {
          path: './src/api/client.ts',
          name: 'apiFetch',
        },
        // apiFetch returns the parsed body and throws ApiError on non-2xx.
        fetch: {
          includeHttpResponseReturnType: false,
        },
        // Defaults: GET -> useQuery, other methods -> useMutation.
        query: {
          signal: true,
        },
      },
    },
  },
  spillitZod: {
    input,
    output: {
      client: 'zod',
      mode: 'tags-split',
      target: './src/api/generated/zod',
      fileExtension: '.zod.ts',
      clean: true,
    },
  },
});
