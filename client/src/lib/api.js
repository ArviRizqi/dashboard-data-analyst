async function request(url, options) {
  let res;
  try {
    res = await fetch(url, options);
  } catch {
    throw new Error('Tidak bisa menghubungi server. Pastikan API Express berjalan.');
  }
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* respons tanpa JSON */
  }
  if (!res.ok) {
    const err = new Error(body?.error || `Permintaan gagal (${res.status}).`);
    err.details = body?.details || [];
    throw err;
  }
  return body;
}

const json = (method, data) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
});

export const api = {
  datalaju: (filters, signal) => request('/api/saas?' + new URLSearchParams(filters), { signal }),
  adyaraksa: (filters, signal) => request('/api/hr?' + new URLSearchParams(filters), { signal }),
  examples: (id) => request(id ? '/api/examples/' + encodeURIComponent(id) : '/api/examples'),
  adminAccess: (key) => request('/api/examples/admin-access', { headers: { Authorization: 'Bearer ' + key } }),
  previewExample: (data, key) => {
    const options = json('POST', data);
    options.headers.Authorization = 'Bearer ' + key;
    return request('/api/examples/preview', options);
  },
  publishExample: (data, key) => {
    const options = json('POST', data);
    options.headers.Authorization = 'Bearer ' + key;
    return request('/api/examples', options);
  },
  config: () => request('/api/config'),
  companies: () => request('/api/companies'),
  company: (slug) => request(`/api/companies/${encodeURIComponent(slug)}`),
  dataset: (slug) => request(`/api/companies/${encodeURIComponent(slug)}/dataset`),
  createCompany: (name) => request('/api/companies', json('POST', { name })),
  importData: (slug, payload) =>
    request(`/api/companies/${encodeURIComponent(slug)}/import`, json('POST', payload)),
};
