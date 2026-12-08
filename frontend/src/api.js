export const API = 'http://localhost:3000';

export async function getProducts() {
  const res = await fetch(`${API}/api/products`);
  if (!res.ok) throw new Error('Could not load products');
  return res.json();
}

export async function getProduct(slug) {
  const res = await fetch(`${API}/api/products/${slug}`);
  if (!res.ok) throw new Error('Product not found');
  return res.json();
}

async function readJsonResponse(res, fallback) {
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || fallback);
  return data;
}

export async function loginAdmin(credentials) {
  const res = await fetch(`${API}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  return readJsonResponse(res, 'Could not sign in');
}

export async function getCategories() {
  const res = await fetch(`${API}/api/categories`);
  return readJsonResponse(res, 'Could not load categories');
}

export async function getRegions() {
  const res = await fetch(`${API}/api/regions`);
  return readJsonResponse(res, 'Could not load regions');
}

function adminHeaders(token) {
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

export async function createProduct(product, token) {
  const res = await fetch(`${API}/api/products`, {
    method: 'POST',
    headers: adminHeaders(token),
    body: JSON.stringify(product),
  });
  return readJsonResponse(res, 'Could not create product');
}

export async function updateProduct(slug, product, token) {
  const res = await fetch(`${API}/api/products/${encodeURIComponent(slug)}`, {
    method: 'PUT',
    headers: adminHeaders(token),
    body: JSON.stringify(product),
  });
  return readJsonResponse(res, 'Could not update product');
}

export async function deleteProduct(slug, token) {
  const res = await fetch(`${API}/api/products/${encodeURIComponent(slug)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || 'Could not remove product');
  }
}

export async function createOrder(order) {
  const res = await fetch(`${API}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not place order');
  return data;
}

export async function getOrders(token) {
  const res = await fetch(`${API}/api/orders`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error('Could not load orders');
  return res.json();
}

export async function getOrder(id, token) {
  const res = await fetch(`${API}/api/orders/${id}`, { headers: { Authorization: `Bearer ${token}` } });
  return readJsonResponse(res, 'Could not load order');
}

export async function getOrderOptions(token) {
  const res = await fetch(`${API}/api/order-options`, { headers: { Authorization: `Bearer ${token}` } });
  return readJsonResponse(res, 'Could not load order product options');
}

export async function updateOrder(id, order, token) {
  const res = await fetch(`${API}/api/orders/${id}`, {
    method: 'PUT',
    headers: adminHeaders(token),
    body: JSON.stringify(order),
  });
  return readJsonResponse(res, 'Could not update order');
}

export async function updateOrderStatus(id, status, token) {
  const res = await fetch(`${API}/api/orders/${id}`, {
    method: 'PATCH',
    headers: adminHeaders(token),
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not update order');
  return data;
}

export async function deleteOrder(id, token) {
  const res = await fetch(`${API}/api/orders/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Could not delete order');
}

export const rs = (n) => `Rs ${Number(n).toLocaleString()}`;

export const categoryIcon = {
  'Dried Fruits': '🍑',
  'Nuts & Kernels': '🌰',
  'Fruit Leather': '🍓',
  'Dried Herbs': '🌿',
  'Legumes & Grains': '🫘',
};