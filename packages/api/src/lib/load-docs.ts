/**
 * Documentation Loader
 *
 * Reads the comprehensive system documentation at server startup
 * and provides it as context to the AI chatbot's system prompt.
 */

import { readFileSync, existsSync } from 'fs';
import { resolve, join } from 'path';

let cachedDocs: string | null = null;

/**
 * Load the system documentation from disk.
 * Called once at startup, cached in memory.
 */
function loadDocumentation(): string | null {
  // Try multiple paths (relative to API package and CWD)
  const candidates = [
    resolve(process.cwd(), 'src/data/SYSTEM_PROMPT_DOCS.md'), // API package root
    resolve(process.cwd(), 'packages/api/src/data/SYSTEM_PROMPT_DOCS.md'), // Monorepo root
    resolve(process.cwd(), 'data/SYSTEM_PROMPT_DOCS.md'), // Fallback for compiled dist if run relative
  ];

  for (const filepath of candidates) {
    if (existsSync(filepath)) {
      try {
        const content = readFileSync(filepath, 'utf-8');
        console.log(`[Docs] Loaded system documentation (${(content.length / 1024).toFixed(1)} KB) from ${filepath}`);
        return content;
      } catch (err: any) {
        console.warn(`[Docs] Failed to read ${filepath}:`, err.message);
      }
    }
  }

  console.warn('[Docs] System documentation not found — chatbot will use basic prompt only.');
  return null;
}

/**
 * Get the system documentation content.
 * Lazy-loaded and cached on first call.
 */
export function getSystemDocumentation(): string | null {
  if (cachedDocs === null) {
    cachedDocs = loadDocumentation() ?? '';
  }
  return cachedDocs || null;
}

/**
 * Force-reload the documentation from disk.
 * Useful for development hot-reloading.
 */
export function reloadDocumentation(): void {
  cachedDocs = null;
}
