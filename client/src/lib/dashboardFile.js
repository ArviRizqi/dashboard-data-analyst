function parseCsv(text) {
  const firstLine = text.match(/^(?:"(?:[^"]|"")*"|[^"\r\n])*/)?.[0] || '';
  const unquoted = firstLine.replace(/"(?:[^"]|"")*"/g, '');
  const delimiter = unquoted.split(';').length > unquoted.split(',').length ? ';' : ',';
  const field = new RegExp('("(?:[^"]|"")*"|[^"\\r\\n' + delimiter + ']*)([\\r\\n' + delimiter + ']|$)', 'y');
  const records = [];
  let row = [];
  while (field.lastIndex < text.length) {
    const cell = field.exec(text);
    if (!cell) throw new Error('Format CSV tidak valid.');
    const [, raw, separator] = cell;
    row.push(raw.startsWith('"') ? raw.slice(1, -1).replaceAll('""', '"') : raw.trim());
    if (separator !== delimiter) {
      if (row.some((value) => value !== '')) records.push(row);
      row = [];
      if (separator === '\r' && text[field.lastIndex] === '\n') field.lastIndex++;
    }
  }
  if (row.length) records.push([...row, '']);
  const headers = records.shift() || [];
  if (!headers.length || headers.some((header) => !header) || new Set(headers).size !== headers.length) {
    throw new Error('Header CSV harus unik dan tidak kosong.');
  }
  return records.map((values) => {
    if (values.length !== headers.length) throw new Error('Jumlah kolom CSV tidak konsisten.');
    return Object.fromEntries(headers.map((header, index) => [header, values[index]]));
  });
}

export async function readDashboardFile(file) {
  if (file.size > 6 * 1024 * 1024) throw new Error('Ukuran file maksimal 6 MB.');
  const text = (await file.text()).replace(/^\uFEFF/, '').trimEnd();
  const data = /\.csv$/i.test(file.name) ? parseCsv(text) : JSON.parse(text);
  const sheets = Array.isArray(data) ? { [file.name.replace(/\.[^.]+$/, '')]: data } : data;
  if (!sheets || typeof sheets !== 'object' || !Object.keys(sheets).length ||
      Object.values(sheets).some((rows) => !Array.isArray(rows) ||
        rows.some((row) => !row || Array.isArray(row) || typeof row !== 'object'))) {
    throw new Error('Gunakan CSV, JSON array objek, atau JSON berisi sheet dengan array objek.');
  }
  return sheets;
}
