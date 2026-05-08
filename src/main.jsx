import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'

// Storage polyfill for localStorage (replaces Claude artifact's window.storage)
window.storage = {
  async get(key) {
    const value = localStorage.getItem(key);
    if (value === null) throw new Error('not found');
    return { key, value };
  },
  async set(key, value) {
    try { localStorage.setItem(key, value); return { key, value }; }
    catch(e) { return null; }
  },
  async delete(key) {
    localStorage.removeItem(key);
    return { key, deleted: true };
  },
  async list(prefix) {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!prefix || k.startsWith(prefix)) keys.push(k);
    }
    return { keys };
  }
};

ReactDOM.createRoot(document.getElementById('root')).render(<App />)
