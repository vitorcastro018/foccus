-- Visualização da tela em tempo real: desligada por padrão, ligada pelo admin, com auditoria de quem assistiu.
alter table organizations add column live_view boolean not null default false;

create table live_view_audit (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  device_id uuid not null references devices(id) on delete cascade,
  user_id uuid references users(id) on delete set null,
  started_at timestamptz not null default now()
);
create index live_view_audit_org_idx on live_view_audit(org_id, started_at desc);
