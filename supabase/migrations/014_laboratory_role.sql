-- Commit enum addition before functions use the new role.
alter type public.user_role add value if not exists 'lab_technician';
