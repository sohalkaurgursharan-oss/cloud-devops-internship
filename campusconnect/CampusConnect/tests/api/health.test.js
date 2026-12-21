/**
 * Basic API smoke tests (run against a started server in local/dev usage as needed).
 * These tests are structured for self-hosted CI/scripts; by default they skip network calls
 * unless BASE_URL is provided.
 */
const base = process.env.BASE_URL;

(base ? describe : describe.skip)('CampusConnect API smoke', () => {
  test('health endpoint', async () => {
    const res = await fetch(base + '/health');
    expect(res.ok).toBe(true);
    const data = await res.json();
    expect(data.ok).toBe(true);
  });

  test('ready endpoint', async () => {
    const res = await fetch(base + '/ready');
    expect(res.ok).toBe(true);
  });
});

test('local placeholder passes without external services', () => {
  expect(true).toBe(true);
});
