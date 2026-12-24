-- Only invalidation signals cross the socket. Reads recheck current membership.
create function gk.notify() returns trigger language plpgsql security definer set search_path='' as $$
declare fid uuid;
begin
 if tg_table_name='families' then fid:=coalesce(new.id,old.id); else fid:=coalesce(new.family_id,old.family_id);end if;
 perform realtime.send(jsonb_build_object('id',txid_current()::text),'changed','family:'||fid,true);
 return null;
end $$;
create trigger signal after insert on public.activity_logs for each row execute function gk.notify();
create trigger signal after insert on public.notifications for each row execute function gk.notify();
create trigger signal after update or delete on public.family_members for each row execute function gk.notify();
create trigger signal after delete on public.families for each row execute function gk.notify();
create policy household_listen on realtime.messages for select to authenticated using (
 extension in ('broadcast','presence') and exists(select from public.family_members m where m.user_id=auth.uid() and active and realtime.topic()='family:'||m.family_id));
create policy household_presence on realtime.messages for insert to authenticated with check (
 extension='presence' and exists(select from public.family_members m where m.user_id=auth.uid() and active and realtime.topic()='family:'||m.family_id));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('household','household',false,5242880,array['image/png','image/jpeg','image/webp','application/pdf']);
create policy household_files on storage.objects for select to authenticated using(bucket_id='household' and exists(select from public.family_members where user_id=auth.uid() and active and family_id::text=(storage.foldername(storage.objects.name))[1]));
create policy household_upload on storage.objects for insert to authenticated with check(bucket_id='household' and (storage.foldername(storage.objects.name))[2]=auth.uid()::text and exists(select from public.family_members where user_id=auth.uid() and active and role<>'viewer' and family_id::text=(storage.foldername(storage.objects.name))[1]));
create extension if not exists pg_cron;
select cron.schedule('ghar-kharch-hourly','7 * * * *','select gk.schedule()');
