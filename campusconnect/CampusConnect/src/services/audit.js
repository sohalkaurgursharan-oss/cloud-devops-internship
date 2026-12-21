const { run } = require('../../db');

async function audit(actor, action, entity, entityId, details = {}, req = null) {
  try {
    await run(
      `INSERT INTO audit_log (actor, role, action, entity, entity_id, details, ip, request_id, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
      [
        actor || (req && req.user && req.user.username) || 'system',
        (req && req.user && req.user.role) || null,
        action,
        entity || null,
        entityId || null,
        JSON.stringify(details || {}),
        (req && (req.ip || req.headers['x-forwarded-for'])) || null,
        req && req.requestId || null,
        new Date().toISOString(),
      ]
    );
  } catch (_) {}
}

module.exports = { audit };
