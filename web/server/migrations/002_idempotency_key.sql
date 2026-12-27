alter table trades add column idempotency_key uuid;

create unique index trades_user_id_idempotency_key_idx
  on trades (user_id, idempotency_key);
