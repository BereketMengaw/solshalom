import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

// ── Toasts: short "Saved" / error messages in the corner
const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export const ToastProvider = ({ children }) => {
	const [toasts, setToasts] = useState([]);
	const show = useCallback((text, type = "success") => {
		const id = Math.random();
		setToasts((t) => [...t, { id, text, type }]);
		setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === "error" ? 7000 : 3000);
	}, []);
	return (
		<ToastContext.Provider value={show}>
			{children}
			<div className='fixed z-50 bottom-4 inset-x-4 sm:left-auto sm:right-6 sm:w-96 flex flex-col gap-2' aria-live='polite'>
				{toasts.map((t) => (
					<div
						key={t.id}
						role={t.type === "error" ? "alert" : "status"}
						className={`rounded-md px-4 py-3 text-sm font-medium shadow-lg ${
							t.type === "error" ? "bg-red-600 text-white" : "bg-ink text-surface"
						}`}
					>
						{t.type === "error" ? "⚠ " : "✓ "}
						{t.text}
					</div>
				))}
			</div>
		</ToastContext.Provider>
	);
};

// ── Buttons
const variants = {
	primary: "bg-accent hover:bg-accent-hover text-white",
	secondary: "border border-line bg-surface text-ink hover:border-accent hover:text-accent",
	danger: "border border-red-300 text-red-600 hover:bg-red-600 hover:text-white hover:border-red-600",
	ghost: "text-ink-soft hover:text-accent",
};
export const Button = ({ variant = "primary", className = "", busy, children, ...props }) => (
	<button
		type='button'
		disabled={busy || props.disabled}
		{...props}
		className={`inline-flex items-center justify-center gap-x-2 rounded px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
	>
		{busy && <Spinner />}
		{children}
	</button>
);

export const Spinner = ({ className = "" }) => (
	<span className={`inline-block w-4 h-4 border-2 border-current border-r-transparent rounded-full animate-spin ${className}`} aria-hidden='true' />
);

// ── Form fields
export const inputClass =
	"w-full rounded border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20";

export const Field = ({ label, hint, error, children, required }) => (
	<label className='block'>
		<span className='block text-sm font-semibold text-ink mb-1.5'>
			{label}
			{required && <span className='text-red-600'> *</span>}
		</span>
		{children}
		{hint && !error && <span className='block mt-1 text-xs text-ink-soft'>{hint}</span>}
		{error && <span className='block mt-1 text-xs text-red-600'>{error}</span>}
	</label>
);

export const Card = ({ title, description, children, className = "" }) => (
	<section className={`bg-surface border border-line rounded-md p-4 sm:p-6 ${className}`}>
		{title && <h2 className='font-display text-xl font-semibold uppercase tracking-wide text-ink'>{title}</h2>}
		{description && <p className='mt-1 text-sm text-ink-soft'>{description}</p>}
		<div className={title ? "mt-4" : ""}>{children}</div>
	</section>
);

// ── Confirm dialog (instead of the browser's confirm box)
export const ConfirmDialog = ({ open, title, message, confirmLabel = "Delete", onConfirm, onCancel, busy }) => {
	useEffect(() => {
		if (!open) return;
		const onKey = (e) => e.key === "Escape" && onCancel();
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [open, onCancel]);
	if (!open) return null;
	return (
		<div className='fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50 p-4' onClick={onCancel}>
			<div
				role='alertdialog'
				aria-modal='true'
				aria-labelledby='confirm-title'
				className='w-full max-w-md rounded-md bg-surface p-6 shadow-xl'
				onClick={(e) => e.stopPropagation()}
			>
				<h2 id='confirm-title' className='font-display text-2xl font-semibold uppercase text-ink'>{title}</h2>
				<p className='mt-2 text-sm text-ink-soft'>{message}</p>
				<div className='mt-6 flex gap-3 justify-end'>
					<Button variant='secondary' onClick={onCancel} disabled={busy}>Cancel</Button>
					<Button className='!bg-red-600 hover:!bg-red-700 text-white' onClick={onConfirm} busy={busy} autoFocus>
						{confirmLabel}
					</Button>
				</div>
			</div>
		</div>
	);
};

export const EmptyState = ({ children }) => (
	<div className='rounded-md border border-dashed border-line p-10 text-center text-sm text-ink-soft'>{children}</div>
);
