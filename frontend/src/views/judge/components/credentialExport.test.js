import { buildCredentialCsv, buildCredentialExcelHtml } from './credentialExport';

test('credential exports contain every generated row', () => {
  const rows = Array.from({ length: 5 }, (_, index) => ({ name: `Candidate ${index + 1}`, email: `candidate${index + 1}@example.test`, password: `secret-${index + 1}`, phone: `900000000${index}` }));
  expect(buildCredentialCsv(rows).split('\n')).toHaveLength(6);
  expect((buildCredentialExcelHtml(rows).match(/<tr>/g) || []).length).toBe(6);
  rows.forEach((row) => { expect(buildCredentialCsv(rows)).toContain(row.email); expect(buildCredentialExcelHtml(rows)).toContain(row.password); });
});
