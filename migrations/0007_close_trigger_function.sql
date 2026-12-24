-- Only the trigger on store_domains uses this. Nobody needs to call it.
revoke execute on function refuse_reserved_slug() from public;
