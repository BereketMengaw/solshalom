import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { categories } from "../products";
import { refreshCatalog } from "../catalog";
import { supabase, explain } from "./supabase";
import { deletePhotos } from "./images";
import PhotoManager from "./PhotoManager";
import { Button, Card, ConfirmDialog, EmptyState, Field, Spinner, inputClass, useToast } from "./ui";

const blank = {
	code: "",
	name: "",
	category: "",
	summary: "",
	features: [],
	specs: [],
	images: [],
	published: true,
};

const SPEC_LABELS = ["Size", "Colour", "Material", "Seats", "Top", "Base", "Weight"];

const slugify = (s) =>
	s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "product";

// Photos a cover tile or the gallery still points at must not be deleted from storage.
const unusedElsewhere = async (paths) => {
	if (!paths.length) return [];
	const [{ data: covers }, { data: gallery }] = await Promise.all([
		supabase.from("category_covers").select("image").in("image", paths),
		supabase.from("gallery_images").select("src").in("src", paths),
	]);
	const used = new Set([...(covers || []).map((c) => c.image), ...(gallery || []).map((g) => g.src)]);
	return paths.filter((p) => !used.has(p));
};

// ── Editable list of features
const FeatureList = ({ value, onChange }) => {
	const refs = useRef([]);
	const [focusIndex, setFocusIndex] = useState(null);

	useEffect(() => {
		if (focusIndex !== null) refs.current[focusIndex]?.focus();
	}, [focusIndex, value.length]);

	const set = (i, text) => onChange(value.map((f, j) => (j === i ? text : f)));
	const insertAfter = (i) => {
		onChange([...value.slice(0, i + 1), "", ...value.slice(i + 1)]);
		setFocusIndex(i + 1);
	};

	return (
		<div className='space-y-2'>
			{value.map((f, i) => (
				<div key={i} className='flex gap-2'>
					<span className='mt-3 w-1.5 h-1.5 rounded-full bg-brand shrink-0' aria-hidden='true' />
					<input
						ref={(el) => (refs.current[i] = el)}
						value={f}
						onChange={(e) => set(i, e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								insertAfter(i);
							}
						}}
						aria-label={`Feature ${i + 1}`}
						placeholder='e.g. Adjustable armrests'
						className={inputClass}
					/>
					<button
						type='button'
						onClick={() => onChange(value.filter((_, j) => j !== i))}
						aria-label={`Remove feature ${i + 1}`}
						className='shrink-0 w-10 rounded border border-line text-ink-soft hover:text-red-600 hover:border-red-300'
					>
						✕
					</button>
				</div>
			))}
			<Button variant='secondary' onClick={() => insertAfter(value.length - 1)}>+ Add feature</Button>
		</div>
	);
};

// ── Editable label / value rows
const SpecList = ({ value, onChange }) => {
	const set = (i, k, text) => onChange(value.map((row, j) => (j === i ? (k === 0 ? [text, row[1]] : [row[0], text]) : row)));
	return (
		<div className='space-y-2'>
			<datalist id='spec-labels'>
				{SPEC_LABELS.map((l) => (
					<option key={l} value={l} />
				))}
			</datalist>
			{value.map(([label, val], i) => (
				<div key={i} className='grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_40px] gap-2'>
					<input
						list='spec-labels'
						value={label}
						onChange={(e) => set(i, 0, e.target.value)}
						aria-label={`Specification ${i + 1} name`}
						placeholder='Size'
						className={inputClass}
					/>
					<input
						value={val}
						onChange={(e) => set(i, 1, e.target.value)}
						aria-label={`Specification ${i + 1} value`}
						placeholder='120 × 60 × 75 cm'
						className={inputClass}
					/>
					<button
						type='button'
						onClick={() => onChange(value.filter((_, j) => j !== i))}
						aria-label={`Remove specification ${i + 1}`}
						className='rounded border border-line text-ink-soft hover:text-red-600 hover:border-red-300'
					>
						✕
					</button>
				</div>
			))}
			<Button variant='secondary' onClick={() => onChange([...value, ["", ""]])}>+ Add specification</Button>
		</div>
	);
};

const ProductForm = () => {
	const { id } = useParams();
	const isNew = !id;
	const navigate = useNavigate();
	const toast = useToast();

	const [form, setForm] = useState(isNew ? blank : null);
	const [original, setOriginal] = useState(isNew ? blank : null);
	const [all, setAll] = useState([]); // every product, for unique ids and "copy details from"
	const [loadError, setLoadError] = useState("");
	const [errors, setErrors] = useState({});
	const [saving, setSaving] = useState(false);
	const [confirm, setConfirm] = useState(null); // "delete" | "discard"
	const [deleting, setDeleting] = useState(false);
	const uploadedNow = useRef([]); // photos uploaded in this visit, removed again if the edit is discarded

	useEffect(() => {
		supabase
			.from("products")
			.select("*")
			.order("sort_order")
			.then(({ data, error }) => {
				if (error) return setLoadError(explain(error));
				setAll(data);
				if (!isNew) {
					const p = data.find((x) => x.id === id);
					if (!p) return setLoadError("This product doesn't exist. It may have been deleted.");
					const f = {
						code: p.code,
						name: p.name,
						category: p.category,
						summary: p.summary,
						features: p.features,
						specs: p.specs,
						images: p.images,
						published: p.published,
					};
					setForm(f);
					setOriginal(f);
				}
			});
	}, [id, isNew]);

	const dirty = useMemo(() => form && original && JSON.stringify(form) !== JSON.stringify(original), [form, original]);

	useEffect(() => {
		if (!dirty) return;
		const warn = (e) => {
			e.preventDefault();
			e.returnValue = "";
		};
		window.addEventListener("beforeunload", warn);
		return () => window.removeEventListener("beforeunload", warn);
	}, [dirty]);

	const set = (key) => (value) => {
		setForm((f) => ({ ...f, [key]: value }));
		setErrors((e) => ({ ...e, [key]: undefined }));
	};

	const copyFrom = (sourceId) => {
		const p = all.find((x) => x.id === sourceId);
		if (!p) return;
		setForm((f) => ({
			...f,
			category: f.category || p.category,
			summary: f.summary || p.summary,
			features: [...p.features],
			specs: p.specs.map((r) => [...r]),
		}));
		toast(`Copied features and specifications from ${p.code}.`);
	};

	const validate = () => {
		const e = {};
		if (!form.code.trim()) e.code = "Enter the model code.";
		if (!form.name.trim()) e.name = "Enter the product name.";
		if (!form.category) e.category = "Choose a category.";
		setErrors(e);
		return !Object.keys(e).length;
	};

	const newId = () => {
		const taken = new Set(all.map((p) => p.id));
		const base = slugify(form.code);
		if (!taken.has(base)) return base;
		const withName = slugify(`${form.code} ${form.name}`);
		if (!taken.has(withName)) return withName;
		let n = 2;
		while (taken.has(`${base}-${n}`)) n++;
		return `${base}-${n}`;
	};

	const save = async (e) => {
		e && e.preventDefault();
		if (!validate()) {
			toast("Some fields need attention.", "error");
			return;
		}
		setSaving(true);
		const row = {
			code: form.code.trim(),
			name: form.name.trim(),
			category: form.category,
			summary: form.summary.trim(),
			features: form.features.map((f) => f.trim()).filter(Boolean),
			specs: form.specs.map(([k, v]) => [k.trim(), v.trim()]).filter(([k, v]) => k && v),
			images: form.images,
			published: form.published,
		};
		let result;
		if (isNew) {
			const maxOrder = all.reduce((m, p) => Math.max(m, p.sort_order), 0);
			result = await supabase.from("products").insert({ ...row, id: newId(), sort_order: maxOrder + 10 }).select().single();
		} else {
			result = await supabase.from("products").update(row).eq("id", id).select().single();
		}
		if (result.error) {
			setSaving(false);
			return toast(explain(result.error), "error");
		}

		// Photos removed in this edit are deleted from storage.
		const removed = original.images.filter((p) => !row.images.includes(p));
		const removedNew = uploadedNow.current.filter((p) => !row.images.includes(p));
		deletePhotos(await unusedElsewhere([...removed, ...removedNew]));
		uploadedNow.current = [];

		await refreshCatalog();
		setSaving(false);
		setOriginal(form);
		toast(`Saved ${row.code}. ${row.published ? "It's live on the website." : "It's hidden from the website."}`);
		navigate("/admin");
	};

	const discard = async () => {
		deletePhotos(uploadedNow.current);
		uploadedNow.current = [];
		setOriginal(form); // so the unload warning doesn't fire
		navigate("/admin");
	};

	const remove = async () => {
		setDeleting(true);
		const { error } = await supabase.from("products").delete().eq("id", id);
		if (error) {
			setDeleting(false);
			setConfirm(null);
			return toast(explain(error), "error");
		}
		deletePhotos(await unusedElsewhere([...new Set([...original.images, ...form.images, ...uploadedNow.current])]));
		await refreshCatalog();
		toast(`Deleted ${original.code}.`);
		navigate("/admin");
	};

	if (loadError)
		return (
			<EmptyState>
				{loadError}{" "}
				<Link to='/admin' className='text-accent underline'>Back to products</Link>
			</EmptyState>
		);
	if (!form)
		return (
			<div className='flex items-center gap-2 text-ink-soft'>
				<Spinner /> Loading…
			</div>
		);

	return (
		<form onSubmit={save} noValidate className='pb-24'>
			<div className='flex flex-wrap items-center gap-3 text-sm text-ink-soft'>
				<button type='button' onClick={() => (dirty ? setConfirm("discard") : navigate("/admin"))} className='hover:text-accent'>
					← Products
				</button>
				{!isNew && original.published && (
					<a href={`/product/${id}`} target='_blank' rel='noreferrer' className='ml-auto text-accent hover:underline'>
						View on website ↗
					</a>
				)}
			</div>
			<h1 className='mt-2 text-3xl sm:text-4xl font-semibold text-ink'>
				{isNew ? "Add a product" : `Edit ${original.code}`}
			</h1>

			<div className='mt-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start'>
				<div className='space-y-6'>
					<Card title='Photos' description='The first photo is the main one. Best results: the product alone on a plain white background. Photos are resized automatically.'>
						<PhotoManager
							value={form.images}
							onChange={set("images")}
							folder='products'
							name={form.code || "product"}
							onUploaded={(p) => uploadedNow.current.push(p)}
						/>
					</Card>

					<Card title='Details'>
						<div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
							<Field label='Model code' required error={errors.code} hint='As on the price list, e.g. Q8 or MT-240.'>
								<input value={form.code} onChange={(e) => set("code")(e.target.value)} className={inputClass} />
							</Field>
							<Field label='Category' required error={errors.category}>
								<select value={form.category} onChange={(e) => set("category")(e.target.value)} className={inputClass}>
									<option value=''>Choose…</option>
									{categories.map((c) => (
										<option key={c.id} value={c.id}>{c.name}</option>
									))}
								</select>
							</Field>
							<div className='sm:col-span-2'>
								<Field label='Product name' required error={errors.name} hint='e.g. Ergonomic Executive Chair'>
									<input value={form.name} onChange={(e) => set("name")(e.target.value)} className={inputClass} />
								</Field>
							</div>
							<div className='sm:col-span-2'>
								<Field label='Short description' hint='One or two sentences shown under the name.'>
									<textarea rows={3} value={form.summary} onChange={(e) => set("summary")(e.target.value)} className={inputClass} />
								</Field>
							</div>
						</div>
					</Card>

					<Card title='Features' description='One feature per line. Press Enter to add the next one.'>
						{isNew && (
							<div className='mb-4'>
								<Field label='Start from a similar product (optional)' hint='Copies its features and specifications; you can edit them after.'>
									<select value='' onChange={(e) => copyFrom(e.target.value)} className={inputClass}>
										<option value=''>Choose a product to copy…</option>
										{categories.map((c) => (
											<optgroup key={c.id} label={c.name}>
												{all
													.filter((p) => p.category === c.id)
													.map((p) => (
														<option key={p.id} value={p.id}>
															{p.code} — {p.name}
														</option>
													))}
											</optgroup>
										))}
									</select>
								</Field>
							</div>
						)}
						<FeatureList value={form.features} onChange={set("features")} />
					</Card>

					<Card title='Specifications' description='Measurements, colours and materials. The model code is added automatically.'>
						<SpecList value={form.specs} onChange={set("specs")} />
					</Card>
				</div>

				<div className='space-y-6 lg:sticky lg:top-36'>
					<Card title='Visibility'>
						<label className='flex items-start gap-3 cursor-pointer'>
							<input
								type='checkbox'
								checked={form.published}
								onChange={(e) => set("published")(e.target.checked)}
								className='mt-1 w-5 h-5 accent-[rgb(var(--c-accent))]'
							/>
							<span>
								<span className='block font-semibold text-ink'>Show on the website</span>
								<span className='block text-xs text-ink-soft'>Untick to hide it without deleting it.</span>
							</span>
						</label>
						{form.published && form.images.length === 0 && (
							<p className='mt-3 rounded bg-amber-50 border border-amber-200 text-amber-800 text-xs p-2'>
								This product has no photo yet. It will show a “Photo on request” placeholder.
							</p>
						)}
					</Card>

					{!isNew && (
						<Card title='Delete'>
							<p className='text-sm text-ink-soft mb-3'>Removes the product and its photos for good.</p>
							<Button variant='danger' onClick={() => setConfirm("delete")}>Delete product</Button>
						</Card>
					)}
				</div>
			</div>

			{/* Save bar stays visible while scrolling */}
			<div className='fixed bottom-0 inset-x-0 z-20 bg-surface/95 backdrop-blur border-t border-line'>
				<div className='max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3'>
					<span className='text-sm text-ink-soft hidden sm:inline'>{dirty ? "You have unsaved changes." : "No changes yet."}</span>
					<Button variant='secondary' className='ml-auto' onClick={() => (dirty ? setConfirm("discard") : navigate("/admin"))}>
						Cancel
					</Button>
					<Button type='submit' busy={saving} disabled={!dirty && !isNew}>
						{isNew ? "Add product" : "Save changes"}
					</Button>
				</div>
			</div>

			<ConfirmDialog
				open={confirm === "delete"}
				title={`Delete ${original.code}?`}
				message='The product and its uploaded photos will be removed from the website. This cannot be undone. To take it down for a while, untick “Show on the website” instead.'
				onConfirm={remove}
				onCancel={() => setConfirm(null)}
				busy={deleting}
			/>
			<ConfirmDialog
				open={confirm === "discard"}
				title='Discard changes?'
				message='Your changes to this product have not been saved.'
				confirmLabel='Discard'
				onConfirm={discard}
				onCancel={() => setConfirm(null)}
			/>
		</form>
	);
};

export default ProductForm;
