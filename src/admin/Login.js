import React, { useState } from "react";
import { supabase, explain } from "./supabase";
import { Button, Field, inputClass, useToast } from "./ui";
import Mark from "../assets/brand/mark.png";

const Frame = ({ title, subtitle, children }) => (
	<div className='min-h-screen bg-card flex items-center justify-center p-4'>
		<div className='w-full max-w-sm'>
			<div className='flex flex-col items-center text-center mb-6'>
				<img src={Mark} alt='' className='w-14 h-14' />
				<h1 className='mt-3 text-3xl font-semibold text-ink'>{title}</h1>
				{subtitle && <p className='mt-1 text-sm text-ink-soft'>{subtitle}</p>}
			</div>
			<div className='bg-surface border border-line rounded-md p-6 shadow-sm'>{children}</div>
			<p className='mt-6 text-center text-sm'>
				<a href='/' className='text-ink-soft hover:text-accent'>← Back to the website</a>
			</p>
		</div>
	</div>
);

const Login = () => {
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [mode, setMode] = useState("signin"); // signin | forgot | sent
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	const signIn = async (e) => {
		e.preventDefault();
		setBusy(true);
		setError("");
		const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
		setBusy(false);
		if (error) setError(/invalid/i.test(error.message) ? "Wrong email or password." : explain(error));
	};

	const sendReset = async (e) => {
		e.preventDefault();
		setBusy(true);
		setError("");
		const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
			redirectTo: `${window.location.origin}/admin`,
		});
		setBusy(false);
		if (error) setError(explain(error));
		else setMode("sent");
	};

	if (mode === "sent") {
		return (
			<Frame title='Check your email'>
				<p className='text-sm text-ink'>
					If <strong>{email}</strong> is an admin account, a link to set a new password is on its way. Open it on this device.
				</p>
				<Button variant='secondary' className='mt-5 w-full' onClick={() => setMode("signin")}>Back to sign in</Button>
			</Frame>
		);
	}

	const forgot = mode === "forgot";
	return (
		<Frame title={forgot ? "Reset password" : "Admin sign in"} subtitle={forgot ? "We'll email you a link." : "Manage products and photos."}>
			<form onSubmit={forgot ? sendReset : signIn} className='space-y-4'>
				<Field label='Email'>
					<input type='email' required autoComplete='username' value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
				</Field>
				{!forgot && (
					<Field label='Password'>
						<input
							type='password'
							required
							autoComplete='current-password'
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							className={inputClass}
						/>
					</Field>
				)}
				{error && <p role='alert' className='text-sm text-red-600'>{error}</p>}
				<Button type='submit' busy={busy} className='w-full'>{forgot ? "Send reset link" : "Sign in"}</Button>
			</form>
			<button
				type='button'
				onClick={() => {
					setMode(forgot ? "signin" : "forgot");
					setError("");
				}}
				className='mt-4 w-full text-center text-sm text-accent hover:underline'
			>
				{forgot ? "Back to sign in" : "Forgot password?"}
			</button>
		</Frame>
	);
};

// Shown after opening a password-reset link, and reused on the Account page.
export const PasswordForm = ({ onDone }) => {
	const toast = useToast();
	const [password, setPassword] = useState("");
	const [repeat, setRepeat] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	const save = async (e) => {
		e.preventDefault();
		if (password.length < 8) return setError("Use at least 8 characters.");
		if (password !== repeat) return setError("The two passwords don't match.");
		setBusy(true);
		setError("");
		const { error } = await supabase.auth.updateUser({ password });
		setBusy(false);
		if (error) return setError(explain(error));
		toast("Password changed.");
		setPassword("");
		setRepeat("");
		onDone && onDone();
	};

	return (
		<form onSubmit={save} className='space-y-4'>
			<Field label='New password' hint='At least 8 characters.'>
				<input type='password' autoComplete='new-password' value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
			</Field>
			<Field label='Repeat new password'>
				<input type='password' autoComplete='new-password' value={repeat} onChange={(e) => setRepeat(e.target.value)} className={inputClass} />
			</Field>
			{error && <p role='alert' className='text-sm text-red-600'>{error}</p>}
			<Button type='submit' busy={busy} className='w-full'>Save new password</Button>
		</form>
	);
};

export const SetPassword = ({ onDone }) => (
	<Frame title='Set a new password'>
		<PasswordForm onDone={onDone} />
	</Frame>
);

export default Login;
