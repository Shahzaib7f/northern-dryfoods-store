import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { getProduct, rs, categoryIcon } from '../api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function ProductDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { user } = useAuth();

  const [p, setP] = useState(null);
  const [error, setError] = useState('');
  const [variantId, setVariantId] = useState(null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    getProduct(slug)
      .then((data) => {
        setP(data);
        setVariantId(data.variants[0]?.id ?? null);
      })
      .catch(() => setError('Product not found'));
  }, [slug]);

  if (error) return <div className="max-w-3xl mx-auto p-10"><div className="alert alert-error">{error}</div></div>;
  if (!p) return <div className="p-10 text-center"><span className="loading loading-spinner loading-lg text-primary"></span></div>;

  const variant = p.variants.find((v) => v.id === variantId);

  const handleAdd = () => {
    addItem({
      variantId: variant.id,
      slug: p.slug,
      name: p.name,
      weight_g: variant.weight_g,
      price: Number(variant.price_pkr),
      qty,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <div className="breadcrumbs text-sm mb-4">
        <ul>
          <li><Link to="/shop">Shop</Link></li>
          <li>{p.category}</li>
          <li>{p.name}</li>
        </ul>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="rounded-box bg-gradient-to-br from-base-200 to-base-300 h-72 md:h-96 flex items-center justify-center text-9xl overflow-hidden">
          {p.image_url ? <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" /> : categoryIcon[p.category] || '🥜'}
        </div>

        <div>
          {p.label_tag && <span className="badge badge-secondary mb-2">{p.label_tag}</span>}
          <h1 className="text-3xl font-bold">{p.name}</h1>
          {user?.role === 'admin' && (
            <Link to={`/admin/products?edit=${encodeURIComponent(p.slug)}`} className="btn btn-outline btn-sm mt-2">
              Edit product
            </Link>
          )}
          {p.local_name && <p className="opacity-60">{p.local_name}</p>}
          <p className="mt-4">{p.description}</p>

          <div className="flex flex-wrap gap-2 mt-4">
            {p.regions.map((r) => <span key={r} className="badge badge-outline badge-primary">📍 {r}</span>)}
          </div>

          <div className="mt-6">
            <p className="font-semibold mb-2">Pack size</p>
            <div className="join">
              {p.variants.map((v) => (
                <input
                  key={v.id}
                  className="join-item btn"
                  type="radio"
                  name="size"
                  aria-label={v.weight_g >= 1000 ? `${v.weight_g / 1000} kg` : `${v.weight_g} g`}
                  checked={variantId === v.id}
                  onChange={() => setVariantId(v.id)}
                />
              ))}
            </div>
          </div>

          {variant && (
            <p className="text-3xl font-bold text-primary mt-4">{rs(variant.price_pkr)}</p>
          )}
          {variant && variant.stock_qty < 10 && (
            <p className="text-warning text-sm">Only {variant.stock_qty} left</p>
          )}

          <div className="flex items-center gap-3 mt-4">
            <div className="join">
              <button className="btn join-item" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
              <span className="btn join-item no-animation w-14">{qty}</span>
              <button className="btn join-item" onClick={() => setQty(qty + 1)}>+</button>
            </div>
            <button className="btn btn-primary flex-1" onClick={handleAdd} disabled={!variant || variant.stock_qty === 0}>
              {added ? '✓ Added' : 'Add to cart'}
            </button>
          </div>
          {added && (
            <button className="btn btn-link px-0" onClick={() => navigate('/cart')}>Go to cart →</button>
          )}

          <div className="stats stats-vertical sm:stats-horizontal shadow-sm border border-base-300 mt-8 w-full">
            <div className="stat">
              <div className="stat-title">Calories / 100g</div>
              <div className="stat-value text-xl">{p.calories_per_100g}</div>
            </div>
            <div className="stat">
              <div className="stat-title">Harvest</div>
              <div className="stat-value text-xl">{p.harvest_season}</div>
            </div>
            <div className="stat">
              <div className="stat-title">Shelf life</div>
              <div className="stat-value text-xl">{p.shelf_life_days} days</div>
            </div>
          </div>
          <p className="text-sm mt-4"><strong>Storage:</strong> {p.storage_tips}</p>
        </div>
      </div>
    </div>
  );
}