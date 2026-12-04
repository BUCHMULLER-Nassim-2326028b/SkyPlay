"""Exercise the production schema/publish SQL on host SQLite, not Android mocks.

This verifies WAL/transaction behavior, not Android scheduling, IPC or UI.
"""
import pathlib
import re
import sqlite3
import tempfile

source = pathlib.Path('apps/tv/android/app/src/main/java/com/skyplay/addons/CatalogueStore.kt').read_text(encoding='utf-8')
statements = re.findall(r'db.execSQL\("([^"]+)"', source)
schema = [sql for sql in statements if sql.startswith('CREATE ')]
publish, = [sql for sql in statements if sql.startswith('INSERT OR REPLACE INTO active')]
read, = re.findall(r'db.rawQuery\("(SELECT generation FROM active WHERE addon=\?)"', source)
assert len(schema) == 5

with tempfile.TemporaryDirectory() as directory:
    db = sqlite3.connect(pathlib.Path(directory) / 'catalogues.db')
    db.execute('PRAGMA journal_mode=WAL')
    for sql in schema:
        db.execute(sql)
    reader = sqlite3.connect(pathlib.Path(directory) / 'catalogues.db')
    for generation in ('old', 'staging'):
        db.execute('INSERT INTO generations(id,addon,version,config,created,phase,seen) VALUES(?,?,?,?,?,?,?)', (generation, 'source', '1.0.0', 'config', 1, 'complete' if generation == 'old' else 'building', '[]'))
    db.execute(publish, ('source', 'old'))
    db.commit()
    assert reader.execute(read, ('source',)).fetchone()[0] == 'old'
    db.execute(publish, ('source', 'staging'))
    # Another reader must keep the previous generation until commit.
    assert reader.execute(read, ('source',)).fetchone()[0] == 'old'
    db.rollback()
    assert reader.execute(read, ('source',)).fetchone()[0] == 'old'
    # A complete replacement changes one pointer, preserving the old generation.
    db.execute(publish, ('source', 'staging'))
    db.execute("UPDATE generations SET phase='complete' WHERE id='staging'")
    db.commit()
    assert reader.execute(read, ('source',)).fetchone()[0] == 'staging'
    assert db.execute('SELECT COUNT(*) FROM generations').fetchone()[0] == 2
    reader.close()
    db.close()
# Upgrade both v1 variants that shipped: with and without cached facets.
migrations = [sql for sql in statements if sql.startswith('ALTER TABLE')]
assert len(migrations) == 2
for has_facets in (False, True):
    db = sqlite3.connect(':memory:')
    legacy = schema[0].replace(', error TEXT', '')
    if not has_facets:
        legacy = legacy.replace(", facets TEXT NOT NULL DEFAULT '{}'", '')
    db.execute(legacy)
    db.execute("INSERT INTO generations(id,addon,version,config,created,phase,seen) VALUES('preserve','source','1','config',1,'building','[]')")
    for sql in migrations:
        column = sql.split('ADD COLUMN ', 1)[1].split(' ', 1)[0]
        columns = {row[1] for row in db.execute('PRAGMA table_info(generations)')}
        if column not in columns:
            db.execute(sql)
    assert db.execute("SELECT id,facets,error FROM generations").fetchone() == ('preserve', '{}', None)
    db.close()
print('SQLite catalogue checks passed')
