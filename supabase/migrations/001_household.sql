create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists gk;
grant usage on schema gk to authenticated;
create domain gk.title as text check(length(trim(value)) between 1 and 120);
create domain gk.money as bigint check(abs(value::numeric)<=1000000000000);
create table public.profiles(id uuid primary key references auth.users on delete cascade, name gk.title not null, avatar text, language text default 'en' check(language in ('en','hi','gu')), alerts boolean default true, read_ids uuid[] not null default '{}', read_at timestamptz, updated_at timestamptz default now());
create table public.families(id uuid primary key default gen_random_uuid(), name gk.title not null, description varchar(500), logo text, budget gk.money not null check(budget>=0), start_day int not null default 1 check(start_day between 1 and 28), timezone text not null default 'Asia/Kolkata', currency text default 'INR' check(currency='INR'), threshold int default 80 check(threshold between 1 and 100), created_by uuid default auth.uid(),created_at timestamptz default now(), updated_at timestamptz default now());

create table public.family_members(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 user_id uuid references public.profiles on delete set null, name gk.title not null, avatar text, relationship varchar(32), role text not null check(role in ('owner','admin','member','viewer')), active boolean not null default true
);
create unique index one_active on public.family_members(user_id) where active;
create unique index one_owner on public.family_members(family_id) where active and role='owner';
create function gk.role(fid uuid) returns text language sql stable security definer set search_path='' as $$
 select role from public.family_members where active and user_id=auth.uid() and family_id=fid
$$;
create function gk.touch() returns trigger language plpgsql as $$ begin new.updated_at=clock_timestamp();return new;end $$;
create table public.family_invitations(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 hash bytea unique not null, expires timestamptz not null, revoked boolean default false, approval boolean default false, role text check(role in ('viewer','member'))
);
create table public.family_join_requests(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 name gk.title not null, relationship varchar(32), role text, unique(family_id,created_by)
);
create table public.categories(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 name gk.title not null, kind text not null check(kind in ('income','expense')), color text check(color ~ '^#[0-9a-fA-F]{6}$'), icon varchar(32), unique(family_id,name,kind)
);
create table public.subcategories(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 category_id uuid not null, name gk.title not null,unique(family_id,category_id,name),
 foreign key(family_id,category_id) references public.categories(family_id,id)
);
create table public.payment_methods(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 name gk.title not null, unique(family_id,name)
);
create table public.accounts(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 name gk.title not null, type gk.title not null, opening gk.money not null, member_id uuid, archived boolean not null default false, unique(family_id,name),
 foreign key(family_id,member_id) references public.family_members(family_id,id)
);
create table public.transactions(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 title gk.title not null, kind text not null check(kind in ('expense','income','transfer','refund','credit','debit')), amount gk.money not null check(amount>0), date date not null, time time not null default localtime, account_id uuid not null, destination_id uuid, member_id uuid not null, category_id uuid, subcategory_id uuid, method_id uuid, notes varchar(1500), origin text, deleted boolean not null default false,
 check((kind='transfer')=(destination_id is not null)), check(kind in ('transfer','credit','debit') or category_id is not null),check(destination_id<>account_id),
 foreign key(family_id,member_id) references public.family_members(family_id,id),
 foreign key(family_id,account_id) references public.accounts(family_id,id),
 foreign key(family_id,destination_id) references public.accounts(family_id,id),
 foreign key(family_id,category_id) references public.categories(family_id,id),
 foreign key(family_id,subcategory_id) references public.subcategories(family_id,id),
 foreign key(family_id,method_id) references public.payment_methods(family_id,id)
);
create index ledger_date on public.transactions(family_id,date desc,time desc) where not deleted;
create table public.transaction_attachments(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 transaction_id uuid unique not null,path text not null,
 foreign key(family_id,transaction_id) references public.transactions(family_id,id)
);
create table public.transaction_splits(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 transaction_id uuid not null, member_id uuid not null, amount gk.money not null check(amount>0),unique(transaction_id,member_id),
 foreign key(family_id,transaction_id) references public.transactions(family_id,id),
 foreign key(family_id,member_id) references public.family_members(family_id,id)
);
create table public.settlements(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 split_id uuid not null,amount gk.money not null check(amount>0),
 foreign key(family_id,split_id) references public.transaction_splits(family_id,id)
);
create table public.tags(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 name varchar(40) not null,unique(family_id,name)
);
create table public.transaction_tags(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 tag_id uuid not null,transaction_id uuid not null,unique(tag_id,transaction_id),
 foreign key(family_id,transaction_id) references public.transactions(family_id,id),
 foreign key(family_id,tag_id) references public.tags(family_id,id)
);
create table public.budgets(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 name gk.title not null,amount gk.money not null check(amount>0),start_date date not null,end_date date not null check(end_date>=start_date),category_id uuid,member_id uuid,
 foreign key(family_id,member_id) references public.family_members(family_id,id),
 foreign key(family_id,category_id) references public.categories(family_id,id)
);
create table public.recurring_transactions(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 transaction_id uuid unique not null, next_date date not null,active boolean default true,
 foreign key(family_id,transaction_id) references public.transactions(family_id,id)
);
create table public.bills(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 name gk.title not null,amount gk.money not null check(amount>0),date date not null, member_id uuid,category_id uuid not null,frequency text not null check(frequency in ('Once','Monthly','Weekly','Yearly')),cancelled boolean default false, reminder int default 3 check(reminder between 0 and 60),
 foreign key(family_id,member_id) references public.family_members(family_id,id),
 foreign key(family_id,category_id) references public.categories(family_id,id)
);
create table public.bill_payments(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 bill_id uuid not null unique,transaction_id uuid unique not null,
 foreign key(family_id,bill_id) references public.bills(family_id,id),
 foreign key(family_id,transaction_id) references public.transactions(family_id,id)
);
create table public.savings_goals(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 name gk.title not null, amount gk.money not null check(amount>0), date date not null,icon varchar(24)
);
create table public.savings_contributions(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 goal_id uuid not null,amount gk.money not null check(amount<>0),member_id uuid not null,
 foreign key(family_id,goal_id) references public.savings_goals(family_id,id),
 foreign key(family_id,member_id) references public.family_members(family_id,id)
);
create table public.shopping_lists(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 name gk.title not null
);
create table public.shopping_items(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 name gk.title not null,list_id uuid not null,quantity gk.title not null,amount gk.money not null check(amount>=0),actual gk.money check(actual>=0),member_id uuid,priority boolean default false,notes varchar(500),transaction_id uuid,category_id uuid not null,
 foreign key(family_id,list_id) references public.shopping_lists(family_id,id),
 foreign key(family_id,member_id) references public.family_members(family_id,id),
 foreign key(family_id,transaction_id) references public.transactions(family_id,id),
 foreign key(family_id,category_id) references public.categories(family_id,id)
);
create table public.activity_logs(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 event text not null, title text, record_id uuid, details jsonb
);
create table public.notifications(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 event text not null,title text,record_id uuid,unique(family_id,event,record_id,title)
);
create table public.commands(
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 created_by uuid default auth.uid(), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(family_id,id),
 operation text not null,unique(family_id,created_by,id)
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon,authenticated;
grant select on public.profiles to authenticated;
create policy family_read on public.profiles for select to authenticated using (id=auth.uid());
create trigger touch before update on public.profiles for each row execute function gk.touch();
alter table public.families enable row level security;
revoke all on public.families from anon,authenticated;
grant select on public.families to authenticated;
create policy family_read on public.families for select to authenticated using (gk.role(id) is not null);
create trigger touch before update on public.families for each row execute function gk.touch();
alter table public.family_members enable row level security;
revoke all on public.family_members from anon,authenticated;
grant select on public.family_members to authenticated;
create policy family_read on public.family_members for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.family_members for each row execute function gk.touch();
alter table public.family_invitations enable row level security;
revoke all on public.family_invitations from anon,authenticated;
grant select on public.family_invitations to authenticated;
create policy family_read on public.family_invitations for select to authenticated using (gk.role(family_id) in ('owner','admin'));
create trigger touch before update on public.family_invitations for each row execute function gk.touch();
alter table public.family_join_requests enable row level security;
revoke all on public.family_join_requests from anon,authenticated;
grant select on public.family_join_requests to authenticated;
create policy family_read on public.family_join_requests for select to authenticated using (gk.role(family_id) in ('owner','admin'));
create trigger touch before update on public.family_join_requests for each row execute function gk.touch();
alter table public.categories enable row level security;
revoke all on public.categories from anon,authenticated;
grant select on public.categories to authenticated;
create policy family_read on public.categories for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.categories for each row execute function gk.touch();
alter table public.subcategories enable row level security;
revoke all on public.subcategories from anon,authenticated;
grant select on public.subcategories to authenticated;
create policy family_read on public.subcategories for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.subcategories for each row execute function gk.touch();
alter table public.payment_methods enable row level security;
revoke all on public.payment_methods from anon,authenticated;
grant select on public.payment_methods to authenticated;
create policy family_read on public.payment_methods for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.payment_methods for each row execute function gk.touch();
alter table public.accounts enable row level security;
revoke all on public.accounts from anon,authenticated;
grant select on public.accounts to authenticated;
create policy family_read on public.accounts for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.accounts for each row execute function gk.touch();
alter table public.transactions enable row level security;
revoke all on public.transactions from anon,authenticated;
grant select on public.transactions to authenticated;
create policy family_read on public.transactions for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.transactions for each row execute function gk.touch();
alter table public.transaction_attachments enable row level security;
revoke all on public.transaction_attachments from anon,authenticated;
grant select on public.transaction_attachments to authenticated;
create policy family_read on public.transaction_attachments for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.transaction_attachments for each row execute function gk.touch();
alter table public.transaction_splits enable row level security;
revoke all on public.transaction_splits from anon,authenticated;
grant select on public.transaction_splits to authenticated;
create policy family_read on public.transaction_splits for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.transaction_splits for each row execute function gk.touch();
alter table public.settlements enable row level security;
revoke all on public.settlements from anon,authenticated;
grant select on public.settlements to authenticated;
create policy family_read on public.settlements for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.settlements for each row execute function gk.touch();
alter table public.tags enable row level security;
revoke all on public.tags from anon,authenticated;
grant select on public.tags to authenticated;
create policy family_read on public.tags for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.tags for each row execute function gk.touch();
alter table public.transaction_tags enable row level security;
revoke all on public.transaction_tags from anon,authenticated;
grant select on public.transaction_tags to authenticated;
create policy family_read on public.transaction_tags for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.transaction_tags for each row execute function gk.touch();
alter table public.budgets enable row level security;
revoke all on public.budgets from anon,authenticated;
grant select on public.budgets to authenticated;
create policy family_read on public.budgets for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.budgets for each row execute function gk.touch();
alter table public.recurring_transactions enable row level security;
revoke all on public.recurring_transactions from anon,authenticated;
grant select on public.recurring_transactions to authenticated;
create policy family_read on public.recurring_transactions for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.recurring_transactions for each row execute function gk.touch();
alter table public.bills enable row level security;
revoke all on public.bills from anon,authenticated;
grant select on public.bills to authenticated;
create policy family_read on public.bills for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.bills for each row execute function gk.touch();
alter table public.bill_payments enable row level security;
revoke all on public.bill_payments from anon,authenticated;
grant select on public.bill_payments to authenticated;
create policy family_read on public.bill_payments for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.bill_payments for each row execute function gk.touch();
alter table public.savings_goals enable row level security;
revoke all on public.savings_goals from anon,authenticated;
grant select on public.savings_goals to authenticated;
create policy family_read on public.savings_goals for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.savings_goals for each row execute function gk.touch();
alter table public.savings_contributions enable row level security;
revoke all on public.savings_contributions from anon,authenticated;
grant select on public.savings_contributions to authenticated;
create policy family_read on public.savings_contributions for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.savings_contributions for each row execute function gk.touch();
alter table public.shopping_lists enable row level security;
revoke all on public.shopping_lists from anon,authenticated;
grant select on public.shopping_lists to authenticated;
create policy family_read on public.shopping_lists for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.shopping_lists for each row execute function gk.touch();
alter table public.shopping_items enable row level security;
revoke all on public.shopping_items from anon,authenticated;
grant select on public.shopping_items to authenticated;
create policy family_read on public.shopping_items for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.shopping_items for each row execute function gk.touch();
alter table public.activity_logs enable row level security;
revoke all on public.activity_logs from anon,authenticated;
grant select on public.activity_logs to authenticated;
create policy family_read on public.activity_logs for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.activity_logs for each row execute function gk.touch();
alter table public.notifications enable row level security;
revoke all on public.notifications from anon,authenticated;
grant select on public.notifications to authenticated;
create policy family_read on public.notifications for select to authenticated using (gk.role(family_id) is not null);
create trigger touch before update on public.notifications for each row execute function gk.touch();
alter table public.commands enable row level security;
revoke all on public.commands from anon,authenticated;
grant select on public.commands to authenticated;
create policy family_read on public.commands for select to authenticated using (gk.role(family_id) is not null and created_by=auth.uid());
create trigger touch before update on public.commands for each row execute function gk.touch();
create function public.snapshot() returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
select jsonb_build_object('profile',(select to_jsonb(p) from public.profiles p),'family',(select to_jsonb(f) from public.families f)) into result;
return result || jsonb_build_object(
'family_members',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.family_members order by created_at desc) t),'[]'),
'family_invitations',coalesce((select jsonb_agg(to_jsonb(t) - 'hash' ) from (select * from public.family_invitations order by created_at desc) t),'[]'),
'family_join_requests',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.family_join_requests order by created_at desc) t),'[]'),
'categories',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.categories order by created_at desc) t),'[]'),
'subcategories',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.subcategories order by created_at desc) t),'[]'),
'payment_methods',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.payment_methods order by created_at desc) t),'[]'),
'accounts',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.accounts order by created_at desc) t),'[]'),
'transactions',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.transactions order by date desc,time desc) t),'[]'),
'transaction_attachments',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.transaction_attachments order by created_at desc) t),'[]'),
'transaction_splits',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.transaction_splits order by created_at desc) t),'[]'),
'settlements',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.settlements order by created_at desc) t),'[]'),
'tags',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.tags order by created_at desc) t),'[]'),
'transaction_tags',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.transaction_tags order by created_at desc) t),'[]'),
'budgets',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.budgets order by created_at desc) t),'[]'),
'recurring_transactions',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.recurring_transactions order by created_at desc) t),'[]'),
'bills',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.bills order by created_at desc) t),'[]'),
'bill_payments',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.bill_payments order by created_at desc) t),'[]'),
'savings_goals',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.savings_goals order by created_at desc) t),'[]'),
'savings_contributions',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.savings_contributions order by created_at desc) t),'[]'),
'shopping_lists',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.shopping_lists order by created_at desc) t),'[]'),
'shopping_items',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.shopping_items order by created_at desc) t),'[]'),
'activity_logs',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.activity_logs order by created_at desc limit 100) t),'[]'),
'notifications',coalesce((select jsonb_agg(to_jsonb(t)) from (select * from public.notifications order by created_at desc limit 100) t),'[]')
);end $$;
revoke execute on function public.snapshot() from public, anon; grant execute on function public.snapshot() to authenticated;
