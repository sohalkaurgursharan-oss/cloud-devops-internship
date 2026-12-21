const config = require('../config/env');
const clients = new Set();

function addClient(res) {
  if (!config.enableSse) return;
  clients.add(res);
  res.on('close', () => clients.delete(res));
}

function emit(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data || {})}\n\n`;
  for (const res of clients) {
    try { res.write(payload); } catch (_) { clients.delete(res); }
  }
}

module.exports = { addClient, emit, clientCount: () => clients.size };
