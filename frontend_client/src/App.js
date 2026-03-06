import React, { useEffect, useMemo, useState } from 'react';
import './App.css';

const API_BASE = (process.env.REACT_APP_API_BASE || process.env.REACT_APP_BACKEND_URL || '').replace(/\/$/, '');

async function apiFetch(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 204) return null;

  let payload = null;
  try {
    payload = await res.json();
  } catch (e) {
    // ignore JSON parse errors for non-JSON responses
  }

  if (!res.ok) {
    const msg = payload?.message || `Request failed with status ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }

  return payload;
}

// PUBLIC_INTERFACE
function App() {
  /** Main Todo app UI. */
  const [items, setItems] = useState([]);
  const [newTitle, setNewTitle] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all|active|completed
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const remainingCount = useMemo(
    () => items.filter((t) => !t.is_completed).length,
    [items]
  );

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/todos?status=${encodeURIComponent(statusFilter)}`);
      setItems(data?.data || []);
    } catch (e) {
      setError(e.message || 'Failed to load todos');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  async function onAdd(e) {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;

    setSubmitting(true);
    setError('');
    try {
      const created = await apiFetch('/todos', {
        method: 'POST',
        body: JSON.stringify({ title }),
      });

      // If we are filtering, adding should still feel immediate:
      // - if filter is "completed", don't prepend active item.
      const todo = created?.data;
      setNewTitle('');

      if (statusFilter === 'completed') {
        // reload to keep semantics clear
        await load();
      } else {
        setItems((prev) => [todo, ...prev]);
      }
    } catch (e2) {
      setError(e2.message || 'Failed to add todo');
    } finally {
      setSubmitting(false);
    }
  }

  async function toggle(id) {
    setError('');
    // optimistic UI
    setItems((prev) =>
      prev.map((t) => (t.id === id ? { ...t, is_completed: !t.is_completed } : t))
    );

    try {
      await apiFetch(`/todos/${id}/toggle`, { method: 'PATCH' });

      // If filter is active/completed, toggling might move item out of the list.
      if (statusFilter !== 'all') {
        await load();
      }
    } catch (e) {
      setError(e.message || 'Failed to toggle');
      await load();
    }
  }

  async function remove(id) {
    setError('');
    const snapshot = items;
    setItems((prev) => prev.filter((t) => t.id !== id));

    try {
      await apiFetch(`/todos/${id}`, { method: 'DELETE' });
    } catch (e) {
      setError(e.message || 'Failed to delete');
      setItems(snapshot);
    }
  }

  return (
    <div className="page">
      <div className="card">
        <header className="header">
          <div>
            <h1 className="title">Quick To‑Do</h1>
            <p className="subtitle">
              {remainingCount} remaining {items.length > 0 ? `• ${items.length} shown` : ''}
            </p>
          </div>
          <a className="docsLink" href={`${API_BASE}/docs`} target="_blank" rel="noreferrer">
            API Docs
          </a>
        </header>

        <form className="addForm" onSubmit={onAdd}>
          <label className="srOnly" htmlFor="newTodo">
            Add a task
          </label>
          <input
            id="newTodo"
            className="input"
            placeholder="Add a task…"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            disabled={submitting}
            maxLength={200}
          />
          <button className="primaryBtn" type="submit" disabled={submitting || !newTitle.trim()}>
            {submitting ? 'Adding…' : 'Add'}
          </button>
        </form>

        <div className="toolbar">
          <div className="filters" role="tablist" aria-label="Todo filters">
            <button
              type="button"
              className={statusFilter === 'all' ? 'chip chipActive' : 'chip'}
              onClick={() => setStatusFilter('all')}
              aria-pressed={statusFilter === 'all'}
            >
              All
            </button>
            <button
              type="button"
              className={statusFilter === 'active' ? 'chip chipActive' : 'chip'}
              onClick={() => setStatusFilter('active')}
              aria-pressed={statusFilter === 'active'}
            >
              Active
            </button>
            <button
              type="button"
              className={statusFilter === 'completed' ? 'chip chipActive' : 'chip'}
              onClick={() => setStatusFilter('completed')}
              aria-pressed={statusFilter === 'completed'}
            >
              Completed
            </button>
          </div>

          <button className="ghostBtn" type="button" onClick={load} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        {error ? (
          <div className="error" role="alert">
            {error}
          </div>
        ) : null}

        <div className="list" aria-busy={loading ? 'true' : 'false'}>
          {loading ? (
            <div className="empty">Loading…</div>
          ) : items.length === 0 ? (
            <div className="empty">No tasks yet. Add one above.</div>
          ) : (
            <ul className="ul">
              {items.map((t) => (
                <li key={t.id} className="row">
                  <label className="checkWrap">
                    <input
                      type="checkbox"
                      checked={Boolean(t.is_completed)}
                      onChange={() => toggle(t.id)}
                      aria-label={`Mark "${t.title}" as ${t.is_completed ? 'incomplete' : 'complete'}`}
                    />
                    <span className={t.is_completed ? 'task taskDone' : 'task'}>{t.title}</span>
                  </label>

                  <button className="dangerBtn" type="button" onClick={() => remove(t.id)}>
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <footer className="footer">
          <span>
            Backend: <code>{API_BASE || '(missing REACT_APP_API_BASE)'}</code>
          </span>
        </footer>
      </div>
    </div>
  );
}

export default App;
