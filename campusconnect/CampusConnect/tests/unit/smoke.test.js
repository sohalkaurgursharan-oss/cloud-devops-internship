const fs = require('fs');
const path = require('path');

test('core project files exist', () => {
  const root = path.join(__dirname, '..', '..');
  for (const p of ['server.js', 'db.js', 'package.json', 'README.md', 'docs/architecture.md', 'docs/ERD.md', 'docs/openapi.json']) {
    expect(fs.existsSync(path.join(root, p))).toBe(true);
  }
});
