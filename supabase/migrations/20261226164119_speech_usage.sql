-- Speech and interpretation share one per-account budget and retry ledger.
alter table public.interpretation_usage add constraint supported_journal_model
  check (model in ('sarvam-105b','saaras:v4'));
grant insert(model) on public.interpretation_usage to authenticated;
