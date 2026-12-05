import React from "react";
import { supabase } from "./supabase";
import { Button, Card } from "./ui";
import { PasswordForm } from "./Login";

const Account = ({ session }) => (
	<div className='max-w-md space-y-6'>
		<Card title='Account' description={`Signed in as ${session.user.email}`}>
			<Button variant='secondary' onClick={() => supabase.auth.signOut()}>Sign out</Button>
		</Card>
		<Card title='Change password'>
			<PasswordForm />
		</Card>
	</div>
);

export default Account;
