import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { createOrder, rs } from '../api';

export default function Cart() {
  const { items, setQty, removeItem, clearCart, total } = useCart();
  const [checkingOut, setCheckingOut] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null);
  const [form, setForm] = useState({ customerName: '', email: '', phone: '', shipAddress: '' });

  const placeOrder = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const order = await createOrder({
        ...form,
        items: items.map((item) => ({ variantId: item.variantId, qty: item.qty })),
      });
      clearCart();
      setPlacedOrder(order);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="card bg-base-100 border border-base-300">
          <div className="card-body">
            <div className="text-5xl">✅</div>
            <h1 className="card-title text-2xl">Order placed successfully</h1>
            <p>Order #{placedOrder.id} is {placedOrder.status}.</p>
            <p><strong>Delivery address:</strong> {placedOrder.ship_address}</p>
            <div className="divide-y">
              {placedOrder.items.map((item) => (
                <div key={item.id} className="flex justify-between gap-4 py-2">
                  <span>{item.name} · {item.weight_g} g × {item.quantity}</span>
                  <span>{rs(Number(item.unit_price) * item.quantity)}</span>
                </div>
              ))}
            </div>
            <p className="text-xl font-bold">Total: {rs(placedOrder.total_pkr)}</p>
            <div className="card-actions justify-end">
              <Link to="/shop" className="btn btn-primary">Continue shopping</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <div className="text-6xl mb-4">🛒</div>
        <h1 className="text-2xl font-bold mb-2">Your cart is empty</h1>
        <Link to="/shop" className="btn btn-primary mt-4">Browse products</Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold mb-6">Your cart</h1>

      <div className="overflow-x-auto bg-base-100 rounded-box border border-base-300">
        <table className="table">
          <thead>
            <tr><th>Product</th><th>Pack</th><th>Price</th><th>Qty</th><th>Subtotal</th><th></th></tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.variantId}>
                <td><Link to={`/product/${i.slug}`} className="link link-hover font-semibold">{i.name}</Link></td>
                <td>{i.weight_g >= 1000 ? `${i.weight_g / 1000} kg` : `${i.weight_g} g`}</td>
                <td>{rs(i.price)}</td>
                <td>
                  <div className="join">
                    <button className="btn btn-xs join-item" onClick={() => setQty(i.variantId, i.qty - 1)}>−</button>
                    <span className="btn btn-xs join-item no-animation">{i.qty}</span>
                    <button className="btn btn-xs join-item" onClick={() => setQty(i.variantId, i.qty + 1)}>+</button>
                  </div>
                </td>
                <td className="font-semibold">{rs(i.price * i.qty)}</td>
                <td><button className="btn btn-ghost btn-xs text-error" onClick={() => removeItem(i.variantId)}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col items-end mt-6 gap-3">
        <p className="text-2xl font-bold">Total: <span className="text-primary">{rs(total)}</span></p>
        <button className="btn btn-primary" onClick={() => setCheckingOut(true)}>Proceed to checkout</button>
      </div>

      {checkingOut && (
        <form className="card bg-base-100 border border-base-300 mt-6 max-w-xl ml-auto" onSubmit={placeOrder}>
          <div className="card-body">
            <h2 className="card-title">Delivery details</h2>
            {error && <div className="alert alert-error">{error}</div>}
            <label className="form-control">
              <span className="label-text mb-1">Full name</span>
              <input className="input input-bordered" required value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
            </label>
            <label className="form-control">
              <span className="label-text mb-1">Email</span>
              <input type="email" className="input input-bordered" value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </label>
            <label className="form-control">
              <span className="label-text mb-1">Phone</span>
              <input className="input input-bordered" value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </label>
            <label className="form-control">
              <span className="label-text mb-1">Shipping address</span>
              <textarea className="textarea textarea-bordered" required rows={3} value={form.shipAddress}
                onChange={(e) => setForm({ ...form, shipAddress: e.target.value })} />
            </label>
            <div className="card-actions justify-end mt-2">
              <button type="button" className="btn btn-ghost" onClick={() => setCheckingOut(false)}>Back</button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Placing order...' : `Place order • ${rs(total)}`}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}