// One-time copy of the bundled catalog (src/products.js, src/data.js) into Supabase.
// Safe to re-run: rows are upserted, nothing is deleted. Existing photos stay on Vercel (/products/...).
// Usage: node --env-file=.env.supabase.local scripts/seed-supabase.mjs
import fs from "fs";
import os from "os";
import path from "path";

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: KEY } = process.env;
if (!SUPABASE_URL || !KEY) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");

// Load the plain-JS data modules (no JSX) from a temp copy with .mjs imports.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "seed-"));
for (const f of ["products", "data", "company"]) {
	const src = fs
		.readFileSync(new URL(`../src/${f}.js`, import.meta.url), "utf8")
		.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
	fs.writeFileSync(path.join(tmp, `${f}.mjs`), src);
}
const { allProducts, categoryTiles } = await import(path.join(tmp, "products.mjs"));
const { gallery } = await import(path.join(tmp, "data.mjs"));

const rest = async (table, rows, conflict) => {
	const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}${conflict ? `?on_conflict=${conflict}` : ""}`, {
		method: "POST",
		headers: {
			apikey: KEY,
			Authorization: `Bearer ${KEY}`,
			"Content-Type": "application/json",
			Prefer: "resolution=merge-duplicates,return=minimal",
		},
		body: JSON.stringify(rows),
	});
	if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
	console.log(`${table}: ${rows.length} rows`);
};

await rest(
	"products",
	allProducts.map(({ id, code, name, category, summary, features, specs, images, published, sort_order }) => ({
		id, code, name, category, summary, features, specs, images, published, sort_order,
	})),
	"id"
);
await rest("category_covers", categoryTiles.map(({ id, image }) => ({ category_id: id, image })), "category_id");

// Gallery has no natural key: only seed it when empty.
const existing = await fetch(`${SUPABASE_URL}/rest/v1/gallery_images?select=id`, {
	headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
}).then((r) => r.json());
if (existing.length) console.log(`gallery_images: already has ${existing.length} rows, skipped`);
else await rest("gallery_images", gallery.images.map((g, i) => ({ src: g.src, alt: g.alt, sort_order: i * 10 })));

fs.rmSync(tmp, { recursive: true });
