/**
 * System Prompt Documentation Loader
 *
 * Reads the system documentation from `resources/system_prompt_docs.md`
 * and provides it as context to the AI chatbot's system prompt.
 *
 * Resolution order:
 *   1. process.env.SYSTEM_DOC_PATH  (explicit override)
 *   2. <cwd>/resources/system_prompt_docs.md  (API package root — local dev)
 *   3. <cwd>/packages/api/resources/system_prompt_docs.md  (monorepo root)
 */

import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

let cached: string | null = null;

/**
 * Load and return the system prompt documentation.
 * Result is cached after the first successful read.
 */
export function loadSystemPrompt(): string | null {
  if (cached !== null) return cached || null;

  const envPath = process.env.SYSTEM_DOC_PATH;

  const candidates: string[] = envPath
    ? [envPath]
    : [
        join(process.cwd(), 'resources', 'system_prompt_docs.md'),
        join(process.cwd(), 'packages', 'api', 'resources', 'system_prompt_docs.md'),
      ];

  for (const filepath of candidates) {
    if (existsSync(filepath)) {
      try {
        const content = readFileSync(filepath, 'utf-8');
        console.log(
          `[Docs] Loaded system documentation (${(content.length / 1024).toFixed(1)} KB) from ${filepath}`,
        );
        cached = content;
        return content;
      } catch (err: any) {
        console.warn(`[Docs] Failed to read ${filepath}:`, err.message);
      }
    }
  }

  console.warn('[Docs] System documentation not found — chatbot will use basic prompt only.');
  cached = '';
  return null;
}

/**
 * Force-reload the documentation from disk.
 * Useful for development hot-reloading.
 */
export function reloadDocumentation(): void {
  cached = null;
}
