"""Per-course TOML config: which Anki fields map to which card parts."""

import re
import tomllib
from dataclasses import dataclass
from pathlib import Path

FIELD_KEYS = (
    "word",
    "meaning",
    "example",
    "translation",
    "ipa",
    "word_audio",
    "meaning_audio",
    "example_audio",
    "image",
)
REQUIRED_FIELDS = ("word", "meaning", "example")
REQUIRED_KEYS = ("id", "title", "deck", "language", "license")
ID_PATTERN = re.compile(r"^[a-z0-9-]+$")


class ConfigError(Exception):
    """The course config is missing something or has something wrong."""


@dataclass(frozen=True)
class FieldMap:
    field: str
    before: str | None
    after: str | None


@dataclass(frozen=True)
class CourseConfig:
    id: str
    title: str
    deck: Path
    language: str
    translation: str | None
    license: str
    test_only: bool
    note_type: str | None
    order: str | None
    fields: dict[str, FieldMap]


def load_config(path: Path, root: Path) -> CourseConfig:
    """Read a course TOML. `deck` is resolved against `root` (the pipeline folder)."""
    try:
        data = tomllib.loads(path.read_text(encoding="utf-8"))
    except tomllib.TOMLDecodeError as error:
        raise ConfigError(f"{path}: not valid TOML: {error}") from error

    for key in REQUIRED_KEYS:
        if key not in data:
            raise ConfigError(f"{path}: missing required key '{key}'")
    if not isinstance(data["id"], str) or not ID_PATTERN.match(data["id"]):
        raise ConfigError(
            f"{path}: id must use only lowercase letters, digits and '-': {data['id']!r}"
        )

    raw_fields = data.get("fields")
    if not isinstance(raw_fields, dict):
        raise ConfigError(f"{path}: missing [fields] section")
    for key in raw_fields:
        if key not in FIELD_KEYS:
            raise ConfigError(
                f"{path}: unknown field key '{key}' (allowed: {', '.join(FIELD_KEYS)})"
            )
    for key in REQUIRED_FIELDS:
        if key not in raw_fields:
            raise ConfigError(f"{path}: [fields] is missing required '{key}'")
    fields = {key: _field_map(path, key, value) for key, value in raw_fields.items()}

    return CourseConfig(
        id=data["id"],
        title=data["title"],
        deck=root / data["deck"],
        language=data["language"],
        translation=data.get("translation"),
        license=data["license"],
        test_only=data.get("test_only", False),
        note_type=data.get("note_type"),
        order=data.get("order"),
        fields=fields,
    )


def _field_map(path: Path, key: str, value: object) -> FieldMap:
    if isinstance(value, str):
        return FieldMap(value, None, None)
    if not isinstance(value, dict) or not isinstance(value.get("field"), str):
        raise ConfigError(
            f"{path}: fields.{key} must be a field name or {{ field, before | after }}"
        )
    before = value.get("before")
    after = value.get("after")
    if before is not None and after is not None:
        raise ConfigError(f"{path}: fields.{key} has both 'before' and 'after'")
    return FieldMap(value["field"], before, after)
