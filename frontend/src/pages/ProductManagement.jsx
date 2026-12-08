import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  createProduct,
  deleteProduct,
  getCategories,
  getProduct,
  getProducts,
  getRegions,
  rs,
  updateProduct,
} from '../api';
import { useAuth } from '../context/AuthContext';

function blankProduct() {
  return {
    sku: '',
    name: '',
    local_name: '',
    slug: '',
    category_id: '',
    description: '',
    harvest_season: '',
    shelf_life_days: '',
    storage_tips: '',
    calories_per_100g: '',
    label_tag: '',
    image_url: '',
    region_ids: [],
    variants: [{ weight_g: '250', price_pkr: '', stock_qty: '0' }],
  };
}

function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export default function ProductManagement() {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const editSlug = searchParams.get('edit');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [regions, setRegions] = useState([]);
  const [form, setForm] = useState(blankProduct);
  const [editingSlug, setEditingSlug] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refreshProducts = async () => setProducts(await getProducts());

  useEffect(() => {
    Promise.all([getProducts(), getCategories(), getRegions()])
      .then(([productRows, categoryRows, regionRows]) => {
        setProducts(productRows);
        setCategories(categoryRows);
        setRegions(regionRows);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!editSlug || !categories.length || !regions.length) return;
    getProduct(editSlug)
      .then((product) => {
        setForm({
          ...product,
          category_id: String(product.category_id),
          shelf_life_days: product.shelf_life_days ?? '',
          calories_per_100g: product.calories_per_100g ?? '',
          region_ids: product.region_ids.map(Number),
          variants: product.variants.map((variant) => ({
            ...variant,
            weight_g: String(variant.weight_g),
            price_pkr: String(variant.price_pkr),
            stock_qty: String(variant.stock_qty),
          })),
        });
        setEditingSlug(product.slug);
        setEditorOpen(true);
        setError('');
      })
      .catch((err) => setError(err.message));
  }, [editSlug, categories.length, regions.length]);

  const closeEditor = () => {
    setForm(blankProduct());
    setEditingSlug(null);
    setEditorOpen(false);
    setError('');
    setSearchParams({}, { replace: true });
  };

  const editProduct = async (slug) => {
    setSearchParams({ edit: slug });
  };

  const changeField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === 'name' && !editingSlug ? { slug: slugify(value) } : {}),
    }));
  };

  const changeVariant = (index, field, value) => {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, row) =>
        row === index ? { ...variant, [field]: value } : variant
      ),
    }));
  };

  const toggleRegion = (id) => {
    setForm((current) => ({
      ...current,
      region_ids: current.region_ids.includes(id)
        ? current.region_ids.filter((regionId) => regionId !== id)
        : [...current.region_ids, id],
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = {
        ...form,
        category_id: Number(form.category_id),
        region_ids: form.region_ids,
        shelf_life_days: form.shelf_life_days === '' ? null : Number(form.shelf_life_days),
        calories_per_100g: form.calories_per_100g === '' ? null : Number(form.calories_per_100g),
      };
      if (editingSlug) {
        await updateProduct(editingSlug, payload, token);
        setNotice('Product updated.');
      } else {
        await createProduct(payload, token);
        setNotice('Product created.');
      }
      await refreshProducts();
      closeEditor();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const removeProduct = async (product) => {
    if (!window.confirm(`Remove "${product.name}" from the shop? Past order records will be kept.`)) return;
    setError('');
    setNotice('');
    try {
      await deleteProduct(product.slug, token);
      await refreshProducts();
      if (editingSlug === product.slug) closeEditor();
      setNotice(`${product.name} was removed from the shop.`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="text-3xl font-bold">Manage products</h1>
          <p className="opacity-70 mt-1">Create products, update prices and stock, or remove products from the shop.</p>
        </div>
        {!editingSlug && (
          <button className="btn btn-primary" onClick={() => {
            setForm(blankProduct());
            setEditingSlug(null);
            setEditorOpen(true);
            setError('');
            setNotice('');
          }}>
            Add product
          </button>
        )}
      </div>

      {error && <div className="alert alert-error mb-4">{error}</div>}
      {notice && <div className="alert alert-success mb-4">{notice}</div>}

      {editorOpen && (
        <form className="card bg-base-100 border border-base-300 mb-8" onSubmit={submit}>
          <div className="card-body">
            <h2 className="card-title">{editingSlug ? 'Edit product' : 'Create product'}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="form-control">
                    <span className="label-text mb-1">SKU *</span>
                    <input className="input input-bordered" name="sku" required value={form.sku} onChange={changeField} />
                  </label>
                  <label className="form-control">
                    <span className="label-text mb-1">Product name *</span>
                    <input className="input input-bordered" name="name" required value={form.name} onChange={changeField} />
                  </label>
                  <label className="form-control">
                    <span className="label-text mb-1">URL slug *</span>
                    <input className="input input-bordered" name="slug" required value={form.slug} onChange={changeField} />
                  </label>
                  <label className="form-control">
                    <span className="label-text mb-1">Local name</span>
                    <input className="input input-bordered" name="local_name" value={form.local_name || ''} onChange={changeField} />
                  </label>
                  <label className="form-control">
                    <span className="label-text mb-1">Category *</span>
                    <select className="select select-bordered" name="category_id" required value={form.category_id} onChange={changeField}>
                      <option value="">Select category</option>
                      {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                    </select>
                  </label>
                  <label className="form-control">
                    <span className="label-text mb-1">Image path</span>
                    <input className="input input-bordered" name="image_url" placeholder="/images/product.jpg" value={form.image_url || ''} onChange={changeField} />
                  </label>
                  <label className="form-control md:col-span-2">
                    <span className="label-text mb-1">Description</span>
                    <textarea className="textarea textarea-bordered" rows={3} name="description" value={form.description || ''} onChange={changeField} />
                  </label>
                  <label className="form-control">
                    <span className="label-text mb-1">Harvest season</span>
                    <input className="input input-bordered" name="harvest_season" value={form.harvest_season || ''} onChange={changeField} />
                  </label>
                  <label className="form-control">
                    <span className="label-text mb-1">Shelf life (days)</span>
                    <input type="number" min="1" className="input input-bordered" name="shelf_life_days" value={form.shelf_life_days} onChange={changeField} />
                  </label>
                  <label className="form-control">
                    <span className="label-text mb-1">Calories per 100g</span>
                    <input type="number" min="0" className="input input-bordered" name="calories_per_100g" value={form.calories_per_100g} onChange={changeField} />
                  </label>
                  <label className="form-control">
                    <span className="label-text mb-1">Label / badge</span>
                    <input className="input input-bordered" name="label_tag" value={form.label_tag || ''} onChange={changeField} />
                  </label>
                  <label className="form-control md:col-span-2">
                    <span className="label-text mb-1">Storage tips</span>
                    <input className="input input-bordered" name="storage_tips" value={form.storage_tips || ''} onChange={changeField} />
                  </label>
                </div>

                <fieldset className="mt-2">
                  <legend className="font-semibold mb-2">Available regions</legend>
                  <div className="flex flex-wrap gap-3">
                    {regions.map((region) => (
                      <label key={region.id} className="label cursor-pointer gap-2">
                        <input type="checkbox" className="checkbox checkbox-primary checkbox-sm"
                          checked={form.region_ids.includes(region.id)} onChange={() => toggleRegion(region.id)} />
                        <span className="label-text">{region.name}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="mt-2">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold">Pack sizes, prices, and stock</h3>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setForm((current) => ({
                      ...current,
                      variants: [...current.variants, { weight_g: '', price_pkr: '', stock_qty: '0' }],
                    }))}>Add size</button>
                  </div>
                  <div className="space-y-2">
                    {form.variants.map((variant, index) => (
                      <div key={variant.id || `new-${index}`} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                        <label className="form-control">
                          <span className="label-text mb-1">Weight (g)</span>
                          <input type="number" min="1" required className="input input-bordered input-sm"
                            value={variant.weight_g} onChange={(e) => changeVariant(index, 'weight_g', e.target.value)} />
                        </label>
                        <label className="form-control">
                          <span className="label-text mb-1">Price (Rs)</span>
                          <input type="number" min="0" step="0.01" required className="input input-bordered input-sm"
                            value={variant.price_pkr} onChange={(e) => changeVariant(index, 'price_pkr', e.target.value)} />
                        </label>
                        <label className="form-control">
                          <span className="label-text mb-1">Stock</span>
                          <input type="number" min="0" required className="input input-bordered input-sm"
                            value={variant.stock_qty} onChange={(e) => changeVariant(index, 'stock_qty', e.target.value)} />
                        </label>
                        <button type="button" className="btn btn-ghost btn-sm text-error"
                          disabled={form.variants.length === 1}
                          onClick={() => setForm((current) => ({
                            ...current,
                            variants: current.variants.filter((_, row) => row !== index),
                          }))}>Remove size</button>
                      </div>
                    ))}
                  </div>
                </div>
            <div className="card-actions justify-end mt-4">
              <button type="button" className="btn btn-ghost" onClick={closeEditor}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingSlug ? 'Save changes' : 'Create product'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="overflow-x-auto bg-base-100 rounded-box border border-base-300">
        {loading ? (
          <div className="p-8"><span className="loading loading-spinner loading-lg text-primary"></span></div>
        ) : products.length === 0 ? (
          <div className="p-8 text-center">No products available.</div>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Product</th><th>Category</th><th>Starting price</th><th>Regions</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      {product.image_url && <img src={product.image_url} alt="" className="w-12 h-12 rounded object-cover" />}
                      <div><div className="font-bold">{product.name}</div><div className="text-xs opacity-60">{product.sku} · {product.slug}</div></div>
                    </div>
                  </td>
                  <td>{product.category}</td>
                  <td>{rs(product.starting_price_pkr)}</td>
                  <td>{product.available_in || '—'}</td>
                  <td>
                    <div className="flex gap-2">
                      <button className="btn btn-outline btn-xs" onClick={() => editProduct(product.slug)}>Edit</button>
                      <button className="btn btn-error btn-xs" onClick={() => removeProduct(product)}>Remove</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
