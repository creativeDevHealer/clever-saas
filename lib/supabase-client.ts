// Re-export the SSR-aware browser client so that auth sessions are shared with
// the server and realtime/storage calls from the client authenticate with the
// signed-in user's JWT.
import { createSupabaseBrowserClient } from "./supabase/browser";

export function getSupabaseClient() {
  return createSupabaseBrowserClient();
}
