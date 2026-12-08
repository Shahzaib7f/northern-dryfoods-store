-- Northern Dryfoods database (PostgreSQL)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============ USERS (admin + customer login) ============
CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  full_name     VARCHAR(120) NOT NULL,
  email         VARCHAR(160) UNIQUE NOT NULL,
  phone         VARCHAR(30),
  password_hash TEXT NOT NULL,
  role          VARCHAR(10) NOT NULL DEFAULT 'user' CHECK (role IN ('admin','user')),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE login_logs (
  id         SERIAL PRIMARY KEY,
  user_id    INT REFERENCES users(id) ON DELETE SET NULL,
  email_tried VARCHAR(160),
  success    BOOLEAN NOT NULL,
  ip_address VARCHAR(60),
  logged_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE admin_activity_logs (
  id        SERIAL PRIMARY KEY,
  admin_id  INT REFERENCES users(id) ON DELETE SET NULL,
  action    VARCHAR(200) NOT NULL,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============ CATALOG ============
CREATE TABLE categories (
  id   SERIAL PRIMARY KEY,
  name VARCHAR(80) UNIQUE NOT NULL,
  slug VARCHAR(80) UNIQUE NOT NULL
);

CREATE TABLE regions (
  id   SERIAL PRIMARY KEY,
  name VARCHAR(80) UNIQUE NOT NULL,
  province_area VARCHAR(80)
);

CREATE TABLE products (
  id              SERIAL PRIMARY KEY,
  sku             VARCHAR(30) UNIQUE NOT NULL,
  name            VARCHAR(120) NOT NULL,
  local_name      VARCHAR(80),
  slug            VARCHAR(120) UNIQUE NOT NULL,
  category_id     INT NOT NULL REFERENCES categories(id),
  description     TEXT,
  harvest_season  VARCHAR(60),
  shelf_life_days INT,
  storage_tips    TEXT,
  calories_per_100g INT,
  label_tag       VARCHAR(30),
  image_url       TEXT,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE product_regions (
  product_id INT REFERENCES products(id) ON DELETE CASCADE,
  region_id  INT REFERENCES regions(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, region_id)
);

CREATE TABLE product_variants (
  id         SERIAL PRIMARY KEY,
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  weight_g   INT NOT NULL,
  price_pkr  NUMERIC(10,2) NOT NULL,
  stock_qty  INT NOT NULL DEFAULT 0,
  UNIQUE (product_id, weight_g)
);

-- ============ ORDERS ============
CREATE TABLE orders (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id),
  status      VARCHAR(20) NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending','confirmed','shipped','delivered','cancelled')),
  ship_address TEXT NOT NULL,
  total_pkr   NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
  id         SERIAL PRIMARY KEY,
  order_id   INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id INT NOT NULL REFERENCES product_variants(id),
  quantity   INT NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10,2) NOT NULL
);

CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_orders_user ON orders(user_id);

-- ============ SEED DATA ============
INSERT INTO users (full_name, email, password_hash, role) VALUES
 ('Site Admin', 'admin@northerndryfoods.com', crypt('ChangeMe123!', gen_salt('bf')), 'admin'),
 ('Demo Customer', 'user@example.com',        crypt('User12345!',  gen_salt('bf')), 'user');

INSERT INTO categories (name, slug) VALUES
 ('Dried Fruits','dried-fruits'), ('Nuts & Kernels','nuts-kernels'),
 ('Fruit Leather','fruit-leather'), ('Dried Herbs','dried-herbs'),
 ('Legumes & Grains','legumes-grains');

INSERT INTO regions (name, province_area) VALUES
 ('Hunza','Gilgit-Baltistan'), ('Gilgit','Gilgit-Baltistan'), ('Skardu','Gilgit-Baltistan'),
 ('Astore','Gilgit-Baltistan'), ('Diamer (Chilas)','Gilgit-Baltistan'),
 ('Ghizer','Gilgit-Baltistan'), ('Chitral','Khyber Pakhtunkhwa'), ('Swat','Khyber Pakhtunkhwa');

WITH p AS (
 INSERT INTO products (sku,name,local_name,slug,category_id,description,harvest_season,shelf_life_days,storage_tips,calories_per_100g,label_tag)
 SELECT v.sku,v.name,v.local_name,v.slug,c.id,v.descr,v.season,v.shelf,v.storage,v.cal,v.tag
 FROM (VALUES
  ('NDF-001','Sun-Dried Apricots','Halman / Khubani','sun-dried-apricots','dried-fruits','Naturally sun-dried on rooftops, chewy and sweet with no added sugar.','Jun-Aug',365,'Cool, dry place in airtight jar',241,'Best Seller'),
  ('NDF-002','Apricot Kernels (Sweet)','Badam-e-Khubani','apricot-kernels-sweet','nuts-kernels','Sweet apricot seeds cracked by hand, eaten as a snack.','Jun-Aug',270,'Airtight container, away from sunlight',500,'Organic'),
  ('NDF-003','Dried White Mulberries','Toot','dried-white-mulberries','dried-fruits','Soft, honey-sweet mulberries, a traditional high-altitude energy food.','Jun-Jul',365,'Airtight bag, cool and dry',320,'Popular'),
  ('NDF-004','Kagzi Walnuts (Shelled)','Akhrot','kagzi-walnuts-shelled','nuts-kernels','Thin-shelled walnuts, light kernels with mild flavour.','Sep-Oct',270,'Refrigerate for longer freshness',654,'Premium'),
  ('NDF-005','Walnuts (In-Shell)','Akhrot','walnuts-in-shell','nuts-kernels','Whole walnuts in shell, stays fresh longer.','Sep-Oct',365,'Cool, dry, ventilated place',654,NULL),
  ('NDF-006','Chilgoza (Pine Nuts)','Chilgoza','chilgoza-pine-nuts','nuts-kernels','Rare, hand-gathered pine nuts from high-altitude forests.','Oct-Nov',270,'Airtight, refrigerate if possible',673,'Rare'),
  ('NDF-007','Dried Apple Rings','Sayb','dried-apple-rings','dried-fruits','Sliced and air-dried apples, crisp-chewy with no preservatives.','Sep-Nov',270,'Airtight pack',243,'New'),
  ('NDF-008','Dried Cherries','Gilas','dried-cherries','dried-fruits','Tart-sweet cherries dried slowly in the mountain sun.','Jun-Jul',270,'Cool and dry',290,NULL),
  ('NDF-009','Dried Plums','Aloobukhara','dried-plums','dried-fruits','Sun-dried mountain plums, rich and tangy.','Jul-Aug',365,'Airtight jar',240,NULL),
  ('NDF-010','Dried Figs','Anjeer','dried-figs','dried-fruits','Soft sun-dried figs, naturally sweet and fibre-rich.','Aug-Sep',270,'Cool and dry',249,NULL),
  ('NDF-011','Seedless Raisins','Kishmish','seedless-raisins','dried-fruits','Sun-dried grapes from northern valley vineyards.','Aug-Sep',365,'Airtight container',299,NULL),
  ('NDF-012','Apricot Fruit Leather','Lawa / Pheni','apricot-fruit-leather','fruit-leather','Sheets of sun-dried apricot pulp, a traditional winter snack.','Jun-Aug',270,'Roll in paper, keep dry',260,'Traditional'),
  ('NDF-013','Wild Mountain Thyme','Ajwain Khurasani / Zaatar','wild-mountain-thyme','dried-herbs','Aromatic wild herb for tea, cooking and traditional remedies.','Jul-Aug',365,'Dark glass jar',276,NULL),
  ('NDF-014','Dried Mint','Pudina','dried-mint','dried-herbs','Sun-dried mint leaves for chutney, raita and tea.','Jun-Sep',365,'Airtight jar',285,NULL),
  ('NDF-015','Chitrali Red Beans','Lobia / Surkh Lobia','chitrali-red-beans','legumes-grains','Slow-grown mountain kidney beans, cook up creamy.','Sep-Oct',540,'Dry container',333,NULL)
 ) AS v(sku,name,local_name,slug,cat,descr,season,shelf,storage,cal,tag)
 JOIN categories c ON c.slug = v.cat
 RETURNING id, slug
)
INSERT INTO product_regions (product_id, region_id)
SELECT p.id, r.id FROM p JOIN (VALUES
  ('sun-dried-apricots','Hunza'),('sun-dried-apricots','Skardu'),('sun-dried-apricots','Astore'),
  ('apricot-kernels-sweet','Hunza'),('apricot-kernels-sweet','Gilgit'),
  ('dried-white-mulberries','Hunza'),('dried-white-mulberries','Skardu'),('dried-white-mulberries','Gilgit'),
  ('kagzi-walnuts-shelled','Hunza'),('kagzi-walnuts-shelled','Chitral'),('kagzi-walnuts-shelled','Skardu'),
  ('walnuts-in-shell','Chitral'),('walnuts-in-shell','Swat'),('walnuts-in-shell','Ghizer'),
  ('chilgoza-pine-nuts','Diamer (Chilas)'),('chilgoza-pine-nuts','Gilgit'),
  ('dried-apple-rings','Skardu'),('dried-apple-rings','Astore'),
  ('dried-cherries','Hunza'),('dried-cherries','Gilgit'),
  ('dried-plums','Chitral'),('dried-plums','Swat'),
  ('dried-figs','Gilgit'),('dried-figs','Chitral'),
  ('seedless-raisins','Hunza'),('seedless-raisins','Gilgit'),
  ('apricot-fruit-leather','Hunza'),('apricot-fruit-leather','Skardu'),
  ('wild-mountain-thyme','Chitral'),('wild-mountain-thyme','Swat'),
  ('dried-mint','Swat'),('dried-mint','Chitral'),
  ('chitrali-red-beans','Chitral'),('chitrali-red-beans','Ghizer')
) AS m(slug,region) ON m.slug = p.slug
JOIN regions r ON r.name = m.region;

INSERT INTO product_variants (product_id, weight_g, price_pkr, stock_qty)
SELECT p.id, w.g, ROUND(k.kg_price * w.g / 1000.0, 0), 100
FROM products p
JOIN (VALUES
 ('sun-dried-apricots',1400),('apricot-kernels-sweet',1800),('dried-white-mulberries',1600),
 ('kagzi-walnuts-shelled',2800),('walnuts-in-shell',1200),('chilgoza-pine-nuts',9500),
 ('dried-apple-rings',1500),('dried-cherries',2600),('dried-plums',1300),('dried-figs',2200),
 ('seedless-raisins',1100),('apricot-fruit-leather',1700),('wild-mountain-thyme',1500),
 ('dried-mint',1000),('chitrali-red-beans',600)
) AS k(slug,kg_price) ON k.slug = p.slug
CROSS JOIN (VALUES (250),(500),(1000)) AS w(g);

UPDATE products SET image_url = CASE slug
  WHEN 'sun-dried-apricots' THEN '/images/sun-dried-apricots.jpg'
  WHEN 'apricot-kernels-sweet' THEN '/images/apricot-kernels-sweet.jpg'
  WHEN 'dried-white-mulberries' THEN '/images/dried-white-mulberries.jpg'
  WHEN 'kagzi-walnuts-shelled' THEN '/images/kagzi-walnuts-shelled.webp'
  WHEN 'walnuts-in-shell' THEN '/images/walnuts-in-shell.jpg'
  WHEN 'chilgoza-pine-nuts' THEN '/images/chilgoza-pine-nuts.jpg'
  WHEN 'dried-apple-rings' THEN '/images/dried-apple-rings.jpg'
  WHEN 'dried-cherries' THEN '/images/dried-cherries.jpg'
  WHEN 'dried-plums' THEN '/images/dried-plums.jpg'
  WHEN 'dried-figs' THEN '/images/dried-figs.avif'
  WHEN 'seedless-raisins' THEN '/images/seedless-raisins.jpg'
  WHEN 'apricot-fruit-leather' THEN '/images/apricot-fruit-leather.jpg'
  WHEN 'wild-mountain-thyme' THEN '/images/wild-mountain-thyme.jpg'
  WHEN 'dried-mint' THEN '/images/dried-mint.jpg'
  WHEN 'chitrali-red-beans' THEN '/images/chitrali-red-beans.jpg'
  ELSE image_url
END;

CREATE VIEW product_cards AS
SELECT p.id, p.name, p.local_name, p.slug, c.name AS category, p.label_tag, p.image_url,
       MIN(v.price_pkr) AS starting_price_pkr,
       STRING_AGG(DISTINCT r.name, ', ') AS available_in
FROM products p
JOIN categories c ON c.id = p.category_id
LEFT JOIN product_variants v ON v.product_id = p.id
LEFT JOIN product_regions pr ON pr.product_id = p.id
LEFT JOIN regions r ON r.id = pr.region_id
WHERE p.is_active
GROUP BY p.id, c.name;