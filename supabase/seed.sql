INSERT INTO public.tags (name, slug) VALUES
  ('Clothing', 'clothing'),
  ('Toys', 'toys'),
  ('Tools', 'tools'),
  ('Furniture', 'furniture'),
  ('Books', 'books'),
  ('Electronics', 'electronics'),
  ('Vintage', 'vintage'),
  ('Baby', 'baby'),
  ('Sports', 'sports'),
  ('Kitchen', 'kitchen'),
  ('Antiques', 'antiques'),
  ('Crafts', 'crafts'),
  ('Jewelry', 'jewelry'),
  ('Home Decor', 'home-decor'),
  ('Garden', 'garden')
ON CONFLICT (slug) DO NOTHING;
