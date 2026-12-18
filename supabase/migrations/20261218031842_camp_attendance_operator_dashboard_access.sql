drop policy if exists "Participants and panitia read attendance state"
  on public.participant_attendance_state;
drop policy if exists "Participants, panitia, and operators read attendance state"
  on public.participant_attendance_state;

create policy "Participants, panitia, and operators read attendance state"
  on public.participant_attendance_state for select to authenticated
  using (
    (
      participant_id = (select auth.uid())
      and public.has_role(array['peserta']::public.user_role[])
    )
    or public.has_role(array['panitia', 'operator']::public.user_role[])
  );

drop policy if exists "Participants and panitia read attendance history"
  on public.participant_attendance_events;
drop policy if exists "Participants, panitia, and operators read attendance history"
  on public.participant_attendance_events;

create policy "Participants, panitia, and operators read attendance history"
  on public.participant_attendance_events for select to authenticated
  using (
    (
      participant_id = (select auth.uid())
      and public.has_role(array['peserta']::public.user_role[])
    )
    or public.has_role(array['panitia', 'operator']::public.user_role[])
  );