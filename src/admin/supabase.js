import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_KEY, PHOTO_BUCKET } from "../supabaseConfig";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
	auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export const photos = () => supabase.storage.from(PHOTO_BUCKET);

// Turn a Supabase error into a sentence the admin can act on.
export const explain = (error) => {
	if (!error) return "";
	const msg = error.message || String(error);
	if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return "No connection. Check the internet and try again.";
	if (/JWT|expired|not authorized|row-level security/i.test(msg)) return "Your login has expired. Sign out and sign in again.";
	if (/duplicate key/i.test(msg)) return "A product with this ID already exists.";
	return msg;
};
