-- Local development ONLY. No passwords or privileged keys. Use a fresh database.
do $$
declare
 users_ uuid[]:='{}'; members_ uuid[]:='{}'; names text[]:=array['Rahul','Rajesh','Priya','Neha'];
 f uuid; bank uuid; cash uuid; upi uuid; firstday date; today_ date:=(now() at time zone 'Asia/Kolkata')::date; day_ date; goal uuid; mid uuid; i int; j int; h int;
 titles text[]:=array['House rent','D-Mart groceries','Petrol refill','School fees','Electricity bill','Apollo Pharmacy','Family dinner','Mobile recharge','Weekly vegetables','Myntra shopping','Uber ride','BigBasket groceries','Swiggy order','Reliance Fresh','Fuel station','Lunch at Udupi','Monthly medicines','Metro recharge','Grocery shopping','Zomato dinner','Petrol refill','Fresh vegetables','Jio recharge','BigBasket groceries','Family lunch','Auto fare','Milk & dairy','Grocery shopping','Weekend dinner','Metro recharge','Vegetables'];
 cats text[]:=array['House Rent','Groceries','Transportation','Education','Electricity','Medical','Food and Dining','Mobile Recharge','Groceries','Shopping','Transportation','Groceries','Food and Dining','Groceries','Transportation','Food and Dining','Medical','Transportation','Groceries','Food and Dining','Transportation','Groceries','Mobile Recharge','Groceries','Food and Dining','Transportation','Groceries','Groceries','Food and Dining','Transportation','Groceries'];
 prices int[]:=array[12500,2850,1900,4800,2140,680,1610,399,530,2490,430,2260,620,1280,1750,890,920,500,1470,820,1500,450,749,1250,980,180,820,1480,1100,500,580];
begin
 for i in 1..4 loop
 users_[i]:=repeat(i::text,8)||'-1111-4111-8111-111111111111';
 insert into auth.users(id,email,raw_user_meta_data) values(users_[i],lower(names[i])||'@example.test',jsonb_build_object('full_name',names[i]||' Patel'));
 insert into public.profiles(id,name) values(users_[i],names[i]||' Patel');
 end loop;
 perform set_config('request.jwt.claim.sub',users_[2]::text,true);
 perform public.act(jsonb_build_object('op','create','key',gen_random_uuid(),'name','Patel Family','amount',6000000));
 select family_id,id into f,mid from public.family_members where user_id=users_[2];members_[2]:=mid;
 for i in 1..4 loop
 if i<>2 then insert into public.family_members(user_id,name,role,relationship,family_id) values(users_[i],names[i]||' Patel',(array['member','owner','admin','member'])[i],(array['Son','Self','Wife','Daughter'])[i],f) returning id into mid;members_[i]:=mid; end if;
 end loop;
 select id into cash from public.accounts where family_id=f;
 select id into upi from public.payment_methods where family_id=f and name='UPI';
 insert into public.accounts(family_id,name,type,opening) values(f,'HDFC Bank','Savings Bank Account',3250000) returning id into bank;
 for j in reverse 6..0 loop
 firstday:=date_trunc('month',today_)-j*interval '1 month';
 insert into public.transactions(family_id,created_by,title,amount,kind,date,member_id,account_id,category_id)
 select f,users_[2],'Monthly salary',(array[85000,73000,91000,69000,82000,64000,71000])[j+1]*100,'income',firstday,members_[2],bank,id from public.categories where family_id=f and name='Salary';
 for i in 1..31 loop
 day_:=firstday+i-1;
 exit when day_>today_ or date_part('day',day_)<>i;
 h:=1+mod(i,4);
 insert into public.transactions(family_id,created_by,title,amount,kind,date,time,member_id,account_id,category_id,method_id)
 select f,users_[h],titles[i],prices[i]*(array[100,87,122,76,109,79,85])[j+1],'expense',day_,time '08:00'+(i%12)*interval '51 min',members_[h],case when i%5=0 then cash else bank end,id,case when i%5=0 then (select id from public.payment_methods where family_id=f and name='Cash') else upi end from public.categories where family_id=f and name=cats[i];
 end loop;
 end loop;
 insert into public.bills(family_id,name,date,amount,frequency,category_id) select f,name||' bill',today_+row_number() over()::int*2,case name when 'Electricity' then 220000 when 'Internet' then 99900 else 45000 end,'Monthly',id from public.categories where family_id=f and name in ('Electricity','Internet','Water');
 insert into public.savings_goals(family_id,name,date,amount,icon) values(f,'Goa vacation',today_+120,8000000,'🏖️') returning id into goal;
 insert into public.savings_contributions(family_id,goal_id,member_id,amount) select f,goal,unnest(members_),1050000;
 insert into public.budgets(family_id,name,start_date,end_date,amount,category_id) select f,name,firstday,firstday+interval '1 month -1 day',case name when 'Groceries' then 1400000 else 800000 end,id from public.categories where family_id=f and name in ('Groceries','Transportation','Food and Dining');
 insert into public.activity_logs(family_id,event,title,created_by) values(f,'goal','Goa vacation',users_[3]),(f,'bill','Electricity',users_[2]);
end $$;
