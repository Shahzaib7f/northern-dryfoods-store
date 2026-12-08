import { useState } from 'react';
import { Link } from 'react-router-dom';
import { categoryIcon, deleteProduct, getProduct, rs } from '../api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function ProductCard({ p }) {
  const { items, addItem } = useCart();
  const { user, token } = useAuth();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [message, setMessage] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);

  if (removed) return null;

  const handleAddToCart = async () => {
    setAdding(true);
    setMessage('');
    setMessageIsError(false);
    try {
      const product = await getProduct(p.slug);
      const variant = product.variants[0];
      if (!variant || variant.stock_qty < 1) {
        throw new Error('This product is out of stock.');
      }

      const inCart = items.find((item) => item.variantId === variant.id)?.qty || 0;
      if (inCart + 1 > variant.stock_qty) {
        throw new Error(`Only ${variant.stock_qty} available for this pack size.`);
      }

      addItem({
        variantId: variant.id,
        slug: product.slug,
        name: product.name,
        weight_g: variant.weight_g,
        price: Number(variant.price_pkr),
        qty: 1,
      });
      setMessage('Added to cart.');
    } catch (err) {
      setMessage(err.message);
      setMessageIsError(true);
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async () => {
    if (!window.confirm(`Remove "${p.name}" from the shop? Past order records will be kept.`)) return;
    setRemoving(true);
    setMessage('');
    setMessageIsError(false);
    try {
      await deleteProduct(p.slug, token);
      setMessage('Product removed from the shop.');
      setTimeout(() => setRemoved(true), 700);
    } catch (err) {
      setMessage(err.message);
      setMessageIsError(true);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <article className="card bg-base-100 shadow-sm hover:shadow-lg transition-shadow border border-base-300">
      <figure className="h-40 bg-gradient-to-br from-base-200 to-base-300 text-6xl">
        <Link to={`/product/${p.slug}`} className="h-full w-full flex items-center justify-center">
          {p.image_url ? (
            <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
          ) : (
            <span>{categoryIcon[p.category] || '🥜'}</span>
          )}
        </Link>
      </figure>
      <div className="card-body p-4">
        <div className="flex items-start justify-between gap-2">
          <Link to={`/product/${p.slug}`} className="card-title text-base link link-hover">{p.name}</Link>
          {p.label_tag && <span className="badge badge-secondary badge-sm shrink-0">{p.label_tag}</span>}
        </div>
        {p.local_name && <p className="text-xs opacity-60">{p.local_name}</p>}
        <p className="text-xs">📍 {p.available_in}</p>
        <div className="card-actions items-center justify-between mt-2">
          <span className="font-bold text-primary">from {rs(p.starting_price_pkr)}</span>
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary btn-xs" onClick={handleAddToCart} disabled={adding}>
              {adding ? 'Adding...' : 'Add to cart'}
            </button>
            <Link to={`/product/${p.slug}`} className="btn btn-outline btn-xs">View</Link>
          </div>
        </div>
        {user?.role === 'admin' && (
          <div className="card-actions justify-end border-t border-base-300 pt-3">
            <Link to={`/admin/products?edit=${encodeURIComponent(p.slug)}`} className="btn btn-outline btn-xs">
              Edit product
            </Link>
            <button type="button" className="btn btn-error btn-xs" onClick={handleRemove} disabled={removing}>
              {removing ? 'Removing...' : 'Remove product'}
            </button>
          </div>
        )}
        {message && (
          <p role={messageIsError ? 'alert' : 'status'} className={`text-xs ${messageIsError ? 'text-error' : 'text-success'}`}>
            {message}
          </p>
        )}
      </div>
    </article>
  );
}