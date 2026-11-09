import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
/** Node's loader preserves explicitly supplied environment values. No credentials are printed. */
export function loadEnvironment() {
  if (existsSync('.env.local')) loadEnvFile('.env.local');
  if (existsSync('.env')) loadEnvFile('.env');
}
