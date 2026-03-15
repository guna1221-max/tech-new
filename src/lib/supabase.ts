import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  const missing = [
    !supabaseUrl && 'VITE_SUPABASE_URL',
    !supabaseAnonKey && 'VITE_SUPABASE_ANON_KEY',
  ].filter(Boolean);
  throw new Error(
    `Missing Supabase environment variables: ${missing.join(', ')}. Add them to .env in the project root and restart the dev server.`
  );
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey);
