export const credentialHeaders = ['Name', 'Email', 'Password', 'Phone'];
export const escapeCredentialCsv = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
export const buildCredentialCsv = (rows) => [credentialHeaders.join(','), ...rows.map((row) => [row.name, row.email, row.password, row.phone].map(escapeCredentialCsv).join(','))].join('\n');
export const buildCredentialExcelHtml = (rows) => { const cells = (row) => row.map((cell) => `<td>${String(cell ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</td>`).join(''); return `<html><body><table><tr>${cells(credentialHeaders)}</tr>${rows.map((row) => `<tr>${cells([row.name, row.email, row.password, row.phone])}</tr>`).join('')}</table></body></html>`; };
