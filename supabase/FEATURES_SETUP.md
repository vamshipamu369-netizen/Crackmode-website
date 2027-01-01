# CrackMode student feature setup

The student dashboard now includes official recruitment links, study-time and performance tracking, opt-in leaderboards, achievement milestones, and an AI study assistant.

## 1. Apply the database changes

In Supabase Dashboard, open **SQL Editor**, paste and run the complete contents of `supabase/add_student_features.sql`.

This creates:
- Private student study-session records with row-level security.
- Subject tags on practice tests for subject-wise score analysis.
- Optional public leaderboard profiles.
- A leaderboard RPC that only returns students who opted in.

Set a subject on each practice test in Supabase so weak-subject analysis is meaningful. The current warning threshold is an average below 50%.

## 2. Deploy the AI assistant securely

Do not put an AI provider key in browser code.

From a trusted local terminal with the Supabase CLI linked to this project, run:

```sh
supabase secrets set OPENAI_API_KEY=YOUR_OPENAI_API_KEY
supabase functions deploy crackmode-study-assistant
```

Optionally set `OPENAI_MODEL` as a Supabase function secret if you want to use a different supported model. The Edge Function validates the signed-in Supabase user before calling the provider.

## 3. Official recruitment links

The Official Notifications & Applications panel reads the existing `crackmode_jobs` table. Admins should publish a job only after checking the official notification URL and application URL. A notification URL can point to the recruiting authority's PDF. CrackMode does not verify or host the authority's PDF itself.

## 4. Competition and privacy

Students must save a display name and state and opt in before appearing on the leaderboard. The leaderboard shows only opted-in profiles. Daily and weekly views rank average recorded quiz scores; state-wise view compares opted-in students in the signed-in student's state.

## 5. What must be configured before calling this fully live

- Run the SQL migration above.
- Deploy the Supabase Edge Function and set the provider API key.
- Add a subject to practice tests for useful subject-wise/weak-subject analysis.
- Publish verified recruitment notification and application URLs in the existing admin job manager.

Until these setup steps are completed, the dashboard displays a setup message rather than pretending the backend feature is active.
