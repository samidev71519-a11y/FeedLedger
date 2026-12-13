export async function loadLedger(db, owner, createLedger) {
  const ledger = createLedger();
  const { results } = await db.prepare(`
    SELECT revision, kind, record_key, body
      FROM feed_revision LEFT JOIN feed_record USING (owner)
     WHERE owner = ?
     ORDER BY kind, sequence, record_key
  `).bind(owner).all();
  const originals = new Map();
  for (const { kind, record_key, body } of results) {
    if (!kind) continue;
    const record = JSON.parse(body);
    originals.set(record_key, body);
    if (kind === 'closures') ledger.closures[record.date] = record;
    else ledger[kind].push(record);
  }
  return { ledger, originals, revision: results[0]?.revision ?? 0 };
}

export async function saveLedger(db, owner, snapshot) {
  const { ledger, originals, revision } = snapshot;
  const writer = crypto.randomUUID();
  const changes = [];
  for (const [kind, group] of Object.entries(ledger)) {
    if (kind === 'version') continue;
    Object.values(group).forEach((record, sequence) => {
      const body = JSON.stringify(record);
      if (originals.get(record.id) !== body) changes.push({ kind, key: record.id, sequence, body });
    });
  }
  const statements = await db.batch([
    db.prepare('INSERT OR IGNORE INTO feed_revision (owner) VALUES (?)').bind(owner),
    db.prepare('UPDATE feed_revision SET revision = revision + 1, writer = ? WHERE owner = ? AND revision = ?').bind(writer, owner, revision),
    db.prepare(`
      INSERT INTO feed_record (owner, kind, record_key, sequence, body)
        SELECT ?, value->>'kind', value->>'key', value->>'sequence', value->>'body'
          FROM json_each(?)
         WHERE EXISTS (SELECT 1 FROM feed_revision WHERE owner = ? AND writer = ?)
        ON CONFLICT (owner, kind, record_key) DO UPDATE SET body = excluded.body
    `).bind(owner, JSON.stringify(changes), owner, writer)
  ]);
  return statements[1].meta.changes === 1;
}
