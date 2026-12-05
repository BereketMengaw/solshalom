// Live catalog: products, gallery and category tile photos, as edited at /admin.
// Pages render straight away from the last copy this browser saw (or the bundled backup in products.js),
// then switch to the live data from Supabase. If Supabase can't be reached, the backup stays.
import { useSyncExternalStore } from "react";
import { products as bundledProducts, categoryTiles } from "./products";
import { gallery } from "./data";
import { SUPABASE_URL, SUPABASE_KEY, photoUrl } from "./supabaseConfig";

const CACHE_KEY = "solshalom-catalog-v1";

const build = ({ products, gallery, covers }, ready) => {
	const list = products.map((p) => ({ ...p, images: (p.images || []).map(photoUrl) }));
	const byId = new Map(list.map((p) => [p.id, p]));
	return {
		ready, // true once the live fetch has finished (or failed)
		products: list,
		gallery: gallery.map((g) => ({ ...g, src: photoUrl(g.src) })),
		cover: (categoryId) => photoUrl(covers[categoryId]),
		getProduct: (id) => byId.get(id),
		productsIn: (categoryId) => list.filter((p) => p.category === categoryId),
	};
};

const bundled = {
	products: bundledProducts,
	gallery: gallery.images,
	covers: Object.fromEntries(categoryTiles.map((t) => [t.id, t.image])),
};

const readCache = () => {
	try {
		const raw = JSON.parse(localStorage.getItem(CACHE_KEY));
		return raw && Array.isArray(raw.products) && raw.products.length ? raw : null;
	} catch (e) {
		return null;
	}
};

let state = build(readCache() || bundled, false);
const listeners = new Set();
const subscribe = (fn) => {
	listeners.add(fn);
	return () => listeners.delete(fn);
};

const get = (path) =>
	fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY } }).then((r) => {
		if (!r.ok) throw new Error(`${path}: ${r.status}`);
		return r.json();
	});

// Fetch the live data (call again after an admin edit to refresh this tab).
export const refreshCatalog = async () => {
	try {
		const [products, galleryRows, coverRows] = await Promise.all([
			get("products?select=id,code,name,category,summary,features,specs,images&published=is.true&order=sort_order,name"),
			get("gallery_images?select=src,alt&order=sort_order,created_at"),
			get("category_covers?select=category_id,image"),
		]);
		const data = {
			products,
			gallery: galleryRows,
			covers: { ...bundled.covers, ...Object.fromEntries(coverRows.map((c) => [c.category_id, c.image])) },
		};
		try {
			localStorage.setItem(CACHE_KEY, JSON.stringify(data));
		} catch (e) {
			/* storage full or private mode */
		}
		state = build(data, true);
	} catch (e) {
		console.warn("Live catalog unavailable, showing the saved copy.", e);
		state = { ...state, ready: true }; // stop waiting; keep what we have
	}
	listeners.forEach((fn) => fn());
};

export const useCatalog = () => useSyncExternalStore(subscribe, () => state);
