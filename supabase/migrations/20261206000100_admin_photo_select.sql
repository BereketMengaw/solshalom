-- Storage deletes and overwrites need a select policy too.
create policy "admins list photos" on storage.objects
	for select to authenticated using (bucket_id = 'photos' and public.is_admin());
