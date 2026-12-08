import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signIn({ email, password });
      navigate('/admin/products');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <form className="card bg-base-100 border border-base-300" onSubmit={submit}>
        <div className="card-body">
          <h1 className="card-title text-2xl">Admin sign in</h1>
          {error && <div className="alert alert-error">{error}</div>}
          <label className="form-control">
            <span className="label-text mb-1">Admin email</span>
            <input type="email" autoComplete="username" required className="input input-bordered" value={email}
              onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="form-control">
            <span className="label-text mb-1">Password</span>
            <input type="password" autoComplete="current-password" required className="input input-bordered" value={password}
              onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button className="btn btn-primary mt-4" type="submit" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </div>
      </form>
    </div>
  );
}
