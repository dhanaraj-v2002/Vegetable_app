-- ============================================================================
-- Venkat Vegetables Market — Initial Categories & Tamil Nadu Produce Seed
-- ============================================================================

INSERT INTO public.categories (slug, name_en, name_ta, sort_order) VALUES
  ('daily-essentials', 'Daily Essentials', 'அன்றாட காய்கறிகள்', 1),
  ('leafy-greens', 'Leafy Greens', 'கீரை வகைகள்', 2),
  ('roots-tubers', 'Roots & Tubers', 'கிழங்கு வகைகள்', 3),
  ('gourds-squashes', 'Gourds & Beans', 'கொடி & அவரை வகைகள்', 4),
  ('herbs-aromatics', 'Herbs & Aromatics', 'நறுமணப் பொருட்கள்', 5)
ON CONFLICT (slug) DO NOTHING;

WITH cat AS (
  SELECT id, slug FROM public.categories
)
INSERT INTO public.vegetables (
  category_id, name_en, name_ta, price, unit, stock_qty, image_url, description_en, description_ta
)
SELECT
  (SELECT id FROM cat WHERE slug = v.category_slug),
  v.name_en, v.name_ta, v.price, v.unit, v.stock_qty, v.image_url, v.description_en, v.description_ta
FROM (VALUES
  ('daily-essentials', 'Country Tomato', 'நாட்டு தக்காளி', 36.00, 'kg', 45,
   'https://images.unsplash.com/photo-1546470427-e26264be0b0d?auto=format&fit=crop&w=600&q=80',
   'Juicy farm-fresh country tomatoes ideal for rasam, sambar, and curries.',
   'ரசம், சாம்பார் மற்றும் குழம்பிற்கு ஏற்ற புதிய நாட்டுத் தக்காளி.'),
  ('daily-essentials', 'Small Onion (Shallots)', 'சின்ன வெங்காயம்', 68.00, 'kg', 30,
   'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80',
   'Authentic Tamil Nadu shallots packed with rich flavour.',
   'சுவை நிறைந்த அசல் தமிழ்நாடு சின்ன வெங்காயம்.'),
  ('daily-essentials', 'Big Onion', 'பெரிய வெங்காயம்', 42.00, 'kg', 60,
   'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=600&q=80',
   'Crisp, dry-cured red onions for everyday cooking.',
   'அன்றாட சமையலுக்கு ஏற்ற தரமான பெரிய வெங்காயம்.'),
  ('daily-essentials', 'Brinjal (Purple)', 'கத்திரிக்காய்', 44.00, 'kg', 25,
   'https://images.unsplash.com/photo-1615484477778-ca3b77940c25?auto=format&fit=crop&w=600&q=80',
   'Tender purple brinjals great for ennai kathirikai and sambar.',
   'எண்ணெய் கத்திரிக்காய் மற்றும் சாம்பாருக்கு ஏற்ற இளம் கத்திரிக்காய்.'),
  ('daily-essentials', 'Ladies Finger (Okra)', 'வெண்டைக்காய்', 28.00, '500g', 35,
   'https://images.unsplash.com/photo-1425543103986-22abb7d7e8d2?auto=format&fit=crop&w=600&q=80',
   'Tender, snap-fresh green okra harvested this morning.',
   'இன்று காலை அறுவடை செய்த இளசான வெண்டைக்காய்.'),
  ('daily-essentials', 'Drumstick', 'முருங்கைக்காய்', 15.00, 'piece', 50,
   'https://images.unsplash.com/photo-1597362925123-77861d3fbac7?auto=format&fit=crop&w=600&q=80',
   'Long, fleshy drumsticks for traditional sambar and poriyal.',
   'சாம்பார் மற்றும் பொரியலுக்கு ஏற்ற சதைப்பற்றுள்ள முருங்கைக்காய்.'),
  ('leafy-greens', 'Araikeerai (Amaranth)', 'அரைக்கீரை', 20.00, 'bunch', 22,
   'https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=600&q=80',
   'Clean, pesticide-free tender amaranth greens.',
   'சுத்தமான, மருந்தில்லா இளம் அரைக்கீரை கட்டு.'),
  ('leafy-greens', 'Murungai Keerai', 'முருங்கைக் கீரை', 22.00, 'bunch', 18,
   'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=600&q=80',
   'Nutrient-rich fresh drumstick leaves.',
   'சத்து நிறைந்த புதிய முருங்கைக் கீரை.'),
  ('leafy-greens', 'Palak (Spinach)', 'பாலக் கீரை', 25.00, 'bunch', 20,
   'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?auto=format&fit=crop&w=600&q=80',
   'Crisp green spinach leaves for kootu and paneer dishes.',
   'கூட்டு மற்றும் சமையலுக்கு ஏற்ற பசுமையான பாலக் கீரை.'),
  ('roots-tubers', 'Ooty Carrot', 'ஊட்டி கேரட்', 54.00, '500g', 28,
   'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&w=600&q=80',
   'Sweet, crunchy Ooty carrots.',
   'இனிப்பும் மொறுமொறுப்பும் கொண்ட ஊட்டி கேரட்.'),
  ('roots-tubers', 'Potato', 'உருளைக்கிழங்கு', 38.00, 'kg', 55,
   'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=600&q=80',
   'Versatile farm potatoes with thin skin.',
   'சமையலுக்கு ஏற்ற தரமான உருளைக்கிழங்கு.'),
  ('roots-tubers', 'Beetroot', 'பீட்ரூட்', 32.00, '500g', 24,
   'https://images.unsplash.com/photo-1593105544559-ecb03bf76f82?auto=format&fit=crop&w=600&q=80',
   'Deep-red sweet beetroots rich in iron.',
   'இரும்புச்சத்து நிறைந்த சிவப்பு பீட்ரூட்.'),
  ('gourds-squashes', 'Bottle Gourd', 'சுரைக்காய்', 30.00, 'piece', 16,
   'https://images.unsplash.com/photo-1566385101042-1a0aa0c12e8c?auto=format&fit=crop&w=600&q=80',
   'Tender bottle gourd for kootu and healthy juices.',
   'கூட்டு மற்றும் சமையலுக்கு ஏற்ற இளம் சுரைக்காய்.'),
  ('gourds-squashes', 'Snake Gourd', 'புடலங்காய்', 28.00, '500g', 20,
   'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?auto=format&fit=crop&w=600&q=80',
   'Fresh green snake gourd.',
   'புதிய பசுமையான புடலங்காய்.'),
  ('herbs-aromatics', 'Coriander & Curry Leaves', 'கொத்தமல்லி & கறிவேப்பிலை', 15.00, 'bunch', 40,
   'https://images.unsplash.com/photo-1588879460618-9249e7d947d1?auto=format&fit=crop&w=600&q=80',
   'Aromatic fresh coriander and curry leaves combo.',
   'நறுமணம் மிக்க கொத்தமல்லி மற்றும் கறிவேப்பிலை கட்டு.'),
  ('herbs-aromatics', 'Green Chilli', 'பச்சை மிளகாய்', 24.00, '500g', 32,
   'https://images.unsplash.com/photo-1588252303782-cb80119abd6d?auto=format&fit=crop&w=600&q=80',
   'Spicy fresh green chillies.',
   'காரமான புதிய பச்சை மிளகாய்.')
) AS v(category_slug, name_en, name_ta, price, unit, stock_qty, image_url, description_en, description_ta);
