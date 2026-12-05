import React, { useEffect, useMemo, useRef, useState } from "react";
import { categoryTiles, categories, getCategory } from "../products";
import { photoUrl } from "../supabaseConfig";
import { refreshCatalog } from "../catalog";
import { supabase, explain } from "./supabase";
import { uploadPhoto, deletePhotos } from "./images";
import { Button, EmptyState, Spinner, inputClass, useToast } from "./ui";

// Pick a photo from existing products.
const ProductPhotoPicker = ({ categoryId, onPick, onClose }) => {
	const [products, setProducts] = useState(null);
	const [category, setCategory] = useState(categoryId);
	useEffect(() => {
		supabase
			.from("products")
			.select("id,code,name,category,images")
			.order("sort_order")
			.then(({ data }) => setProducts((data || []).filter((p) => p.images.length)));
	}, []);
	useEffect(() => {
		const onKey = (e) => e.key === "Escape" && onClose();
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [onClose]);

	const photos = useMemo(
		() =>
			(products || [])
				.filter((p) => !category || p.category === category)
				.flatMap((p) => p.images.map((src) => ({ src, label: `${p.code} — ${p.name}` }))),
		[products, category]
	);

	return (
		<div className='fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4' onClick={onClose}>
			<div
				role='dialog'
				aria-modal='true'
				aria-label='Choose a product photo'
				className='w-full sm:max-w-3xl max-h-[85vh] flex flex-col bg-surface rounded-t-md sm:rounded-md shadow-xl'
				onClick={(e) => e.stopPropagation()}
			>
				<div className='p-4 border-b border-line flex items-center gap-3'>
					<h2 className='font-display text-xl font-semibold uppercase'>Choose a photo</h2>
					<select value={category} onChange={(e) => setCategory(e.target.value)} aria-label='Category' className={`${inputClass} ml-auto max-w-[200px]`}>
						<option value=''>All categories</option>
						{categories.map((c) => (
							<option key={c.id} value={c.id}>{c.name}</option>
						))}
					</select>
					<Button variant='ghost' onClick={onClose} aria-label='Close'>✕</Button>
				</div>
				<div className='overflow-y-auto p-4'>
					{!products ? (
						<div className='flex items-center gap-2 text-ink-soft'>
							<Spinner /> Loading…
						</div>
					) : photos.length === 0 ? (
						<EmptyState>No product photos in this category.</EmptyState>
					) : (
						<ul className='grid grid-cols-3 sm:grid-cols-4 gap-3'>
							{photos.map((p) => (
								<li key={p.src}>
									<button
										type='button'
										onClick={() => onPick(p.src)}
										title={p.label}
										className='w-full aspect-square rounded border-2 border-line hover:border-accent bg-white overflow-hidden'
									>
										<img src={photoUrl(p.src)} alt={p.label} loading='lazy' className='w-full h-full object-contain p-1' />
									</button>
								</li>
							))}
						</ul>
					)}
				</div>
			</div>
		</div>
	);
};

// The "Shop by category" tiles on the homepage.
const CoversAdmin = () => {
	const toast = useToast();
	const [covers, setCovers] = useState(null);
	const [error, setError] = useState("");
	const [picking, setPicking] = useState(null);
	const [busyId, setBusyId] = useState(null);
	const fileInput = useRef(null);
	const uploadFor = useRef(null);

	useEffect(() => {
		supabase
			.from("category_covers")
			.select("*")
			.then(({ data, error }) =>
				error ? setError(explain(error)) : setCovers(Object.fromEntries(data.map((c) => [c.category_id, c.image])))
			);
	}, []);

	const setCover = async (categoryId, image) => {
		const old = covers[categoryId];
		setBusyId(categoryId);
		const { error } = await supabase.from("category_covers").upsert({ category_id: categoryId, image, updated_at: new Date().toISOString() });
		setBusyId(null);
		if (error) return toast(explain(error), "error");
		if (old && old !== image && old.startsWith("covers/")) deletePhotos([old]);
		setCovers((c) => ({ ...c, [categoryId]: image }));
		refreshCatalog();
		toast(`${getCategory(categoryId).name} photo updated.`);
	};

	const upload = async (file) => {
		const categoryId = uploadFor.current;
		if (!file || !categoryId) return;
		setBusyId(categoryId);
		try {
			const path = await uploadPhoto(file, "covers", categoryId);
			await setCover(categoryId, path);
		} catch (e) {
			setBusyId(null);
			toast(explain(e), "error");
		}
	};

	if (error) return <EmptyState>{error}</EmptyState>;
	if (!covers)
		return (
			<div className='flex items-center gap-2 text-ink-soft'>
				<Spinner /> Loading…
			</div>
		);

	return (
		<div>
			<h1 className='text-3xl sm:text-4xl font-semibold text-ink'>Category photos</h1>
			<p className='mt-1 text-sm text-ink-soft max-w-xl'>
				The photos on the “Shop by category” tiles on the homepage. Pick one from your products or upload a new one. Changes save straight away.
			</p>

			<ul className='mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'>
				{categoryTiles.map((t) => {
					const image = covers[t.id] || t.image;
					const busy = busyId === t.id;
					return (
						<li key={t.id} className='bg-surface border border-line rounded-md overflow-hidden'>
							<div className='relative aspect-[4/3] bg-white'>
								<img src={photoUrl(image)} alt='' className={`w-full h-full ${t.big ? "object-contain p-4" : "object-cover"}`} />
								{busy && (
									<div className='absolute inset-0 bg-surface/70 flex items-center justify-center'>
										<Spinner className='text-accent' />
									</div>
								)}
								{t.big && (
									<span className='absolute top-2 left-2 rounded-full bg-accent text-white text-[11px] font-semibold px-2 py-0.5'>Large tile</span>
								)}
							</div>
							<div className='p-3'>
								<p className='font-display text-lg font-semibold uppercase tracking-wide text-ink'>{getCategory(t.id).name}</p>
								<p className='text-xs text-ink-soft'>
									{t.big ? "Looks best with a single product on a white background." : "Any clear photo works."}
								</p>
								<div className='mt-3 grid grid-cols-2 gap-2'>
									<Button variant='secondary' onClick={() => setPicking(t.id)} disabled={busy}>From products</Button>
									<Button
										variant='secondary'
										disabled={busy}
										onClick={() => {
											uploadFor.current = t.id;
											fileInput.current.click();
										}}
									>
										Upload new
									</Button>
								</div>
							</div>
						</li>
					);
				})}
			</ul>

			<input
				ref={fileInput}
				type='file'
				accept='image/*'
				className='hidden'
				onChange={(e) => {
					upload(e.target.files[0]);
					e.target.value = "";
				}}
			/>

			{picking && (
				<ProductPhotoPicker
					categoryId={picking}
					onClose={() => setPicking(null)}
					onPick={(src) => {
						const id = picking;
						setPicking(null);
						setCover(id, src);
					}}
				/>
			)}
		</div>
	);
};

export default CoversAdmin;
