from pathlib import Path

import pytest

from margin_pipeline.config import ConfigError, CourseConfig, FieldMap, load_config

VALID = """
id = "essential-words-1"
title = "4000 Essential English Words 1"
deck = "decks/4000-essential-1.apkg"
language = "en"
translation = "vi"
license = "Not licensed for students; local testing only"
test_only = true
note_type = "4000Book1"
order = "№"

[fields]
word = "Keyword"
meaning = { field = "Explanation", before = "→" }
example = { field = "Explanation", after = "→" }
translation = "Short Vietnamese"
ipa = "Transcription"
word_audio = "Keyword_Sound"
meaning_audio = "Meaning_Sound"
example_audio = "Example_Sound"
image = "Image"
"""

MINIMAL = """
id = "mini"
title = "Mini"
deck = "decks/mini.apkg"
language = "en"
license = "Own work"

[fields]
word = "W"
meaning = "M"
example = "E"
"""


def write(tmp_path: Path, text: str) -> Path:
    path = tmp_path / "course.toml"
    path.write_text(text, encoding="utf-8")
    return path


def test_full_config_loads(tmp_path: Path) -> None:
    config = load_config(write(tmp_path, VALID), tmp_path)
    assert config == CourseConfig(
        id="essential-words-1",
        title="4000 Essential English Words 1",
        deck=tmp_path / "decks/4000-essential-1.apkg",
        language="en",
        translation="vi",
        license="Not licensed for students; local testing only",
        test_only=True,
        note_type="4000Book1",
        order="№",
        fields={
            "word": FieldMap("Keyword", None, None),
            "meaning": FieldMap("Explanation", "→", None),
            "example": FieldMap("Explanation", None, "→"),
            "translation": FieldMap("Short Vietnamese", None, None),
            "ipa": FieldMap("Transcription", None, None),
            "word_audio": FieldMap("Keyword_Sound", None, None),
            "meaning_audio": FieldMap("Meaning_Sound", None, None),
            "example_audio": FieldMap("Example_Sound", None, None),
            "image": FieldMap("Image", None, None),
        },
    )


def test_defaults_for_optional_keys(tmp_path: Path) -> None:
    config = load_config(write(tmp_path, MINIMAL), tmp_path)
    assert config.translation is None
    assert config.test_only is False
    assert config.note_type is None
    assert config.order is None
    assert set(config.fields) == {"word", "meaning", "example"}


@pytest.mark.parametrize("key", ["id", "title", "deck", "language", "license"])
def test_missing_required_key(tmp_path: Path, key: str) -> None:
    text = "\n".join(
        line for line in MINIMAL.splitlines() if not line.startswith(f"{key} =")
    )
    with pytest.raises(ConfigError, match=key):
        load_config(write(tmp_path, text), tmp_path)


@pytest.mark.parametrize("bad", ["Bad_Id", "has space", "UPPER", ""])
def test_bad_id(tmp_path: Path, bad: str) -> None:
    text = MINIMAL.replace('id = "mini"', f'id = "{bad}"')
    with pytest.raises(ConfigError, match="id"):
        load_config(write(tmp_path, text), tmp_path)


def test_unknown_field_key(tmp_path: Path) -> None:
    text = MINIMAL + 'colour = "C"\n'
    with pytest.raises(ConfigError, match="colour"):
        load_config(write(tmp_path, text), tmp_path)


@pytest.mark.parametrize("missing", ["word", "meaning", "example"])
def test_missing_required_field(tmp_path: Path, missing: str) -> None:
    text = "\n".join(
        line for line in MINIMAL.splitlines() if not line.startswith(f"{missing} =")
    )
    with pytest.raises(ConfigError, match=missing):
        load_config(write(tmp_path, text), tmp_path)


def test_before_and_after_together(tmp_path: Path) -> None:
    text = MINIMAL.replace(
        'meaning = "M"', 'meaning = { field = "M", before = "a", after = "b" }'
    )
    with pytest.raises(ConfigError, match="before"):
        load_config(write(tmp_path, text), tmp_path)
