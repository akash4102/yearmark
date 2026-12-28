const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function request(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    const error = new Error('Could not reach the Yearmark server. Is it running?');
    error.network = true;
    throw error;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // empty or non-JSON response
  }

  if (!response.ok) {
    const error = new Error(data?.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

export const api = {
  listGoals: (year) => request(`/api/goals?year=${encodeURIComponent(year)}`),
  createGoal: (payload) => request('/api/goals', { method: 'POST', body: payload }),
  updateGoal: (id, payload) => request(`/api/goals/${id}`, { method: 'PUT', body: payload }),
  deleteGoal: (id) => request(`/api/goals/${id}`, { method: 'DELETE' }),
  addLog: (goalId, payload) => request(`/api/goals/${goalId}/logs`, { method: 'POST', body: payload }),
  updateLog: (logId, payload) => request(`/api/logs/${logId}`, { method: 'PUT', body: payload }),
  deleteLog: (logId) => request(`/api/logs/${logId}`, { method: 'DELETE' }),
};
