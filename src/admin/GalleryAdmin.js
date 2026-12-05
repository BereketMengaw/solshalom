import React, { useEffect, useRef, useState } from "react";
import { photoUrl } from "../supabaseConfig";
import { refreshCatalog } from "../catalog";
import { supabase, explain } from "./supabase";
import { uploadPhoto, deletePhotos } from "./images";
import { Button, ConfirmDialog, EmptyState, Spinner, inputClass, useToast } from "./ui";

// "Inside Sol Shalom" photos on the homepage. Every change saves immediately.
const GalleryAdmin = () => {
	const toast = useToast();
	const input = useRef(null);
	const [rows, setRows] = useState(null);
	const [error, setError] = useState("");
	const [uploading, setUploading] = useState(0);
	const [toDelete, setToDelete] = useState(null);
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		supabase
			.from("gallery_images")
			.select("*")
			.order("sort_order")
			.order("created_at")
			.then(({ data, error }) => (error ? setError(explain(error)) : setRows(data)));
	}, []);

	const upload = async (files) => {
		const list = Array.from(files || []);
		setUploading(list.length);
		let current = rows;
		for (const file of list) {
			try {
				const src = await uploadPhoto(file, "gallery");
				const sort_order = current.reduce((m, r) => Math.max(m, r.sort_order), 0) + 10;
				const { data, error } = await supabase.from("gallery_images").insert({ src, alt: "", sort_order }).select().single();
				if (error) throw error;
				current = [...current, data];
				setRows(current);
			} catch (e) {
				toast(explain(e), "error");
			} finally {
				setUploading((n) => n - 1);
			}
		}
		refreshCatalog();
		if (list.length) toast("Photo added. Write a short caption under it.");
	};

	const saveCaption = async (row, alt) => {
		if (alt === row.alt) return;
		const { error } = await supabase.from("gallery_images").update({ alt }).eq("id", row.id);
		if (error) return toast(explain(error), "error");
		setRows((all) => all.map((r) => (r.id === row.id ? { ...r, alt } : r)));
		refreshCatalog();
		toast("Caption saved.");
	};

	const move = async (i, to) => {
		const list = [...rows];
		const [item] = list.splice(i, 1);
		list.splice(to, 0, item);
		const renumbered = list.map((r, n) => ({ ...r, sort_order: (n + 1) * 10 }));
		setRows(renumbered);
		const { error } = await supabase
			.from("gallery_images")
			.upsert(renumbered.map(({ id, src, alt, sort_order }) => ({ id, src, alt, sort_order })));
		if (error) return toast(explain(error), "error");
		refreshCatalog();
	};

	const remove = async () => {
		setBusy(true);
		const { error } = await supabase.from("gallery_images").delete().eq("id", toDelete.id);
		setBusy(false);
		if (error) return toast(explain(error), "error");
		if (toDelete.src.startsWith("gallery/")) deletePhotos([toDelete.src]);
		setRows((all) => all.filter((r) => r.id !== toDelete.id));
		setToDelete(null);
		refreshCatalog();
		toast("Photo removed from the gallery.");
	};

	if (error) return <EmptyState>{error}</EmptyState>;
	if (!rows)
		return (
			<div className='flex items-center gap-2 text-ink-soft'>
				<Spinner /> Loading…
			</div>
		);

	return (
		<div>
			<div className='flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4'>
				<div>
					<h1 className='text-3xl sm:text-4xl font-semibold text-ink'>Gallery</h1>
					<p className='mt-1 text-sm text-ink-soft max-w-xl'>
						The “Inside Sol Shalom” photos near the bottom of the homepage: showroom, workshop, delivered offices, the team.
						The first photo is shown large. Changes save straight away.
					</p>
				</div>
				<Button onClick={() => input.current.click()} busy={uploading > 0}>+ Add photos</Button>
				<input
					ref={input}
					type='file'
					accept='image/*'
					multiple
					className='hidden'
					onChange={(e) => {
						upload(e.target.files);
						e.target.value = "";
					}}
				/>
			</div>

			{rows.length === 0 && !uploading ? (
				<div className='mt-6'>
					<EmptyState>No gallery photos. The section is hidden on the website until you add one.</EmptyState>
				</div>
			) : (
				<ul className='mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'>
					{rows.map((row, i) => (
						<li key={row.id} className='bg-surface border border-line rounded-md overflow-hidden'>
							<div className='relative aspect-[4/3] bg-card'>
								<img src={photoUrl(row.src)} alt={row.alt} className='w-full h-full object-cover' />
								{i === 0 && (
									<span className='absolute top-2 left-2 rounded-full bg-accent text-white text-[11px] font-semibold px-2 py-0.5'>Shown large</span>
								)}
							</div>
							<div className='p-3 space-y-3'>
								<input
									defaultValue={row.alt}
									onBlur={(e) => saveCaption(row, e.target.value.trim())}
									onKeyDown={(e) => e.key === "Enter" && e.target.blur()}
									placeholder='Caption, e.g. Our showroom at Lex Plaza'
									aria-label={`Caption for photo ${i + 1}`}
									className={`${inputClass} ${row.alt ? "" : "border-amber-300"}`}
								/>
								<div className='flex items-center gap-2'>
									<Button variant='secondary' className='px-3' onClick={() => move(i, i - 1)} disabled={i === 0} aria-label='Move earlier'>
										←
									</Button>
									<Button
										variant='secondary'
										className='px-3'
										onClick={() => move(i, i + 1)}
										disabled={i === rows.length - 1}
										aria-label='Move later'
									>
										→
									</Button>
									<Button variant='danger' className='ml-auto' onClick={() => setToDelete(row)}>Remove</Button>
								</div>
							</div>
						</li>
					))}
					{Array.from({ length: uploading }, (_, i) => (
						<li key={`up-${i}`} className='aspect-[4/3] rounded-md border border-line bg-card flex items-center justify-center gap-2 text-sm text-ink-soft'>
							<Spinner className='text-accent' /> Uploading…
						</li>
					))}
				</ul>
			)}

			<ConfirmDialog
				open={!!toDelete}
				title='Remove this photo?'
				message='It will no longer appear in the homepage gallery.'
				confirmLabel='Remove'
				onConfirm={remove}
				onCancel={() => setToDelete(null)}
				busy={busy}
			/>
		</div>
	);
};

export default GalleryAdmin;
