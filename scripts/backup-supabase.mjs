// Weekly backup of everything edited at /admin: catalog data as JSON, plus every uploaded photo.
// Usage: node scripts/backup-supabase.mjs <folder>   (needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)
// Restore: re-insert catalog.json rows and re-upload photos/<path> to the "photos" bucket.
import fs from "fs";
import path from "path";

const out = process.argv[2] || "backup";
const { SUPABASE_URL: URL_, SUPABASE_SERVICE_ROLE_KEY: KEY } = process.env;
if (!URL_ || !KEY) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
const headers = { apikey: KEY, Authorization: `Bearer ${KEY}` };

const get = async (q) => {
	const r = await fetch(`${URL_}/rest/v1/${q}`, { headers });
	if (!r.ok) throw new Error(`${q}: ${r.status} ${await r.text()}`);
	return r.json();
};

const catalog = {
	products: await get("products?select=*&order=sort_order,id"),
	gallery_images: await get("gallery_images?select=*&order=sort_order,id"),
	category_covers: await get("category_covers?select=*&order=category_id"),
};
// Leave timestamps out so the file only changes when content changes.
for (const rows of Object.values(catalog)) for (const r of rows) { delete r.updated_at; delete r.created_at; }
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "catalog.json"), JSON.stringify(catalog, null, "\t") + "\n");

// Uploaded photos (bundled /products/... photos are already in the repo).
const paths = new Set(
	[
		...catalog.products.flatMap((p) => p.images),
		...catalog.gallery_images.map((g) => g.src),
		...catalog.category_covers.map((c) => c.image),
	].filter((p) => p && !p.startsWith("/") && !p.startsWith("http"))
);
let fetched = 0;
for (const p of paths) {
	const file = path.join(out, "photos", p);
	if (fs.existsSync(file)) continue; // uploads never change: names are unique
	const r = await fetch(`${URL_}/storage/v1/object/public/photos/${p}`);
	if (!r.ok) {
		console.warn("missing photo", p, r.status);
		continue;
	}
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
	fetched++;
}
console.log(
	`${catalog.products.length} products, ${catalog.gallery_images.length} gallery photos, ` +
		`${catalog.category_covers.length} covers; ${paths.size} uploaded photos (${fetched} new)`
);
