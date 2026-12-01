import { useEffect, useState } from 'react';
import { fetchProfile } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * GET /users/profile — the authenticated user's own record.
 */
export default function ProfilePage() {
  const { token, user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchProfile(token)
      .then((p) => !cancelled && setProfile(p))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (loading) return <p className="hint">Loading profile…</p>;
  if (error) {
    return (
      <div className="state-box error">
        <h2>Could not load profile</h2>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <section className="detail">
      <h1 className="page-title">My Profile</h1>
      <dl className="detail-facts">
        <div>
          <dt>Name</dt>
          <dd>{profile.name}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>{profile.email}</dd>
        </div>
        <div>
          <dt>Role</dt>
          <dd>{profile.role}</dd>
        </div>
        <div>
          <dt>Member since</dt>
          <dd>{new Date(profile.createdAt).toLocaleDateString()}</dd>
        </div>
      </dl>
      <p className="hint">Signed in as {user?.email}</p>
    </section>
  );
}
