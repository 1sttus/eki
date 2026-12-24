-- The platform's domain is eki.space. Stop a shop from passing as the platform itself.
insert into reserved_slugs values ('ekispace'), ('eki-space') on conflict do nothing;
