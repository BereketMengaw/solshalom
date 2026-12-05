// Supabase project for the live catalog and the admin page.
// The publishable key is meant to be public: database rules decide what it may do (read only, for visitors).
export const SUPABASE_URL = "https://iyfhlezttzieycatmeeq.supabase.co";
export const SUPABASE_KEY = "sb_publishable_C7FVnwwTBFU7i9ZOcYHhiA_K_PFBq58";
export const PHOTO_BUCKET = "photos";

// Photos are either bundled with the site ("/products/x-1.jpg") or uploaded to storage ("products/<id>/<file>.jpg").
export const photoUrl = (path) =>
	!path || path.startsWith("/") || path.startsWith("http")
		? path
		: `${SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;
