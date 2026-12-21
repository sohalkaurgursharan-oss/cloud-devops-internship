const { run, all } = require('../../db');
const eventsBus = require('./eventsBus');

async function createNotification({ userId = null, role = null, title, message, type = 'info', entity = null, entityId = null }) {
  const id = 'NTF' + Date.now() + Math.floor(Math.random() * 1000);
  const now = new Date().toISOString();
  await run(
    `INSERT INTO notifications (id,user_id,role,title,message,type,entity,entity_id,read,created_at) VALUES (?,?,?,?,?,?,?,?,0,?)`,
    [id, userId, role, title, message, type, entity, entityId, now]
  );
  const n = { id, user_id: userId, role, title, message, type, entity, entity_id: entityId, read: 0, created_at: now };
  eventsBus.emit('notification', n);
  return n;
}

async function listForUser(user) {
  if (!user) return [];
  return all(
    `SELECT * FROM notifications WHERE (user_id = ? OR user_id IS NULL) AND (role = ? OR role IS NULL) ORDER BY created_at DESC LIMIT 100`,
    [user.username, user.role]
  );
}

async function markRead(id, user) {
  await run(`UPDATE notifications SET read = 1 WHERE id = ? AND (user_id = ? OR role = ? OR user_id IS NULL)`, [id, user.username, user.role]);
}

module.exports = { createNotification, listForUser, markRead };
