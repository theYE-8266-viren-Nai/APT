import { createBrowserClient } from "@supabase/ssr";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const authConfigured = Boolean(url && key);

export function createClient() {
  return createBrowserClient(url!, key!, { auth: { detectSessionInUrl: false } });
}

// Public reads, comments and flags never need the member's access token.
let guest: SupabaseClient | undefined;
export function publicClient() {
  return guest ??= createSupabaseClient(url!, key!, { accessToken: async () => null });
}
