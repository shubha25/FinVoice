insert into customers (account_number, name, phone, email, pin_hash, balance)
values
  ('100001001', 'Ananya Rao', '+919876543210', 'ananya@example.com', '$2b$12$apV/FIgMsOCDmntQhbnKh.klX1PP4VJnhM.1QLgYLXxPtGQdZuy9y', 82450.75),
  ('100001002', 'Rahul Mehta', '+919876543211', 'rahul@example.com', '$2b$12$etjOUKNVEHk15DRGzSg55OkYxiJEhkD0.cYcynfJghyxHEQkvpEfW', 15275.50),
  ('100001003', 'Priya Nair', '+919876543212', 'priya@example.com', '$2b$12$O7aT0q3TjNUDdayb8.Ro2e8w2W/lEaRcLhtJ1nVxYqpKQLe2/C1yG', 4860.25)
on conflict (account_number) do update set
  name = excluded.name,
  phone = excluded.phone,
  email = excluded.email,
  pin_hash = excluded.pin_hash,
  balance = excluded.balance;

insert into cards (customer_id, last_four)
select id, card_suffix
from customers
cross join lateral (values
  ('100001001', '4821'),
  ('100001002', '7319'),
  ('100001003', '1943')
) as demo(account, card_suffix)
where customers.account_number = demo.account
on conflict (customer_id, last_four) do nothing;
