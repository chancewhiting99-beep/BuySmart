drop policy if exists "BUY SMART owner can view website inquiries" on public.website_inquiries;
drop policy if exists "BUY SMART owner can update website inquiries" on public.website_inquiries;
drop policy if exists "BUY SMART owner can delete website inquiries" on public.website_inquiries;
create policy "BUY SMART owner can view website inquiries"
on public.website_inquiries for select to authenticated
using (lower(coalesce((select auth.jwt() ->> 'email'),'')) = lower('Chancewhiting99@gmail.com'));
create policy "BUY SMART owner can update website inquiries"
on public.website_inquiries for update to authenticated
using (lower(coalesce((select auth.jwt() ->> 'email'),'')) = lower('Chancewhiting99@gmail.com'))
with check (lower(coalesce((select auth.jwt() ->> 'email'),'')) = lower('Chancewhiting99@gmail.com'));
create policy "BUY SMART owner can delete website inquiries"
on public.website_inquiries for delete to authenticated
using (lower(coalesce((select auth.jwt() ->> 'email'),'')) = lower('Chancewhiting99@gmail.com'));