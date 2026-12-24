create function gk.defaults(fid uuid) returns void language plpgsql set search_path=public,pg_temp as $$
begin
 insert into public.categories(family_id,name,kind) select fid,x,'expense' from unnest(string_to_array('Groceries,Vegetables,Milk and Dairy,Food and Dining,House Rent,Electricity,Water,Gas Cylinder,Internet,Mobile Recharge,Petrol and Diesel,Transportation,Shopping,Medical,Education,School Fees,Entertainment,Travel,House Maintenance,Maid Salary,Insurance,EMI,Festivals,Gifts,Personal Care,Other',',')) x;
 insert into public.categories(family_id,name,kind) select fid,x,'income' from unnest(string_to_array('Salary,Business,Freelancing,Rental Income,Interest,Investment Returns,Pension,Bonus,Gift,Other',',')) x;
 insert into public.payment_methods(family_id,name) select fid,x from unnest(string_to_array('Cash,UPI,Google Pay,PhonePe,Paytm,Debit Card,Credit Card,Bank Transfer,Net Banking,Other',',')) x;
 insert into public.accounts(family_id,name,type,opening) values(fid,'Cash','Cash',0);
 insert into public.shopping_lists(family_id,name) values(fid,'Groceries');
end $$;
revoke all on function gk.defaults from public;

create function public.act(p jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,extensions,public,pg_temp as $$
declare
 u uuid:=auth.uid(); f uuid; r text; me uuid; op text:=p->>'op'; k uuid:=(p->>'key')::uuid; target uuid:=(p->>'id')::uuid; a bigint:=(p->>'amount')::bigint; n text:=trim(p->>'name'); m uuid:=nullif(p->>'member_id','')::uuid; c uuid:=nullif(p->>'category_id','')::uuid; ac uuid:=(p->>'account_id')::uuid; d date:=(p->>'date')::date; kind_ text:=p->>'kind'; token text; prof profiles; inv family_invitations; req family_join_requests; b bills; item shopping_items; old_tx transactions; sub uuid; tag text; tid uuid; total bigint; today_ date; result jsonb:='{}'; changes jsonb;
begin
 if u is null or op is null or k is null or length(p::text)>30000 then raise exception 'Invalid request';end if;
 perform pg_advisory_xact_lock(hashtext(u::text));
 insert into public.profiles(id,name) select u,coalesce(nullif(left(trim(raw_user_meta_data->>'full_name'),100),''),nullif(split_part(email,'@',1),''),'Member') from auth.users where id=u on conflict do nothing;
 select * into strict prof from public.profiles where id=u;
 if p ? 'avatar' and (not exists(select from public.family_members where user_id=u and active and p->>'avatar' like family_id::text||'/'||u::text||'/%')) then raise exception 'Invalid avatar';end if;
 if op='profile' then
 update public.profiles set name=coalesce(n,name),avatar=coalesce(p->>'avatar',avatar),language=coalesce(p->>'language',language),alerts=coalesce((p->>'alerts')::boolean,alerts) where id=u;
 update public.family_members set name=coalesce(n,name),avatar=coalesce(p->>'avatar',avatar),relationship=coalesce(p->>'relationship',relationship) where user_id=u and active;
 return result;
 elsif op='read' then
 if target is null then update public.profiles set read_at=now(),read_ids='{}' where id=u;
 else update public.profiles set read_ids=array_prepend(target,read_ids[1:199]) where id=u and not target=any(read_ids);end if;
 return result;
 end if;
 select family_id into f from public.family_members where user_id=u and active;
 if f is null then
 if op='create' then
 insert into public.families(name,budget,start_day,description,timezone) values(n,a,coalesce((p->>'start_day')::int,1),p->>'description',coalesce(p->>'timezone','Asia/Kolkata')) returning id into f;
 insert into public.family_members(family_id,user_id,name,avatar,role) values(f,u,prof.name,prof.avatar,'owner');
 perform gk.defaults(f);
 elsif op in ('preview','join') then
 select * into inv from public.family_invitations where hash=sha256(convert_to(p->>'token','UTF8')) and not revoked and expires>now() for update;
 if not found then raise exception 'Invalid or expired invitation';end if;
 f:=inv.family_id;
 if op='preview' then return jsonb_build_object('name',(select name from public.families where id=f));end if;
 if inv.approval then
 insert into public.family_join_requests(family_id,name,role,relationship) values(f,prof.name,inv.role,p->>'relationship');
 result:='{"pending":true}';
 else insert into public.family_members(family_id,user_id,name,avatar,role,relationship) values(f,u,prof.name,prof.avatar,inv.role,p->>'relationship');
 end if;
 update public.family_invitations set revoked=true where id=inv.id;
 n:=prof.name;
 else raise exception 'Join a family first';end if;
 else
 perform 1 from public.families where id=f for update;
 select role,id into r,me from public.family_members where user_id=u and family_id=f and active;
 if r is null or f is distinct from (p->>'family_id')::uuid then raise exception 'Membership changed';end if;
 if op='leave' and r<>'owner' then update public.family_members set active=false where id=me;
 else
 if p ? 'logo' and p->>'logo' not like f::text||'/'||u::text||'/%' then raise exception 'Invalid logo';end if;
 if r='viewer' then raise exception 'Read only';end if;
 if r='member' and op not in ('transaction','bulk','delete','restore','contribute','settle','item','purchase','list','convert') then raise exception 'Manager access required';end if;
 if op in ('remove','role','transferOwner','deleteFamily','family') and r<>'owner' then raise exception 'Owner access required';end if;
 insert into public.commands(id,family_id,operation) values(k,f,op) on conflict do nothing;
 if not found then
 if exists(select from public.commands where id=k and family_id=f and created_by=u and operation=op) then return result;end if;
 raise exception 'Request conflict';end if;
 if (select count(*) from public.commands where family_id=f and created_by=u and created_at>now()-interval '1 minute')>120 then raise exception 'Please wait a minute';end if;
 select (now() at time zone timezone)::date into today_ from public.families where id=f;
 if op in ('pay','convert') and not exists(select from public.accounts where family_id=f and id=ac and not archived) then raise exception 'Select an active account'; end if;
 if op in ('bill','item','budget') and c is not null and not exists(select from public.categories where family_id=f and id=c and kind='expense') then raise exception 'Invalid category'; end if;
 case op
 when 'family' then update public.families set name=n,description=p->>'description',budget=a,start_day=(p->>'start_day')::int,timezone=p->>'timezone',threshold=(p->>'threshold')::int,logo=coalesce(p->>'logo',logo) where id=f;
 when 'deleteFamily' then delete from public.families where id=f;return result;
 when 'invite' then
 token:=encode(gen_random_bytes(16),'hex');
 insert into public.family_invitations(family_id,hash,expires,role,approval) values(f,sha256(convert_to(token,'UTF8')),now()+interval '7 days',coalesce(p->>'role','member'),coalesce((p->>'approval')::boolean,false));
 result:=jsonb_build_object('token',token);
 when 'revoke' then update public.family_invitations set revoked=true where id=target and family_id=f;
 when 'approve','reject' then
 delete from public.family_join_requests where family_id=f and id=target returning * into strict req;
 if op='approve' then insert into public.family_members(family_id,user_id,name,role,relationship) select f,id,name,req.role,req.relationship from public.profiles where id=req.created_by;end if;
 when 'remove','role','transferOwner' then
 perform 1 from public.family_members where family_id=f and id=target and role<>'owner' and active and user_id is not null;
 if not found or (op='role' and p->>'role'='owner') then raise exception 'Invalid role change';end if;
 if op='transferOwner' then update public.family_members set role='admin' where id=me;end if;
 update public.family_members set role=case op when 'transferOwner' then 'owner' when 'role' then p->>'role' else role end,active=op<>'remove' where id=target;
 when 'bulk' then
 if not exists(select from public.categories where id=c and family_id=f and kind='expense') or coalesce(jsonb_array_length(p->'items'),0) not between 1 and 100 then raise exception 'Select 1 to 100 expenses and a category'; end if;
 select jsonb_agg(to_jsonb(t)) into changes from public.transactions t join jsonb_to_recordset(p->'items') as selection(id uuid,version timestamptz) on t.id=selection.id and t.updated_at=selection.version
 where t.family_id=f and not t.deleted and t.kind='expense' and t.origin is null and (t.created_by=u or r<>'member');
 if jsonb_array_length(changes) is distinct from jsonb_array_length(p->'items') then raise exception 'Selection changed. Reload and try again.';end if;
 update public.transactions set category_id=c,subcategory_id=null where family_id=f and id in(select (x->>'id')::uuid from jsonb_array_elements(changes) x);
 when 'account' then insert into public.accounts(family_id,name,type,opening,member_id) values(f,n,p->>'type',a,m);
 when 'reconcile' then
 select opening into strict total from public.accounts where family_id=f and id=target and not archived;
 select total + coalesce(sum(case when destination_id=target or kind in ('income','refund','credit') then amount else -amount end),0) into total from public.transactions where family_id=f and not deleted and (account_id=target or destination_id=target);
 if total is distinct from (p->>'expected')::bigint then raise exception 'Balance changed. Reopen reconciliation.';end if;
 if total=a then raise exception 'Balance already matches';end if;
 insert into public.transactions(id,family_id,title,kind,amount,date,member_id,account_id,origin,notes) values(k,f,'Reconciliation',case when a>total then 'credit' else 'debit' end,abs(a-total),today_,me,target,'reconcile',p->>'notes');
 when 'archive' then update public.accounts set archived=(p->>'archived')::boolean where family_id=f and id=target;
 when 'category' then insert into public.categories(family_id,name,kind,icon,color) values(f,n,kind_,p->>'icon',p->>'color');
 when 'method' then insert into public.payment_methods(family_id,name) values(f,n);
 when 'budget' then insert into public.budgets(family_id,name,amount,start_date,end_date,category_id,member_id) values(f,n,a,(p->>'start_date')::date,(p->>'end_date')::date,c,m);
 when 'removeBudget' then delete from public.budgets where id=target and family_id=f;
 when 'goal' then insert into public.savings_goals(family_id,name,amount,date,icon) values(f,n,a,d,p->>'icon');
 when 'contribute' then
 select coalesce(sum(amount),0) into total from public.savings_contributions where goal_id=target and family_id=f;
 if total+a<0 or (a<0 and r='member') then raise exception 'Withdrawal denied';end if;
 insert into public.savings_contributions(family_id,goal_id,amount,member_id) values(f,target,a,me);
 insert into public.notifications(family_id,event,title,record_id) select f,'Goal reached',name,id from public.savings_goals where family_id=f and id=target and total<amount and total+a>=amount on conflict do nothing;
 when 'settle' then
 select s.amount into strict total from public.transaction_splits s join public.transactions t on t.id=s.transaction_id where s.id=target and s.family_id=f and not t.deleted and s.member_id<>t.member_id and (r<>'member' or me in (s.member_id,t.member_id));
 if a+(select coalesce(sum(amount),0) from public.settlements where split_id=target)>total then raise exception 'Settlement exceeds outstanding balance';end if;
 insert into public.settlements(family_id,split_id,amount) values(f,target,a);
 when 'bill' then insert into public.bills(family_id,name,amount,date,member_id,category_id,frequency,reminder) values(f,n,a,d,m,c,p->>'frequency',coalesce((p->>'reminder')::int,3));
 when 'cancelBill' then update public.bills set cancelled=true where id=target and family_id=f and not exists(select from public.bill_payments where bill_id=target);
 when 'pay' then
 select * into strict b from public.bills where family_id=f and id=target and not cancelled;
 if exists(select from public.bill_payments where bill_id=target) then return result;end if;
 n:=b.name;
 insert into public.transactions(id,family_id,title,kind,amount,date,member_id,category_id,account_id,origin) values(k,f,n,'expense',coalesce(a,b.amount),today_,me,b.category_id,ac,'bill');
 insert into public.bill_payments(family_id,bill_id,transaction_id) values(f,target,k);
 if b.frequency<>'Once' then insert into public.bills(family_id,name,amount,date,member_id,category_id,frequency,reminder) values(f,n,b.amount,b.date+case b.frequency when 'Monthly' then interval '1 month' when 'Weekly' then interval '1 week' else interval '1 year' end,b.member_id,b.category_id,b.frequency,b.reminder);end if;
 when 'list' then insert into public.shopping_lists(family_id,name) values(f,n);
 when 'item' then insert into public.shopping_items(family_id,list_id,name,quantity,amount,member_id,priority,notes,category_id) values(f,target,n,p->>'quantity',a,m,(p->>'priority')::boolean,p->>'notes',c);
 when 'purchase' then update public.shopping_items set actual=a where family_id=f and id=target and transaction_id is null;
 when 'convert' then
 select * into strict item from public.shopping_items where family_id=f and id=target and actual is not null;
 if item.transaction_id is not null then return result;end if;
 n:=item.name;
 insert into public.transactions(id,family_id,title,kind,amount,date,member_id,category_id,account_id,origin) values(k,f,n,'expense',item.actual,today_,me,item.category_id,ac,'shopping');
 update public.shopping_items set transaction_id=k where id=target;
 when 'stop' then update public.recurring_transactions set active=false where family_id=f and id=target;
 when 'transaction','delete','restore' then
 if target is not null then
 select * into strict old_tx from public.transactions where family_id=f and id=target and origin is null and (created_by=u or r<>'member');
 if old_tx.updated_at is distinct from (p->>'version')::timestamptz then raise exception 'This transaction changed. Reopen it and retry.';end if;
 if exists(select from public.transaction_splits where transaction_id=target) and (op='transaction' or exists(select from public.settlements s join public.transaction_splits t on t.id=s.split_id where t.transaction_id=target)) then raise exception 'Split transaction is locked';end if;
 changes:=to_jsonb(old_tx);
 end if;
 if op<>'transaction' then
 if target is null then raise exception 'Missing transaction';end if;
 update public.transactions set deleted=op='delete' where id=target returning jsonb_build_object('version',updated_at) into result;
 n:=old_tx.title;
 else
 if m is not null and not exists(select from public.family_members where family_id=f and active and id=m) then raise exception 'Select an active member';end if;
 if kind_ not in ('expense','income','refund','transfer') then raise exception 'Invalid transaction type';end if;
 if kind_='transfer' and r='member' then raise exception 'Manager access required';end if;
 if kind_<>'transfer' and not exists(select from public.categories where family_id=f and id=c and kind=case when kind_='refund' then 'expense' else kind_ end) then raise exception 'Invalid category';end if;
 if exists(select from public.accounts where family_id=f and archived and id in (ac,(p->>'destination_id')::uuid)) then raise exception 'Archived account';end if;
 if nullif(trim(p->>'subcategory'),'') is not null then
 insert into public.subcategories(family_id,name,category_id) values(f,trim(p->>'subcategory'),c) on conflict(family_id,category_id,name) do update set name=excluded.name returning id into sub; end if;
 if target is null then
 insert into public.transactions(id,family_id,title,amount,kind,date,time,member_id,account_id,destination_id,method_id,category_id,subcategory_id,notes)
 values(k,f,n,a,kind_,d,coalesce((p->>'time')::time,localtime),coalesce(m,me),ac,(p->>'destination_id')::uuid,(p->>'method_id')::uuid,c,sub,p->>'notes');
 target:=k;
 if p->>'recurring'='true' then insert into public.recurring_transactions(family_id,transaction_id,next_date) values(f,k,d+interval '1 month'); end if;
 if jsonb_array_length(p->'splits')>0 then
 insert into public.transaction_splits(family_id,transaction_id,member_id,amount) select f,k,(x->>'id')::uuid,(x->>'amount')::bigint from jsonb_array_elements(p->'splits') x;
 if kind_<>'expense' or (select sum(amount) from public.transaction_splits where transaction_id=k)<>a then raise exception 'Shares must equal total';end if;
 end if;
 else
 update public.transactions set title=n,amount=a,date=d,time=(p->>'time')::time,member_id=m,account_id=ac,destination_id=(p->>'destination_id')::uuid,method_id=(p->>'method_id')::uuid,category_id=c,subcategory_id=sub,notes=p->>'notes' where id=target and kind=kind_ and not deleted;
 if not found then raise exception 'Invalid transaction';end if;
 delete from public.transaction_tags where transaction_id=target;
 end if;
 foreach tag in array string_to_array(coalesce(p->>'tags',''),',') loop
 if trim(tag)<>'' then
 insert into public.tags(family_id,name) values(f,trim(tag)) on conflict(family_id,name) do update set name=excluded.name returning id into tid;
 insert into public.transaction_tags(family_id,transaction_id,tag_id) values(f,target,tid) on conflict do nothing;
 end if;end loop;
 end if;
 else raise exception 'Unknown operation';end case;
 if op in ('pay','transaction') and p->>'receipt' is not null then
 if p->>'receipt' not like f::text||'/'||u::text||'/%' then raise exception 'Invalid file path';end if;
 insert into public.transaction_attachments(family_id,transaction_id,path) values(f,case when op='pay' then k else target end,p->>'receipt') on conflict(transaction_id) do update set path=excluded.path;
 end if;
 end if;
 end if;
 if op in ('transaction','pay','convert','bill','family','restore','delete') then perform gk.alerts(f);end if;
 perform now() at time zone timezone from public.families where id=f;
 insert into public.activity_logs(family_id,event,title,record_id,details) values(f,op,n,coalesce(target,k),changes);
 return result;
end $$;
revoke all on function public.act(jsonb) from public, anon;
grant execute on function public.act(jsonb) to authenticated;
create function gk.alerts(fid uuid) returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare household families; today_ date; cycle date; used_ numeric; limit_ int;
begin
 select * into strict household from public.families where id=fid;
 today_:=(now() at time zone household.timezone)::date;
 cycle:=date_trunc('month',today_-(household.start_day-1))::date+household.start_day-1;
 select sum(case kind when 'expense' then amount else -amount end) into used_ from public.transactions where family_id=fid and kind in ('expense','refund') and date between cycle and today_ and not deleted;
 foreach limit_ in array array[household.threshold,100] loop
 if household.budget>0 and used_*100>=household.budget*limit_ then
 insert into public.notifications(family_id,event,title,record_id) values(fid,'Budget alert',limit_||'% · '||cycle,fid) on conflict do nothing;
 end if;
 end loop;
 insert into public.notifications(family_id,event,title,record_id)
 select fid,case when date<today_ then 'Overdue' when date=today_ then 'Due today' else 'Upcoming' end,name,id from public.bills where family_id=fid and date<=today_+reminder and not cancelled and not exists(select from public.bill_payments where bill_id=bills.id) on conflict do nothing;
end $$;
revoke all on function gk.alerts from public;
create function gk.schedule() returns void language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare h families; rec recurring_transactions; today_ date;newid uuid;
begin
 for h in select * from public.families order by id for update loop
 today_:=(now() at time zone h.timezone)::date;
 for rec in select * from public.recurring_transactions where family_id=h.id and active and next_date<=today_ for update loop
 insert into public.transactions(family_id,created_by,title,amount,kind,date,time,member_id,account_id,destination_id,method_id,category_id,notes)
 select family_id,created_by,title,amount,kind,rec.next_date,time,member_id,account_id,destination_id,method_id,category_id,notes from public.transactions where id=rec.transaction_id and not deleted returning id into newid;
 if found then insert into public.activity_logs(family_id,event,title,record_id) select h.id,'Recurring',title,id from public.transactions where id=newid;end if;
 update public.recurring_transactions set next_date=next_date+interval '1 month' where id=rec.id;
 end loop;
 perform gk.alerts(h.id);
 end loop;
end $$;
revoke all on function gk.schedule from public;
