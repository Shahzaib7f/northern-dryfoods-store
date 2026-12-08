const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
  host: 'localhost',
  port: Number(process.env.DB_PORT) || 5440,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

function requireAdmin(req, res, next) {
  const secret = process.env.JWT_SECRET;
  if (!secret) return res.status(503).json({ error: 'Authentication is not configured' });

  const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Admin sign-in is required' });

  try {
    const user = jwt.verify(token, secret);
    if (user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    req.admin = user;
    next();
  } catch {
    res.status(401).json({ error: 'Your sign-in has expired. Please sign in again.' });
  }
}

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    if (!process.env.JWT_SECRET) return res.status(503).json({ error: 'Authentication is not configured' });

    const result = await pool.query(
      `SELECT id, full_name, email, password_hash, role
       FROM users WHERE lower(email) = $1 AND is_active`,
      [email]
    );
    const account = result.rows[0];
    if (!account || account.role !== 'admin' || !(await bcrypt.compare(password, account.password_hash))) {
      return res.status(401).json({ error: 'Invalid admin email or password' });
    }

    const user = { id: account.id, name: account.full_name, email: account.email, role: account.role };
    const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not sign in' });
  }
});

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', database: 'not connected' });
  }
});

app.get('/api/products', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM product_cards ORDER BY name');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load products' });
  }
});

app.get('/api/products/:slug', async (req, res) => {
  try {
    const product = await loadProduct(req.params.slug);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load product' });
  }
});

app.get('/api/categories', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT id, name FROM categories ORDER BY name');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load categories' });
  }
});

app.get('/api/regions', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT id, name FROM regions ORDER BY name');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load regions' });
  }
});

function validateProduct(body) {
  const categoryId = Number(body.category_id);
  const variants = Array.isArray(body.variants) ? body.variants : [];
  const regionIds = Array.isArray(body.region_ids) ? [...new Set(body.region_ids.map(Number))] : [];
  const weights = new Set();

  if (!String(body.sku || '').trim() || !String(body.name || '').trim() || !String(body.slug || '').trim()) {
    throw Object.assign(new Error('SKU, product name, and URL slug are required'), { status: 400 });
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(body.slug))) {
    throw Object.assign(new Error('Slug must use lowercase letters, numbers, and hyphens'), { status: 400 });
  }
  if (!Number.isInteger(categoryId) || categoryId < 1) {
    throw Object.assign(new Error('Choose a product category'), { status: 400 });
  }
  if (variants.length === 0) {
    throw Object.assign(new Error('Add at least one product size and price'), { status: 400 });
  }

  const cleanVariants = variants.map((variant) => {
    const weight = Number(variant.weight_g);
    const price = Number(variant.price_pkr);
    const stock = Number(variant.stock_qty);
    const id = variant.id == null ? null : Number(variant.id);
    if (!Number.isInteger(weight) || weight < 1 || weights.has(weight)) {
      throw Object.assign(new Error('Product sizes must be unique positive whole numbers of grams'), { status: 400 });
    }
    if (!Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
      throw Object.assign(new Error('Price and stock must be zero or greater; stock must be a whole number'), { status: 400 });
    }
    if (id !== null && (!Number.isInteger(id) || id < 1)) {
      throw Object.assign(new Error('Invalid product size identifier'), { status: 400 });
    }
    weights.add(weight);
    return { id, weight, price, stock };
  });

  if (regionIds.some((id) => !Number.isInteger(id) || id < 1)) {
    throw Object.assign(new Error('Invalid region selection'), { status: 400 });
  }

  return {
    sku: String(body.sku).trim(),
    name: String(body.name).trim(),
    localName: String(body.local_name || '').trim() || null,
    slug: String(body.slug).trim(),
    categoryId,
    description: String(body.description || '').trim() || null,
    harvestSeason: String(body.harvest_season || '').trim() || null,
    shelfLifeDays: body.shelf_life_days === '' || body.shelf_life_days == null ? null : Number(body.shelf_life_days),
    storageTips: String(body.storage_tips || '').trim() || null,
    calories: body.calories_per_100g === '' || body.calories_per_100g == null ? null : Number(body.calories_per_100g),
    labelTag: String(body.label_tag || '').trim() || null,
    imageUrl: String(body.image_url || '').trim() || null,
    regionIds,
    variants: cleanVariants,
  };
}

async function saveProductRelations(client, productId, product, existingVariantIds = []) {
  if (product.shelfLifeDays !== null && (!Number.isInteger(product.shelfLifeDays) || product.shelfLifeDays < 1)) {
    throw Object.assign(new Error('Shelf life must be a positive number of days'), { status: 400 });
  }
  if (product.calories !== null && (!Number.isInteger(product.calories) || product.calories < 0)) {
    throw Object.assign(new Error('Calories must be zero or greater'), { status: 400 });
  }

  const validRegions = await client.query('SELECT id FROM regions WHERE id = ANY($1::int[])', [product.regionIds]);
  if (validRegions.rows.length !== product.regionIds.length) {
    throw Object.assign(new Error('One or more selected regions do not exist'), { status: 400 });
  }
  await client.query('DELETE FROM product_regions WHERE product_id = $1', [productId]);
  for (const regionId of product.regionIds) {
    await client.query('INSERT INTO product_regions (product_id, region_id) VALUES ($1, $2)', [productId, regionId]);
  }

  const submittedIds = product.variants.filter((variant) => variant.id !== null).map((variant) => variant.id);
  if (submittedIds.some((id) => !existingVariantIds.includes(id)) || new Set(submittedIds).size !== submittedIds.length) {
    throw Object.assign(new Error('A product size does not belong to this product'), { status: 400 });
  }

  const removedIds = existingVariantIds.filter((id) => !submittedIds.includes(id));
  if (removedIds.length) {
    const used = await client.query('SELECT 1 FROM order_items WHERE variant_id = ANY($1::int[]) LIMIT 1', [removedIds]);
    if (used.rows.length) {
      throw Object.assign(new Error('A size already used in an order cannot be removed. Set its stock to zero instead.'), { status: 409 });
    }
    await client.query('DELETE FROM product_variants WHERE id = ANY($1::int[])', [removedIds]);
  }

  for (const variant of product.variants) {
    if (variant.id === null) {
      await client.query(
        'INSERT INTO product_variants (product_id, weight_g, price_pkr, stock_qty) VALUES ($1, $2, $3, $4)',
        [productId, variant.weight, variant.price, variant.stock]
      );
    } else {
      await client.query(
        `UPDATE product_variants SET weight_g = $1, price_pkr = $2, stock_qty = $3
         WHERE id = $4 AND product_id = $5`,
        [variant.weight, variant.price, variant.stock, variant.id, productId]
      );
    }
  }
}

async function loadProduct(slug) {
  const product = await pool.query(
    `SELECT p.*, c.name AS category
     FROM products p JOIN categories c ON c.id = p.category_id
     WHERE p.slug = $1 AND p.is_active`,
    [slug]
  );
  if (!product.rows.length) return null;
  const p = product.rows[0];
  const [variants, regions] = await Promise.all([
    pool.query('SELECT id, weight_g, price_pkr, stock_qty FROM product_variants WHERE product_id = $1 ORDER BY weight_g', [p.id]),
  pool.query('SELECT r.id AS region_id, r.name FROM regions r JOIN product_regions pr ON r.id = pr.region_id WHERE pr.product_id = $1', [p.id]),
  ]);
  return {
    ...p,
    variants: variants.rows,
    region_ids: regions.rows.map((region) => region.region_id),
    regions: regions.rows.map((region) => region.name),
  };
}

app.post('/api/products', requireAdmin, async (req, res) => {
  const client = await pool.connect();
  let inTransaction = false;
  try {
    const product = validateProduct(req.body);
    await client.query('BEGIN');
    inTransaction = true;
    const inserted = await client.query(
      `INSERT INTO products
       (sku, name, local_name, slug, category_id, description, harvest_season,
        shelf_life_days, storage_tips, calories_per_100g, label_tag, image_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [product.sku, product.name, product.localName, product.slug, product.categoryId,
        product.description, product.harvestSeason, product.shelfLifeDays, product.storageTips,
        product.calories, product.labelTag, product.imageUrl]
    );
    await saveProductRelations(client, inserted.rows[0].id, product);
    await client.query('COMMIT');
    inTransaction = false;
    res.status(201).json(await loadProduct(product.slug));
  } catch (err) {
    if (inTransaction) await client.query('ROLLBACK');
    console.error(err);
    res.status(err.status || (err.code === '23505' ? 409 : 500)).json({
      error: err.status ? err.message : err.code === '23505' ? 'SKU or slug already exists' : 'Could not create product',
    });
  } finally {
    client.release();
  }
});

app.put('/api/products/:slug', requireAdmin, async (req, res) => {
  const client = await pool.connect();
  let inTransaction = false;
  try {
    const product = validateProduct(req.body);
    await client.query('BEGIN');
    inTransaction = true;
    const current = await client.query('SELECT id FROM products WHERE slug = $1 AND is_active FOR UPDATE', [req.params.slug]);
    if (!current.rows.length) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ error: 'Product not found' });
    }
    const productId = current.rows[0].id;
    const existing = await client.query('SELECT id FROM product_variants WHERE product_id = $1', [productId]);
    await client.query(
      `UPDATE products SET sku=$1, name=$2, local_name=$3, slug=$4, category_id=$5,
       description=$6, harvest_season=$7, shelf_life_days=$8, storage_tips=$9,
       calories_per_100g=$10, label_tag=$11, image_url=$12
       WHERE id=$13`,
      [product.sku, product.name, product.localName, product.slug, product.categoryId,
        product.description, product.harvestSeason, product.shelfLifeDays, product.storageTips,
        product.calories, product.labelTag, product.imageUrl, productId]
    );
    await saveProductRelations(client, productId, product, existing.rows.map((row) => row.id));
    await client.query('COMMIT');
    inTransaction = false;
    res.json(await loadProduct(product.slug));
  } catch (err) {
    if (inTransaction) await client.query('ROLLBACK');
    console.error(err);
    res.status(err.status || (err.code === '23505' ? 409 : 500)).json({
      error: err.status ? err.message : err.code === '23505' ? 'SKU or slug already exists' : 'Could not update product',
    });
  } finally {
    client.release();
  }
});

app.delete('/api/products/:slug', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      'UPDATE products SET is_active = FALSE WHERE slug = $1 AND is_active RETURNING id',
      [req.params.slug]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Product not found' });
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not remove product' });
  }
});

app.post('/api/orders', async (req, res) => {
  const client = await pool.connect();
  try {
    const { items, shipAddress, customerName, phone, email } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Cart is empty' });
    }
    if (!shipAddress || !String(shipAddress).trim()) {
      return res.status(400).json({ error: 'Shipping address is required' });
    }

    await client.query('BEGIN');

    const quantities = new Map();
    for (const item of items) {
      const quantity = Number(item.qty);
      const variantId = Number(item.variantId);
      if (!Number.isInteger(variantId) || variantId < 1 || !Number.isInteger(quantity) || quantity < 1) {
        throw Object.assign(new Error('Invalid cart item'), { status: 400 });
      }
      const combinedQuantity = (quantities.get(variantId) || 0) + quantity;
      if (!Number.isSafeInteger(combinedQuantity)) {
        throw Object.assign(new Error('Cart quantity is too large'), { status: 400 });
      }
      quantities.set(variantId, combinedQuantity);
    }

    let userId;
    if (email) {
      const existing = await client.query('SELECT id FROM users WHERE email = $1', [email.trim().toLowerCase()]);
      if (existing.rows.length) {
        userId = existing.rows[0].id;
      }
    }
    if (!userId) {
      const created = await client.query(
        `INSERT INTO users (full_name, email, phone, password_hash)
         VALUES ($1, $2, $3, '')
         ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id`,
        [customerName?.trim() || 'Guest Customer', email?.trim().toLowerCase() || `guest-${Date.now()}@local`, phone?.trim() || null]
      );
      userId = created.rows[0].id;
    }

    let total = 0;
    const checkedItems = [];
    for (const [variantId, quantity] of [...quantities.entries()].sort((a, b) => a[0] - b[0])) {
      const variant = await client.query(
        `SELECT pv.id, pv.price_pkr, pv.stock_qty, pv.weight_g, p.name, p.is_active
         FROM product_variants pv
         JOIN products p ON p.id = pv.product_id
         WHERE pv.id = $1
         FOR UPDATE OF pv`,
        [variantId]
      );
      if (!variant.rows.length || !variant.rows[0].is_active) {
        throw Object.assign(new Error('A product is no longer available'), { status: 400 });
      }
      const row = variant.rows[0];
      if (row.stock_qty < quantity) {
        throw Object.assign(new Error(`Only ${row.stock_qty} of ${row.name} are available`), { status: 400 });
      }
      total += Number(row.price_pkr) * quantity;
      checkedItems.push({ ...row, quantity });
    }

    const order = await client.query(
      `INSERT INTO orders (user_id, status, ship_address, total_pkr)
       VALUES ($1, 'pending', $2, $3) RETURNING *`,
      [userId, shipAddress.trim(), total]
    );

    for (const item of checkedItems) {
      await client.query(
        `INSERT INTO order_items (order_id, variant_id, quantity, unit_price)
         VALUES ($1, $2, $3, $4)`,
        [order.rows[0].id, item.id, item.quantity, item.price_pkr]
      );
      await client.query(
        'UPDATE product_variants SET stock_qty = stock_qty - $1 WHERE id = $2',
        [item.quantity, item.id]
      );
    }

    await client.query('COMMIT');
    res.status(201).json(await getOrder(order.rows[0].id));
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(err.status || 500).json({ error: err.message || 'Could not place order' });
  } finally {
    client.release();
  }
});

async function getOrder(id) {
  const order = await pool.query(
    `SELECT o.*, u.full_name, u.email, u.phone
     FROM orders o JOIN users u ON u.id = o.user_id
     WHERE o.id = $1`,
    [id]
  );
  if (!order.rows.length) return null;
  const items = await pool.query(
    `SELECT oi.id, oi.variant_id, oi.quantity, oi.unit_price,
            pv.weight_g, p.name, p.slug
     FROM order_items oi
     JOIN product_variants pv ON pv.id = oi.variant_id
     JOIN products p ON p.id = pv.product_id
     WHERE oi.order_id = $1
     ORDER BY oi.id`,
    [id]
  );
  return { ...order.rows[0], items: items.rows };
}

app.get('/api/orders', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.*, u.full_name, u.email, u.phone
       FROM orders o JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load orders' });
  }
});

app.get('/api/orders/:id', requireAdmin, async (req, res) => {
  try {
    const order = await getOrder(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(order);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load order' });
  }
});

app.get('/api/order-options', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT pv.id AS variant_id, pv.weight_g, pv.price_pkr, pv.stock_qty,
              p.name, p.slug, p.is_active
       FROM product_variants pv
       JOIN products p ON p.id = pv.product_id
       ORDER BY p.name, pv.weight_g`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load order product options' });
  }
});

app.put('/api/orders/:id', requireAdmin, async (req, res) => {
  const client = await pool.connect();
  let inTransaction = false;
  try {
    const shipAddress = String(req.body.ship_address || '').trim();
    const items = req.body.items;
    if (!shipAddress) throw Object.assign(new Error('Shipping address is required'), { status: 400 });
    if (!Array.isArray(items) || items.length === 0) {
      throw Object.assign(new Error('An order must have at least one item'), { status: 400 });
    }

    const desiredItems = items.map((item) => {
      const variantId = Number(item.variant_id);
      const quantity = Number(item.quantity);
      if (!Number.isInteger(variantId) || variantId < 1 || !Number.isInteger(quantity) || quantity < 1) {
        throw Object.assign(new Error('Each order item needs a valid product size and quantity'), { status: 400 });
      }
      return { variantId, quantity };
    });
    if (new Set(desiredItems.map((item) => item.variantId)).size !== desiredItems.length) {
      throw Object.assign(new Error('The same product size cannot be listed more than once'), { status: 400 });
    }

    await client.query('BEGIN');
    inTransaction = true;
    const orderResult = await client.query(
      'SELECT id, status FROM orders WHERE id = $1 FOR UPDATE',
      [req.params.id]
    );
    if (!orderResult.rows.length) throw Object.assign(new Error('Order not found'), { status: 404 });
    if (!['pending', 'confirmed'].includes(orderResult.rows[0].status)) {
      throw Object.assign(new Error('Only pending or confirmed orders can be edited'), { status: 409 });
    }

    const existingResult = await client.query(
      'SELECT variant_id, quantity FROM order_items WHERE order_id = $1 FOR UPDATE',
      [req.params.id]
    );
    const existingQuantities = new Map(
      existingResult.rows.map((item) => [item.variant_id, item.quantity])
    );
    const variantIds = [...new Set([
      ...existingQuantities.keys(),
      ...desiredItems.map((item) => item.variantId),
    ])].sort((a, b) => a - b);
    const variantsResult = await client.query(
      `SELECT pv.id, pv.price_pkr, pv.stock_qty, p.name, p.is_active
       FROM product_variants pv
       JOIN products p ON p.id = pv.product_id
       WHERE pv.id = ANY($1::int[])
       ORDER BY pv.id
       FOR UPDATE OF pv`,
      [variantIds]
    );
    const variants = new Map(variantsResult.rows.map((variant) => [variant.id, variant]));
    if (variants.size !== variantIds.length) {
      throw Object.assign(new Error('One or more selected product sizes are no longer available'), { status: 400 });
    }

    const desiredQuantities = new Map(desiredItems.map((item) => [item.variantId, item.quantity]));
    let total = 0;
    for (const item of desiredItems) {
      const variant = variants.get(item.variantId);
      const previouslyReserved = existingQuantities.get(item.variantId) || 0;
      if (!variant.is_active && previouslyReserved === 0) {
        throw Object.assign(new Error(`${variant.name} is no longer available for new orders`), { status: 409 });
      }
      if (item.quantity > variant.stock_qty + previouslyReserved) {
        throw Object.assign(new Error(`Only ${variant.stock_qty + previouslyReserved} of ${variant.name} are available`), { status: 409 });
      }
      total += Number(variant.price_pkr) * item.quantity;
    }

    for (const variantId of variantIds) {
      const stockChange = (existingQuantities.get(variantId) || 0) - (desiredQuantities.get(variantId) || 0);
      if (stockChange !== 0) {
        await client.query(
          'UPDATE product_variants SET stock_qty = stock_qty + $1 WHERE id = $2',
          [stockChange, variantId]
        );
      }
    }

    await client.query('DELETE FROM order_items WHERE order_id = $1', [req.params.id]);
    for (const item of desiredItems) {
      await client.query(
        `INSERT INTO order_items (order_id, variant_id, quantity, unit_price)
         VALUES ($1, $2, $3, $4)`,
        [req.params.id, item.variantId, item.quantity, variants.get(item.variantId).price_pkr]
      );
    }
    await client.query(
      'UPDATE orders SET ship_address = $1, total_pkr = $2 WHERE id = $3',
      [shipAddress, total, req.params.id]
    );
    await client.query('COMMIT');
    inTransaction = false;
    res.json(await getOrder(req.params.id));
  } catch (err) {
    if (inTransaction) await client.query('ROLLBACK');
    console.error(err);
    res.status(err.status || 500).json({
      error: err.status ? err.message : 'Could not update order',
    });
  } finally {
    client.release();
  }
});

app.patch('/api/orders/:id', requireAdmin, async (req, res) => {
  const client = await pool.connect();
  try {
    const allowed = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
    const status = req.body.status;
    if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid order status' });

    await client.query('BEGIN');
    const current = await client.query('SELECT status FROM orders WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!current.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found' });
    }
    if (current.rows[0].status !== 'cancelled' && status === 'cancelled') {
      await client.query(
        `UPDATE product_variants pv SET stock_qty = stock_qty + oi.quantity
         FROM order_items oi
         WHERE oi.order_id = $1 AND pv.id = oi.variant_id`,
        [req.params.id]
      );
    }
    await client.query('UPDATE orders SET status = $1 WHERE id = $2', [status, req.params.id]);
    await client.query('COMMIT');
    res.json(await getOrder(req.params.id));
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Could not update order' });
  } finally {
    client.release();
  }
});

app.delete('/api/orders/:id', requireAdmin, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query('SELECT status FROM orders WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!current.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Order not found' });
    }
    if (current.rows[0].status !== 'cancelled') {
      await client.query(
        `UPDATE product_variants pv SET stock_qty = stock_qty + oi.quantity
         FROM order_items oi
         WHERE oi.order_id = $1 AND pv.id = oi.variant_id`,
        [req.params.id]
      );
    }
    await client.query('DELETE FROM orders WHERE id = $1', [req.params.id]);
    await client.query('COMMIT');
    res.status(204).end();
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Could not delete order' });
  } finally {
    client.release();
  }
});

const PORT = 3000;
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));