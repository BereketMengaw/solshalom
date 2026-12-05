import React, { useEffect, useState } from "react";
import { NavLink, Navigate, Route, Routes, Link } from "react-router-dom";
import { supabase } from "./supabase";
import { ToastProvider, Spinner, Button } from "./ui";
import Login, { SetPassword } from "./Login";
import ProductList from "./ProductList";
import ProductForm from "./ProductForm";
import GalleryAdmin from "./GalleryAdmin";
import CoversAdmin from "./CoversAdmin";
import Account from "./Account";
import ThemeToggle from "../components/ThemeToggle";
import Mark from "../assets/brand/mark.png";

// Keep search engines out of the admin pages.
const useNoIndex = () => {
	useEffect(() => {
		const meta = document.createElement("meta");
		meta.name = "robots";
		meta.content = "noindex, nofollow";
		document.head.appendChild(meta);
		const title = document.title;
		document.title = "Admin | Sol Shalom";
		return () => {
			meta.remove();
			document.title = title;
		};
	}, []);
};

const tabs = [
	{ to: "/admin", label: "Products", end: true },
	{ to: "/admin/gallery", label: "Gallery" },
	{ to: "/admin/categories", label: "Category photos" },
];

const Shell = ({ session, children }) => (
	<div className='min-h-screen bg-card'>
		<header className='sticky top-0 z-30 bg-surface border-b border-line'>
			<div className='max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-4'>
				<Link to='/admin' className='flex items-center gap-x-2 shrink-0'>
					<img src={Mark} alt='' className='w-8 h-8' />
					<span className='font-display text-lg font-semibold uppercase tracking-wider text-brand'>
						Sol Shalom <span className='text-ink-soft font-medium'>Admin</span>
					</span>
				</Link>
				<div className='ml-auto flex items-center gap-2'>
					<a href='/' target='_blank' rel='noreferrer' className='hidden sm:inline text-sm text-ink-soft hover:text-accent'>
						View website ↗
					</a>
					<ThemeToggle />
					<NavLink
						to='/admin/account'
						title={session.user.email}
						className={({ isActive }) =>
							`text-sm rounded px-3 py-2 border ${isActive ? "border-accent text-accent" : "border-line text-ink hover:text-accent"}`
						}
					>
						Account
					</NavLink>
				</div>
			</div>
			<nav className='max-w-6xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto scrollbar-none' aria-label='Admin sections'>
				{tabs.map((t) => (
					<NavLink
						key={t.to}
						to={t.to}
						end={t.end}
						className={({ isActive }) =>
							`whitespace-nowrap px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
								isActive ? "border-accent text-accent" : "border-transparent text-ink-soft hover:text-ink"
							}`
						}
					>
						{t.label}
					</NavLink>
				))}
			</nav>
		</header>
		<main className='max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8'>{children}</main>
	</div>
);

const Admin = () => {
	useNoIndex();
	const [session, setSession] = useState(undefined); // undefined = still checking
	const [isAdmin, setIsAdmin] = useState(null);
	const [recovering, setRecovering] = useState(false);

	useEffect(() => {
		supabase.auth.getSession().then(({ data }) => setSession(data.session));
		const { data } = supabase.auth.onAuthStateChange((event, s) => {
			if (event === "PASSWORD_RECOVERY") setRecovering(true);
			setSession(s);
		});
		return () => data.subscription.unsubscribe();
	}, []);

	// Only accounts listed in the admins table may edit.
	useEffect(() => {
		if (!session) return setIsAdmin(null);
		supabase
			.from("admins")
			.select("user_id")
			.eq("user_id", session.user.id)
			.maybeSingle()
			.then(({ data }) => setIsAdmin(!!data));
	}, [session]);

	let content;
	if (session === undefined || (session && isAdmin === null)) {
		content = (
			<div className='min-h-screen flex items-center justify-center text-ink-soft gap-2'>
				<Spinner /> Loading…
			</div>
		);
	} else if (!session) {
		content = <Login />;
	} else if (recovering) {
		content = <SetPassword onDone={() => setRecovering(false)} />;
	} else if (!isAdmin) {
		content = (
			<div className='min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center'>
				<p className='text-ink'>The account {session.user.email} is not an admin.</p>
				<Button variant='secondary' onClick={() => supabase.auth.signOut()}>Sign out</Button>
			</div>
		);
	} else {
		content = (
			<Shell session={session}>
				<Routes>
					<Route index element={<ProductList />} />
					<Route path='products/new' element={<ProductForm />} />
					<Route path='products/:id' element={<ProductForm />} />
					<Route path='gallery' element={<GalleryAdmin />} />
					<Route path='categories' element={<CoversAdmin />} />
					<Route path='account' element={<Account session={session} />} />
					<Route path='*' element={<Navigate to='/admin' replace />} />
				</Routes>
			</Shell>
		);
	}

	return <ToastProvider>{content}</ToastProvider>;
};

export default Admin;
