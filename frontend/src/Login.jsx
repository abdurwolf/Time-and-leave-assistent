import { useState } from 'react';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const text = await response.text();
      let data;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        throw new Error('The server returned an unexpected response.');
      }

      if (!response.ok) {
        throw new Error(data?.message || 'Login failed. Please try again.');
      }
      if (!data?.user) {
        throw new Error('Login succeeded but user details were missing.');
      }

      setPassword('');
      onLogin(data.user);
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <img
          className="login-logo"
          src="/surge-logo.webp"
          alt="Surge"
        />

        <p className="login-eyebrow">EMPLOYEE PORTAL</p>
        <h1 className="login-title">Smart Time &amp; Leave Assistant</h1>
        <p className="login-subtitle">Sign in to access your workspace.</p>

        <label className="form-label" htmlFor="email">Email address</label>
        <input
          className="form-input"
          id="email"
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="username"
          required
        />

        <label className="form-label" htmlFor="password">Password</label>
        <input
          className="form-input"
          id="password"
          type="password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          required
        />

        {error && <p className="form-error" role="alert">{error}</p>}

        <button className="primary-button login-submit" type="submit" disabled={loading}>
          {loading ? 'Signing in...' : 'Sign In'}
        </button>

        <p className="login-footer">Secure Employee Portal</p>
      </form>
    </main>
  );
}
