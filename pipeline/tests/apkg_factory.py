"""Builds made-up legacy Anki packages for tests. Never real deck content."""

import json
import sqlite3
import tempfile
import zipfile
from pathlib import Path

# (note type name, field names, notes keyed by field name)
NoteTypeSpec = tuple[str, list[str], list[dict[str, str]]]


def make_apkg(
    path: Path,
    notes: list[dict[str, str]],
    *,
    note_type: str = "Test",
    fields: list[str],
    media: dict[str, bytes] = {},
    collection: str = "collection.anki21",
    dummy_anki2: bool = False,
    guids: list[str] | None = None,
) -> Path:
    """Write an .apkg at `path`. Each note is a dict keyed by field name."""
    return make_apkg_types(
        path,
        [(note_type, fields, notes)],
        media=media,
        collection=collection,
        dummy_anki2=dummy_anki2,
        guids=guids,
    )


def make_apkg_types(
    path: Path,
    note_types: list[NoteTypeSpec],
    *,
    media: dict[str, bytes] = {},
    collection: str = "collection.anki21",
    dummy_anki2: bool = False,
    guids: list[str] | None = None,
) -> Path:
    """Like make_apkg, for a deck with several note types."""
    with tempfile.TemporaryDirectory() as tmp:
        db_path = Path(tmp) / "collection.db"
        _write_collection(db_path, note_types, guids)
        db_bytes = db_path.read_bytes()
        dummy_bytes = b""
        if dummy_anki2:
            dummy_path = Path(tmp) / "dummy.db"
            dummy_note = {"Front": "Please update Anki to read this deck."}
            _write_collection(
                dummy_path, [("Basic", ["Front", "Back"], [dummy_note])], None
            )
            dummy_bytes = dummy_path.read_bytes()

    names = list(media)
    with zipfile.ZipFile(path, "w") as zf:
        zf.writestr(collection, db_bytes)
        if dummy_anki2:
            zf.writestr("collection.anki2", dummy_bytes)
        zf.writestr("media", json.dumps({str(i): n for i, n in enumerate(names)}))
        for i, name in enumerate(names):
            zf.writestr(str(i), media[name])
    return path


def _write_collection(
    db_path: Path, note_types: list[NoteTypeSpec], guids: list[str] | None
) -> None:
    models = {
        str(mid): {
            "name": name,
            "flds": [{"name": f, "ord": i} for i, f in enumerate(fields)],
        }
        for mid, (name, fields, _) in enumerate(note_types, start=1)
    }
    con = sqlite3.connect(db_path)
    try:
        con.execute("CREATE TABLE col (id integer primary key, models text not null)")
        con.execute(
            "CREATE TABLE notes (id integer primary key, guid text not null,"
            " mid integer not null, mod integer not null, usn integer not null,"
            " tags text not null, flds text not null, sfld text not null,"
            " csum integer not null, flags integer not null, data text not null)"
        )
        con.execute("INSERT INTO col VALUES (1, ?)", (json.dumps(models),))
        index = 0
        for mid, (_, fields, notes) in enumerate(note_types, start=1):
            for note in notes:
                flds = "\x1f".join(note.get(f, "") for f in fields)
                guid = guids[index] if guids else f"guid{index}"
                con.execute(
                    "INSERT INTO notes VALUES (?, ?, ?, 0, 0, '', ?, '', 0, 0, '')",
                    (1000 + index, guid, mid, flds),
                )
                index += 1
        con.commit()
    finally:
        con.close()
