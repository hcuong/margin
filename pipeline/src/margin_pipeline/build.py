"""Build a course folder (course.json + media) from an Anki package and a config."""

import hashlib
import json
import re
import shutil
from dataclasses import dataclass
from pathlib import Path

import jsonschema

from margin_pipeline.apkg import Note, Package, read_package
from margin_pipeline.config import CourseConfig, FieldMap
from margin_pipeline.text import (
    clean,
    cloze_text,
    find_word,
    image_ref,
    sound_ref,
    split_part,
)

MEDIA_EXTENSION = re.compile(r"^[a-z0-9]+$")


class BuildError(Exception):
    """The course can't be built."""


@dataclass(frozen=True)
class BuildResult:
    cards: int
    left_out: list[tuple[str, str]]  # (guid, reason)
    media: int
    warnings: list[str]


def build_course(config: CourseConfig, out_root: Path, schema_path: Path) -> BuildResult:
    """Write `out_root/<course id>/`, replacing what was there. Raises BuildError.

    Everything is written to a staging folder first and swapped in at the end,
    so a failed build leaves the previous output untouched.
    """
    package = read_package(config.deck)
    notes = _pick_notes(config, package)
    warnings: list[str] = []
    notes = _in_order(config, notes, warnings)

    staging = out_root / f".{config.id}.tmp"
    if staging.exists():
        shutil.rmtree(staging)
    (staging / "media").mkdir(parents=True)
    try:
        result = _build_into(config, package, notes, warnings, staging, schema_path)
        out = out_root / config.id
        if out.exists():
            shutil.rmtree(out)
        staging.rename(out)
    except BaseException:
        shutil.rmtree(staging, ignore_errors=True)
        raise
    return result


def _build_into(
    config: CourseConfig,
    package: Package,
    notes: list[Note],
    warnings: list[str],
    staging: Path,
    schema_path: Path,
) -> BuildResult:
    cards: list[dict[str, object]] = []
    left_out: list[tuple[str, str]] = []
    report_words: dict[str, str] = {}
    written: set[str] = set()  # media file names already in staging/media
    media_names: dict[str, str | None] = {}  # package file name -> media file name
    seen: set[str] = set()

    for note in notes:
        word = clean(_part(note, config.fields["word"]) or "")
        report_words[note.guid] = word
        card, reason = _card(note, config)
        if card is None:
            left_out.append((note.guid, reason))
            continue
        if note.guid in seen:
            left_out.append((note.guid, "duplicate id"))
            continue
        seen.add(note.guid)
        for key, json_key in MEDIA_KEYS.items():
            card[json_key] = _media(
                key,
                note,
                config.fields.get(key),
                package,
                staging / "media",
                written,
                media_names,
                warnings,
            )
        cards.append(card)

    if not cards:
        raise BuildError(
            f"No cards could be built from {config.deck} "
            f"({len(left_out)} left out; first reason: "
            f"{left_out[0][1] if left_out else 'no notes found'})"
        )

    course = {
        "format": 1,
        "id": config.id,
        "title": config.title,
        "language": config.language,
        "translation": config.translation,
        "license": config.license,
        "testOnly": config.test_only,
        "cards": cards,
    }
    schema = json.loads(schema_path.read_text(encoding="utf-8"))
    try:
        jsonschema.validate(course, schema)
    except jsonschema.ValidationError as error:
        raise BuildError(f"course.json does not match the schema (bug): {error.message}") from error

    (staging / "course.json").write_text(
        json.dumps(course, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (staging / "report.txt").write_text(
        _report(left_out, report_words, warnings), encoding="utf-8"
    )
    return BuildResult(
        cards=len(cards), left_out=left_out, media=len(written), warnings=warnings
    )


MEDIA_KEYS = {
    "word_audio": "wordAudio",
    "meaning_audio": "meaningAudio",
    "example_audio": "exampleAudio",
    "image": "image",
}


def _report(
    left_out: list[tuple[str, str]], words: dict[str, str], warnings: list[str]
) -> str:
    lines = ["Left out"]
    lines += [f"{guid}\t{words.get(guid, '')}\t{reason}" for guid, reason in left_out]
    lines += ["", "Warnings"]
    lines += warnings
    return "\n".join(lines) + "\n"


def _pick_notes(config: CourseConfig, package: Package) -> list[Note]:
    types = sorted({n.note_type for n in package.notes})
    if config.note_type is not None:
        notes = [n for n in package.notes if n.note_type == config.note_type]
        if not notes:
            raise BuildError(
                f"No notes of type '{config.note_type}' in {config.deck} "
                f"(found: {', '.join(types) or 'none'})"
            )
    elif len(types) > 1:
        raise BuildError(
            f"{config.deck} has several note types ({', '.join(types)}); "
            "set note_type in the course config"
        )
    else:
        notes = package.notes
    available = set(notes[0].fields) if notes else set()
    wanted = [config.order] if config.order else []
    wanted += [fm.field for fm in config.fields.values()]
    for name in wanted:
        if name not in available:
            raise BuildError(
                f"The deck has no field '{name}' (fields: {', '.join(sorted(available))})"
            )
    return notes


def _in_order(config: CourseConfig, notes: list[Note], warnings: list[str]) -> list[Note]:
    by_id = sorted(notes, key=lambda n: n.id)
    if config.order is None:
        return by_id
    numbered: list[tuple[float, int, Note]] = []
    rest: list[Note] = []
    for note in by_id:
        try:
            numbered.append((float(clean(note.fields[config.order])), note.id, note))
        except ValueError:
            rest.append(note)
            warnings.append(
                f"note {note.guid}: '{config.order}' is not a number "
                f"({note.fields[config.order]!r}); placed last"
            )
    numbered.sort(key=lambda item: item[:2])
    return [n for _, _, n in numbered] + rest


def _part(note: Note, field_map: FieldMap) -> str | None:
    """Raw text of a card part, or None if the field's separator is missing."""
    raw = note.fields[field_map.field]
    if field_map.before is not None:
        return split_part(raw, field_map.before, "before")
    if field_map.after is not None:
        return split_part(raw, field_map.after, "after")
    return raw


def _blank_word(raw_part: str, text: str, word: str) -> str | None:
    marked = cloze_text(raw_part)
    if marked is not None and marked in text:
        return marked
    return find_word(text, word)


def _card(note: Note, config: CourseConfig) -> tuple[dict[str, object] | None, str]:
    raw = {key: _part(note, config.fields[key]) for key in ("word", "meaning", "example")}
    text = {key: clean(value or "") for key, value in raw.items()}
    for key in ("word", "meaning", "example"):
        if not text[key]:
            return None, f"missing {key}"
    example_word = _blank_word(raw["example"] or "", text["example"], text["word"])
    if example_word is None:
        return None, "word not found in example"
    meaning_word = _blank_word(raw["meaning"] or "", text["meaning"], text["word"])

    card: dict[str, object] = {
        "id": note.guid,
        "word": text["word"],
        "meaning": text["meaning"],
        "example": text["example"],
        "exampleWord": example_word,
        "meaningWord": meaning_word,
    }
    for key in ("translation", "ipa"):
        field_map = config.fields.get(key)
        value = clean(_part(note, field_map) or "") if field_map else ""
        card[key] = value or None
    return card, ""


def _media(
    key: str,
    note: Note,
    field_map: FieldMap | None,
    package: Package,
    media_dir: Path,
    written: set[str],
    names: dict[str, str | None],
    warnings: list[str],
) -> str | None:
    """Copy a referenced media file into `media_dir`; return its hashed name."""
    if field_map is None:
        return None
    raw = note.fields[field_map.field]
    ref = image_ref(raw) if key == "image" else sound_ref(raw)
    if ref is None:
        return None
    if ref not in names:
        names[ref] = _hashed(ref, package, media_dir, written, warnings)
    return names[ref]


def _hashed(
    ref: str,
    package: Package,
    media_dir: Path,
    written: set[str],
    warnings: list[str],
) -> str | None:
    read = package.media.get(ref)
    if read is None:
        warnings.append(f"media file '{ref}' is not in the package; left empty")
        return None
    extension = Path(ref).suffix.lstrip(".").lower()
    if not MEDIA_EXTENSION.match(extension):
        warnings.append(f"media file '{ref}' has no usable extension; left empty")
        return None
    data = read()
    name = f"{hashlib.sha256(data).hexdigest()}.{extension}"
    if name not in written:
        (media_dir / name).write_bytes(data)
        written.add(name)
    return name
