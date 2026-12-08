import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  deleteOrder,
  getOrder,
  getOrderOptions,
  getOrders,
  rs,
  updateOrder,
  updateOrderStatus,
} from '../api';
import { useAuth } from '../context/AuthContext';

const statuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

export default function Orders() {
  const { token } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingOrder, setEditingOrder] = useState(null);
  const [orderOptions, setOrderOptions] = useState([]);
  const [orderForm, setOrderForm] = useState({ ship_address: '', items: [] });
  const [loadingOrderId, setLoadingOrderId] = useState(null);
  const [savingOrder, setSavingOrder] = useState(false);

  const load = useCallback(async () => {
    try {
      setOrders(await getOrders(token));
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const startEditing = async (id) => {
    setError('');
    setLoadingOrderId(id);
    try {
      const [order, options] = await Promise.all([getOrder(id, token), getOrderOptions(token)]);
      setEditingOrder(order);
      setOrderOptions(options);
      setOrderForm({
        ship_address: order.ship_address,
        items: order.items.map((item) => ({
          variant_id: String(item.variant_id),
          quantity: String(item.quantity),
        })),
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingOrderId(null);
    }
  };

  const changeOrderItem = (index, field, value) => {
    setOrderForm((current) => ({
      ...current,
      items: current.items.map((item, row) =>
        row === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const saveOrder = async (event) => {
    event.preventDefault();
    if (!editingOrder) return;
    setSavingOrder(true);
    setError('');
    try {
      await updateOrder(editingOrder.id, {
        ship_address: orderForm.ship_address,
        items: orderForm.items.map((item) => ({
          variant_id: Number(item.variant_id),
          quantity: Number(item.quantity),
        })),
      }, token);
      setEditingOrder(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingOrder(false);
    }
  };

  const changeStatus = async (id, status) => {
    setLoading(true);
    try {
      await updateOrderStatus(id, status, token);
      await load();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this order? Stock will be restored.')) return;
    setLoading(true);
    try {
      await deleteOrder(id, token);
      await load();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold">Orders</h1>
        <Link to="/shop" className="btn btn-primary btn-sm">Create order</Link>
      </div>
      {error && <div className="alert alert-error mb-4">{error}</div>}
      {loading && <span className="loading loading-spinner loading-lg text-primary"></span>}
      {editingOrder && (
        <form className="card bg-base-100 border border-base-300 mb-6" onSubmit={saveOrder}>
          <div className="card-body">
            <h2 className="card-title">Edit order #{editingOrder.id}</h2>
            <label className="form-control">
              <span className="label-text mb-1">Delivery address</span>
              <textarea className="textarea textarea-bordered" required rows={2}
                value={orderForm.ship_address}
                onChange={(event) => setOrderForm({ ...orderForm, ship_address: event.target.value })} />
            </label>
            <div className="flex items-center justify-between mt-2">
              <h3 className="font-semibold">Order items</h3>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setOrderForm((current) => ({
                ...current,
                items: [...current.items, { variant_id: '', quantity: '1' }],
              }))}>Add item</button>
            </div>
            <div className="space-y-3">
              {orderForm.items.map((item, index) => {
                const currentVariantId = Number(item.variant_id);
                const option = orderOptions.find((entry) => entry.variant_id === currentVariantId);
                const originalQuantity = editingOrder.items.find(
                  (entry) => entry.variant_id === currentVariantId
                )?.quantity || 0;
                const maxQuantity = Number(option?.stock_qty || 0) + originalQuantity;
                return (
                  <div key={`order-item-${index}`} className="grid grid-cols-1 sm:grid-cols-[1fr_8rem_auto] gap-2 items-end">
                    <label className="form-control">
                      <span className="label-text mb-1">Product and pack size</span>
                      <select required className="select select-bordered select-sm"
                        value={item.variant_id}
                        onChange={(event) => changeOrderItem(index, 'variant_id', event.target.value)}>
                        <option value="">Select product pack</option>
                        {orderOptions.filter((entry) =>
                          entry.is_active || entry.variant_id === currentVariantId
                        ).filter((entry) =>
                          entry.variant_id === currentVariantId ||
                          !orderForm.items.some((other, row) =>
                            row !== index && Number(other.variant_id) === entry.variant_id
                          )
                        ).map((entry) => (
                          <option key={entry.variant_id} value={entry.variant_id}>
                            {entry.name} · {entry.weight_g} g · {rs(entry.price_pkr)}
                            {!entry.is_active ? ' (removed)' : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="form-control">
                      <span className="label-text mb-1">Quantity</span>
                      <input type="number" min="1" max={maxQuantity || undefined} required
                        className="input input-bordered input-sm" value={item.quantity}
                        onChange={(event) => changeOrderItem(index, 'quantity', event.target.value)} />
                    </label>
                    <button type="button" className="btn btn-ghost btn-sm text-error"
                      disabled={orderForm.items.length === 1}
                      onClick={() => setOrderForm((current) => ({
                        ...current,
                        items: current.items.filter((_, row) => row !== index),
                      }))}>Remove item</button>
                  </div>
                );
              })}
            </div>
            <p className="text-xs opacity-70">The order total is recalculated from current product prices. Only pending or confirmed orders can be edited.</p>
            <div className="card-actions justify-end mt-2">
              <button type="button" className="btn btn-ghost" onClick={() => setEditingOrder(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={savingOrder}>
                {savingOrder ? 'Saving...' : 'Save order changes'}
              </button>
            </div>
          </div>
        </form>
      )}
      {!loading && orders.length === 0 && (
        <div className="text-center py-16">
          <div className="text-6xl mb-4">📦</div>
          <h2 className="text-xl font-bold">No orders yet</h2>
          <Link to="/shop" className="btn btn-primary mt-4">Start shopping</Link>
        </div>
      )}
      <div className="space-y-4">
        {orders.map((order) => (
          <article key={order.id} className="card border border-base-300 bg-base-100">
            <div className="card-body">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div>
                  <h2 className="card-title">Order #{order.id}</h2>
                  <p className="text-sm opacity-70">{order.full_name} • {order.email}</p>
                  <p className="text-sm mt-1">{order.ship_address}</p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-bold text-primary">{rs(order.total_pkr)}</p>
                  <p className="text-xs opacity-60">{new Date(order.created_at).toLocaleString()}</p>
                </div>
              </div>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mt-3">
                <label className="flex items-center gap-2">
                  <span className="font-semibold text-sm">Status:</span>
                  <select
                    className="select select-bordered select-sm"
                    value={order.status}
                    onChange={(e) => changeStatus(order.id, e.target.value)}
                  >
                    {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
                <div className="flex gap-2">
                  {['pending', 'confirmed'].includes(order.status) && (
                    <button className="btn btn-outline btn-sm" disabled={loadingOrderId === order.id}
                      onClick={() => startEditing(order.id)}>
                      {loadingOrderId === order.id ? 'Loading...' : 'Edit order'}
                    </button>
                  )}
                  <button className="btn btn-error btn-sm" onClick={() => remove(order.id)}>Delete order</button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
