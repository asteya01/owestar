-- Optional starter ideas so the suggestions list isn't empty on day one.
insert into public.suggestions (category, title, body, status, vote_count) values
 ('idea', 'Split a bill by scanning a QR code', 'Friends scan one code and pick their items.', 'planned', 0),
 ('idea', 'Widget with who owes me', 'A home-screen widget showing my balance.', 'new', 0)
on conflict do nothing;
