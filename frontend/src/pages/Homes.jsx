import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProducts } from '../api';
import ProductCard from '../component/ProductCard';
import { useAuth } from '../context/AuthContext';

const regions = ['Hunza', 'Gilgit', 'Skardu', 'Astore', 'Chitral', 'Swat', 'Ghizer'];

export default function Home() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getProducts()
      .then(setProducts)
      .catch(() => setError('Could not load featured products. Is the API and database running?'))
      .finally(() => setLoading(false));
  }, []);

  const featured = products.filter((p) => p.label_tag).slice(0, 4);

  return (
    <div>
      <div className="hero min-h-[70vh] bg-gradient-to-br from-amber-100 via-base-200 to-lime-100">
        <div className="hero-content text-center">
          <div className="max-w-2xl">
            <p className="badge badge-secondary mb-4">100% natural • No added sugar</p>
            <h1 className="text-4xl sm:text-5xl font-bold text-accent">
              Dry foods straight from the northern mountains
            </h1>
            <p className="py-6 text-lg">
              Sun-dried apricots, mulberries, walnuts and more, gathered by families in
              Hunza, Skardu, Chitral and beyond.
            </p>
            <Link to="/shop" className="btn btn-primary btn-lg">Shop now</Link>
          </div>
        </div>
      </div>

      <section className="max-w-6xl mx-auto px-4 py-12">
        <div className="flex items-center justify-between gap-3 mb-6">
          <h2 className="text-2xl font-bold">Featured products</h2>
          {user?.role === 'admin' && (
            <Link to="/admin/products" className="btn btn-primary btn-sm">Add product</Link>
          )}
        </div>
        {loading ? (
          <span className="loading loading-spinner text-primary"></span>
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : featured.length === 0 ? (
          <p>No featured products are available yet. Visit the shop to browse all products.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featured.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        )}
      </section>

      <section className="bg-base-200 py-12">
        <div className="max-w-6xl mx-auto px-4 text-center">
          <h2 className="text-2xl font-bold mb-2">Grown in the north</h2>
          <p className="mb-6 opacity-70">Our products come from these valleys</p>
          <div className="flex flex-wrap justify-center gap-3">
            {regions.map((r) => (
              <span key={r} className="badge badge-lg badge-outline badge-primary">📍 {r}</span>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          ['☀️', 'Naturally sun-dried', 'Dried on rooftops in mountain sunshine, never with chemicals.'],
          ['🤝', 'Direct from farmers', 'We buy from local families and pay fair prices.'],
          ['📦', 'Fresh and sealed', 'Packed in airtight bags to keep flavor and nutrition.'],
        ].map(([icon, title, text]) => (
          <div key={title} className="card bg-base-100 border border-base-300">
            <div className="card-body items-center text-center">
              <div className="text-4xl">{icon}</div>
              <h3 className="card-title">{title}</h3>
              <p className="text-sm opacity-70">{text}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}