import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProducts } from '../api';
import ProductCard from '../component/ProductCard';
import { useAuth } from '../context/AuthContext';

export default function Shop() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');

  useEffect(() => {
    getProducts()
      .then(setProducts)
      .catch(() => setError('Could not load products. Is the API running?'))
      .finally(() => setLoading(false));
  }, []);

  const categories = ['All', ...new Set(products.map((p) => p.category))];

  const shown = products.filter((p) => {
    const text = `${p.name} ${p.local_name || ''} ${p.available_in || ''}`.toLowerCase();
    return (category === 'All' || p.category === category) && text.includes(search.toLowerCase());
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <div className="flex items-center justify-between gap-3 mb-6">
        <h1 className="text-3xl font-bold">Shop all products</h1>
        {user?.role === 'admin' && (
          <Link to="/admin/products" className="btn btn-primary btn-sm">Add product</Link>
        )}
      </div>

      <div className="flex flex-col md:flex-row gap-4 md:items-center md:justify-between mb-8">
        <div role="tablist" className="tabs tabs-box flex-wrap">
          {categories.map((c) => (
            <button
              key={c}
              role="tab"
              className={`tab ${category === c ? 'tab-active' : ''}`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <input
          type="text"
          placeholder="Search name or region..."
          className="input w-full md:w-72"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading && <span className="loading loading-spinner loading-lg text-primary"></span>}
      {error && <div className="alert alert-error">{error}</div>}
      {!loading && !error && shown.length === 0 && <p>No products found.</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {shown.map((p) => <ProductCard key={p.id} p={p} />)}
      </div>
    </div>
  );
}