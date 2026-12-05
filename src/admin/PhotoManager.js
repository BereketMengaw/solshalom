import React, { useRef, useState } from "react";
import { photoUrl } from "../supabaseConfig";
import { uploadPhoto } from "./images";
import { explain } from "./supabase";
import { Spinner, useToast } from "./ui";

const IconButton = ({ label, onClick, children, disabled, className = "" }) => (
	<button
		type='button'
		onClick={onClick}
		disabled={disabled}
		aria-label={label}
		title={label}
		className={`w-9 h-9 rounded-full bg-surface/95 text-ink shadow flex items-center justify-center text-base hover:text-accent disabled:opacity-30 disabled:cursor-not-allowed ${className}`}
	>
		{children}
	</button>
);

// Upload, order and remove photos. The first photo is the main one shown on product cards.
// `value` is a list of photo paths; uploads happen straight away and `onUploaded` reports the new paths.
const PhotoManager = ({ value, onChange, folder, name, onUploaded, max = 12, single = false }) => {
	const toast = useToast();
	const input = useRef(null);
	const [uploading, setUploading] = useState(0);
	const [dragOver, setDragOver] = useState(false);

	const addFiles = async (fileList) => {
		const files = Array.from(fileList || []).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
		if (!files.length) return;
		const room = single ? 1 : max - value.length;
		if (room <= 0) return toast(`You can add up to ${max} photos.`, "error");
		const batch = files.slice(0, room);
		setUploading((n) => n + batch.length);
		let list = single ? [] : [...value];
		for (const file of batch) {
			try {
				const path = await uploadPhoto(file, folder, name || undefined);
				list = [...list, path];
				onChange(list);
				onUploaded && onUploaded(path);
			} catch (e) {
				toast(explain(e), "error");
			} finally {
				setUploading((n) => n - 1);
			}
		}
	};

	const move = (i, to) => {
		const list = [...value];
		const [item] = list.splice(i, 1);
		list.splice(to, 0, item);
		onChange(list);
	};

	return (
		<div>
			<ul className={`grid gap-3 ${single ? "grid-cols-1 max-w-xs" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"}`}>
				{value.map((path, i) => (
					<li key={path} className='relative aspect-square rounded-md border border-line bg-white overflow-hidden'>
						<img src={photoUrl(path)} alt={`${i + 1} of ${value.length}`} className='w-full h-full object-contain p-2' />
						{!single && i === 0 && (
							<span className='absolute top-2 left-2 rounded-full bg-accent text-white text-[11px] font-semibold px-2 py-0.5'>Main photo</span>
						)}
						<div className='absolute inset-x-0 bottom-0 p-2 flex items-center gap-1.5 bg-gradient-to-t from-black/40 to-transparent'>
							{!single && (
								<>
									<IconButton label='Move left' onClick={() => move(i, i - 1)} disabled={i === 0}>←</IconButton>
									<IconButton label='Move right' onClick={() => move(i, i + 1)} disabled={i === value.length - 1}>→</IconButton>
									{i > 0 && (
										<IconButton label='Make main photo' onClick={() => move(i, 0)}>★</IconButton>
									)}
								</>
							)}
							<IconButton
								label='Remove photo'
								className='ml-auto hover:!text-red-600'
								onClick={() => onChange(value.filter((p) => p !== path))}
							>
								✕
							</IconButton>
						</div>
					</li>
				))}
				{Array.from({ length: uploading }, (_, i) => (
					<li key={`up-${i}`} className='aspect-square rounded-md border border-line bg-card flex flex-col items-center justify-center gap-2 text-sm text-ink-soft'>
						<Spinner className='text-accent' /> Uploading…
					</li>
				))}
				{(single ? value.length === 0 && !uploading : value.length + uploading < max) && (
					<li>
						<button
							type='button'
							onClick={() => input.current.click()}
							onDragOver={(e) => {
								e.preventDefault();
								setDragOver(true);
							}}
							onDragLeave={() => setDragOver(false)}
							onDrop={(e) => {
								e.preventDefault();
								setDragOver(false);
								addFiles(e.dataTransfer.files);
							}}
							className={`w-full aspect-square rounded-md border-2 border-dashed flex flex-col items-center justify-center gap-1 text-center p-3 transition-colors ${
								dragOver ? "border-accent bg-brand-tint" : "border-line hover:border-accent hover:bg-brand-tint"
							}`}
						>
							<span className='text-3xl text-accent leading-none'>+</span>
							<span className='text-sm font-semibold text-ink'>{single ? "Add photo" : "Add photos"}</span>
							<span className='text-xs text-ink-soft'>Tap to choose, or drag here</span>
						</button>
					</li>
				)}
			</ul>
			<input
				ref={input}
				type='file'
				accept='image/*'
				multiple={!single}
				className='hidden'
				onChange={(e) => {
					addFiles(e.target.files);
					e.target.value = "";
				}}
			/>
		</div>
	);
};

export default PhotoManager;
