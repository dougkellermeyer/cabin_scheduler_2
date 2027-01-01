# Cabin Scheduler

A private scheduling app for the Kellermeyer and Aubrey family cabins, built with Next.js 15 and Supabase. It includes:

- **Auth**: login-only accounts (people are added by hand), password reset, protected routes (middleware + client guard), and admin roles.
- **Cabin calendars**: a tab per cabin. Each family only sees the cabins shared with it. Evanswood can be booked; Kellermeyer Camp is info only for now.
- **Notifications**: a header bell backed by a `notifications` table. New users get a welcome notification.
- **Theming**: light/dark mode and a user-pickable accent colour, driven by CSS tokens.

## Quick start

1. **Install**
   ```
   yarn
   ```

2. **Create a Supabase project** and run these in its SQL editor, in order: [`supabase/schema.sql`](supabase/schema.sql), [`supabase/002_cabins.sql`](supabase/002_cabins.sql), [`supabase/003_cabin_pages.sql`](supabase/003_cabin_pages.sql), [`supabase/004_checklists.sql`](supabase/004_checklists.sql), then `supabase/seed.sql` (family emails and cabin addresses, not in git).

3. **Configure env**
   ```
   cp .env.example .env.local
   ```
   Fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from Supabase → Project Settings → API.

4. **Set Supabase auth URLs.** Under Authentication → URL Configuration, set the Site URL (e.g. `http://localhost:3000`) and add `http://localhost:3000/**` to Redirect URLs so the password-reset links work.

5. **Add people.** There is no signup page. For each person:
   1. Add their email, name and family to `family_members`. The first batch is in `supabase/seed.sql`, which is not in git.
   2. In Supabase, go to Authentication → Users → Add user and create their login with a temporary password. They can change it on their profile page. "Forgot password?" is hidden on the login page; to bring it back, set up custom SMTP in Supabase and set `showForgotPassword: true` in `src/config/site.ts`.

   Also turn off "Allow new users to sign up" in Supabase's Auth settings.

6. **Run**
   ```
   yarn dev
   ```

## Make it yours

| What | Where |
| --- | --- |
| App name, description, footer, nav links, default dark mode, accent palette | [`src/config/site.ts`](src/config/site.ts) |
| Colours, fonts, spacing tokens | [`src/app/theme.css`](src/app/theme.css) |
| Favicon and phone icon | [`src/app/icon.png`](src/app/icon.png), [`src/app/apple-icon.png`](src/app/apple-icon.png) |
| Cabin page and calendar | [`src/app/(app)/[cabin]/page.tsx`](<src/app/(app)/[cabin]/page.tsx>), [`BookingCalendar.tsx`](src/views/BookingCalendar.tsx) |
| Profile columns | `user_profiles` in the schema, [`AuthContext.tsx`](src/contexts/AuthContext.tsx), [`/api/profile`](src/app/api/profile/route.ts) |

### Admins

```sql
update public.user_profiles set role = 'admin' where id = '<user uuid>';
```
Users can't change their own role: column grants only allow them to update `full_name`. Use `isAdmin` from `useAuth()` on the client and `isAdminUser()` from `src/lib/auth.ts` on the server.

### Cabins

Cabins are rows in the `cabins` table. `visible_to` limits one to a single family (null means both), and `is_bookable` turns on its calendar. The booking rules are enforced in the database, so the calendar only displays them.

The info tabs (Opening & closing, Wi-Fi) are rows in `cabin_pages`. Anyone who can see a cabin can edit its pages on the site. To add a tab, see the top of `supabase/003_cabin_pages.sql`.

### Sending notifications

Insert rows from SQL, a trigger, or server code using the service role key:
```sql
insert into public.notifications (user_id, type, message, action_url)
values ('<user uuid>', 'reminder', 'Something needs your attention', '/');
```
Call `api.notifications.completeByType('<type>')` once the user has done the thing. See `Profile.tsx` for an example.

## Project layout

```
src/
  app/
    (auth)/        login, reset-password + server actions
    (app)/         signed-in pages (cabins, profile)
    api/           route handlers (notifications, profile)
    theme.css      design tokens + shared styles
  config/site.ts   branding and app-level switches
  contexts/        AuthContext (user, profile, signOut, updatePassword)
  hooks/           useTheme, useToast
  lib/supabase/    browser, server and middleware clients
  middleware.ts    session refresh + redirect to /login
supabase/schema.sql
```
