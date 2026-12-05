import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { categories, getCategory } from "../products";
import { photoUrl } from "../supabaseConfig";
import { refreshCatalog } from "../catalog";
import { supabase, explain } from "./supabase";
import { EmptyState, Spinner, inputClass, useToast } from "./ui";

const Toggle = ({ checked, onChange, label, busy }) => (
	<button
		type='button'
		role='switch'
		aria-checked={checked}
		aria-label={label}
		disabled={busy}
		onClick={onChange}
		className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${checked ? "bg-accent" : "bg-line"}`}
	>
		<span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-[22px]" : "translate-x-0.5"}`} />
	</button>
);

const ProductList = () => {
	const toast = useToast();
	const [items, setItems] = useState(null);
	const [error, setError] = useState("");
	const [query, setQuery] = useState("");
	const [category, setCategory] = useState("");
	const [status, setStatus] = useState("all");
	const [busyId, setBusyId] = useState(null);

	useEffect(() => {
		supabase
			.from("products")
			.select("id,code,name,category,images,published,updated_at")
			.order("sort_order")
			.order("name")
			.then(({ data, error }) => (error ? setError(explain(error)) : setItems(data)));
	}, []);

	const list = useMemo(() => {
		if (!items) return [];
		const q = query.trim().toLowerCase();
		return items.filter(
			(p) =>
				(!category || p.category === category) &&
				(status === "all" || (status === "shown" ? p.published : !p.published)) &&
				(!q || p.code.toLowerCase().includes(q) || p.name.toLowerCase().includes(q))
		);
	}, [items, query, category, status]);

	const togglePublished = async (p) => {
		setBusyId(p.id);
		const { error } = await supabase.from("products").update({ published: !p.published }).eq("id", p.id);
		setBusyId(null);
		if (error) return toast(explain(error), "error");
		setItems((all) => all.map((x) => (x.id === p.id ? { ...x, published: !p.published } : x)));
		toast(`${p.code} is now ${p.published ? "hidden from" : "shown on"} the website.`);
		refreshCatalog();
	};

	if (error) return <EmptyState>{error}</EmptyState>;
	if (!items)
		return (
			<div className='flex items-center gap-2 text-ink-soft'>
				<Spinner /> Loading products…
			</div>
		);

	const hidden = items.filter((p) => !p.published).length;

	return (
		<div>
			<div className='flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4'>
				<div>
					<h1 className='text-3xl sm:text-4xl font-semibold text-ink'>Products</h1>
					<p className='mt-1 text-sm text-ink-soft'>
						{items.length} products · {items.length - hidden} on the website{hidden ? ` · ${hidden} hidden` : ""}
					</p>
				</div>
				<Link
					to='/admin/products/new'
					className='inline-flex items-center justify-center rounded px-5 py-3 text-sm font-semibold bg-accent hover:bg-accent-hover text-white transition-colors'
				>
					+ Add product
				</Link>
			</div>

			<div className='mt-6 grid grid-cols-1 sm:grid-cols-[1fr_200px_160px] gap-3'>
				<input
					type='search'
					value={query}
					onChange={(e) => setQuery(e.target.value)}
					placeholder='Search model code or name'
					aria-label='Search products'
					className={inputClass}
				/>
				<select value={category} onChange={(e) => setCategory(e.target.value)} aria-label='Category' className={inputClass}>
					<option value=''>All categories</option>
					{categories.map((c) => (
						<option key={c.id} value={c.id}>{c.name}</option>
					))}
				</select>
				<select value={status} onChange={(e) => setStatus(e.target.value)} aria-label='Status' className={inputClass}>
					<option value='all'>Any status</option>
					<option value='shown'>Shown only</option>
					<option value='hidden'>Hidden only</option>
				</select>
			</div>

			{list.length === 0 ? (
				<div className='mt-6'>
					<EmptyState>No products match these filters.</EmptyState>
				</div>
			) : (
				<ul className='mt-6 bg-surface border border-line rounded-md divide-y divide-line'>
					{list.map((p) => (
						<li key={p.id} className='flex items-center gap-3 sm:gap-4 p-3 sm:p-4'>
							<Link to={`/admin/products/${p.id}`} className='flex items-center gap-3 sm:gap-4 flex-1 min-w-0 group'>
								<span className='w-14 h-14 sm:w-16 sm:h-16 shrink-0 rounded bg-white border border-line overflow-hidden flex items-center justify-center'>
									{p.images[0] ? (
										<img src={photoUrl(p.images[0])} alt='' loading='lazy' className='w-full h-full object-contain p-1' />
									) : (
										<span className='text-[10px] text-ink-soft text-center leading-tight'>No photo</span>
									)}
								</span>
								<span className='min-w-0'>
									<span className='block font-display text-sm font-semibold uppercase tracking-wider text-accent'>{p.code}</span>
									<span className='block font-semibold text-ink truncate group-hover:text-accent'>{p.name}</span>
									<span className='block text-xs text-ink-soft'>
										{getCategory(p.category)?.name || p.category} · {p.images.length} photo{p.images.length === 1 ? "" : "s"}
									</span>
								</span>
							</Link>
							<div className='flex flex-col sm:flex-row items-end sm:items-center gap-2 sm:gap-4 shrink-0'>
								<span className='flex items-center gap-2'>
									<span className={`hidden sm:inline text-xs font-medium ${p.published ? "text-accent" : "text-ink-soft"}`}>
										{p.published ? "Shown" : "Hidden"}
									</span>
									<Toggle
										checked={p.published}
										busy={busyId === p.id}
										label={`Show ${p.code} on the website`}
										onChange={() => togglePublished(p)}
									/>
								</span>
								<Link to={`/admin/products/${p.id}`} className='text-sm font-semibold text-accent hover:underline'>Edit</Link>
							</div>
						</li>
					))}
				</ul>
			)}
		</div>
	);
};

export default ProductList;
