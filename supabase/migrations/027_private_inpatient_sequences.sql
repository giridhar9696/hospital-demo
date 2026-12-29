-- Only guarded definer RPCs allocate/order these immutable records.
revoke all on sequence public.inpatient_care_sequence_seq,public.inpatient_money_sequence_seq from public,anon,authenticated,service_role;
