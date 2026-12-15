"""Read legacy Anki packages (.apkg): notes with named fields, plus lazy media."""

import json
import sqlite3
import tempfile
import zipfile
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

NEWEST_FORMAT_MESSAGE = (
    "This deck uses the newest Anki format. "
    "Re-export it from Anki with 'Support older Anki versions' ticked."
)


class PackageError(Exception):
    """The package can't be read."""


@dataclass(frozen=True)
class Note:
    id: int
    guid: str
    note_type: str
    fields: dict[str, str]


@dataclass(frozen=True)
class Package:
    notes: list[Note]
    # Keyed by Anki file name. Each callable reads the file from the zip on demand.
    media: dict[str, Callable[[], bytes]]


def read_package(path: Path) -> Package:
    try:
        with zipfile.ZipFile(path) as zf:
            names = set(zf.namelist())
            # Modern Anki's "older versions" export keeps the real data in
            # collection.anki21 (plus a dummy collection.anki2), so anki21 wins.
            # The newest-format export has anki21b plus a dummy collection.anki2,
            # so anki21b must be checked before falling back to anki2.
            if "collection.anki21" in names:
                collection = "collection.anki21"
            elif "collection.anki21b" in names:
                raise PackageError(NEWEST_FORMAT_MESSAGE)
            elif "collection.anki2" in names:
                collection = "collection.anki2"
            else:
                raise PackageError(f"{path}: no Anki collection found in the package")
            notes = _read_notes(zf.read(collection))
            media_map = json.loads(zf.read("media")) if "media" in names else {}
    except zipfile.BadZipFile as error:
        raise PackageError(f"{path}: not a zip file") from error
    except (json.JSONDecodeError, sqlite3.DatabaseError) as error:
        raise PackageError(f"{path}: damaged package: {error}") from error

    media = {
        file_name: _media_reader(path, entry) for entry, file_name in media_map.items()
    }
    return Package(notes=notes, media=media)


def _media_reader(path: Path, entry: str) -> Callable[[], bytes]:
    def read() -> bytes:
        with zipfile.ZipFile(path) as zf:
            return zf.read(entry)

    return read


def _read_notes(collection_bytes: bytes) -> list[Note]:
    # sqlite3 can't open a database inside a zip, so write it to a temp folder.
    with tempfile.TemporaryDirectory() as tmp:
        db_path = Path(tmp) / "collection.db"
        db_path.write_bytes(collection_bytes)
        con = sqlite3.connect(db_path)
        try:
            (models_json,) = con.execute("SELECT models FROM col").fetchone()
            models = json.loads(models_json)
            rows = con.execute("SELECT id, guid, mid, flds FROM notes").fetchall()
        finally:
            con.close()

    layouts: dict[int, tuple[str, list[str]]] = {
        int(mid): (
            model["name"],
            [f["name"] for f in sorted(model["flds"], key=lambda f: f["ord"])],
        )
        for mid, model in models.items()
    }
    notes = []
    for note_id, guid, mid, flds in rows:
        if mid not in layouts:
            raise PackageError(f"note {guid} uses an unknown note type ({mid})")
        note_type, field_names = layouts[mid]
        values = flds.split("\x1f")
        notes.append(
            Note(
                id=note_id,
                guid=guid,
                note_type=note_type,
                fields=dict(zip(field_names, values, strict=False)),
            )
        )
    return notes
