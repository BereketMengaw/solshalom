import { photos } from "./supabase";

const MAX_SIDE = 1600;
const QUALITY = 0.85;

const decode = async (file) => {
	if (window.createImageBitmap) {
		try {
			return await createImageBitmap(file, { imageOrientation: "from-image" });
		} catch (e) {
			/* fall back to <img> below */
		}
	}
	return new Promise((resolve, reject) => {
		const url = URL.createObjectURL(file);
		const img = new Image();
		img.onload = () => {
			URL.revokeObjectURL(url);
			resolve(img);
		};
		img.onerror = () => {
			URL.revokeObjectURL(url);
			reject(new Error(`"${file.name}" isn't a photo this browser can open. Use a JPG or PNG.`));
		};
		img.src = url;
	});
};

// Shrink a phone photo to at most 1600px on its long side and save it as JPEG (usually 100–300 KB).
export const compressImage = async (file) => {
	const img = await decode(file);
	const w = img.width;
	const h = img.height;
	const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
	const canvas = document.createElement("canvas");
	canvas.width = Math.round(w * scale);
	canvas.height = Math.round(h * scale);
	const ctx = canvas.getContext("2d");
	ctx.fillStyle = "#fff"; // transparent PNGs get a white background
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
	if (img.close) img.close();
	return new Promise((resolve, reject) =>
		canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't process the photo."))), "image/jpeg", QUALITY)
	);
};

const slug = (s) =>
	s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "photo";

// Upload one photo; returns its storage path, e.g. "products/q8-1733500000000-ab12.jpg".
export const uploadPhoto = async (file, folder, name = file.name.replace(/\.[^.]+$/, "")) => {
	const blob = await compressImage(file);
	const path = `${folder}/${slug(name)}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.jpg`;
	const { error } = await photos().upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
	if (error) throw error;
	return path;
};

// Delete uploaded photos. Photos bundled with the site ("/products/...") are left alone.
export const deletePhotos = async (paths) => {
	const stored = paths.filter((p) => p && !p.startsWith("/") && !p.startsWith("http"));
	if (!stored.length) return;
	const { error } = await photos().remove(stored);
	if (error) console.warn("Some photos could not be deleted", error);
};
