import hashlib
import json
from pathlib import Path

import pytest

from apkg_factory import make_apkg
from margin_pipeline.build import BuildError, build_course
from margin_pipeline.cli import main
from margin_pipeline.config import CourseConfig, FieldMap

SCHEMA = (
    Path(__file__).resolve().parents[2]
    / "apps/web/src/lib/courses/course.schema.json"
)

FIELDS = [
    "№",
    "Keyword",
    "Short Vietnamese",
    "Keyword_Sound",
    "Image",
    "Transcription",
    "Explanation",
    "Meaning_Sound",
    "Example_Sound",
]

MAPPING = {
    "word": FieldMap("Keyword", None, None),
    "meaning": FieldMap("Explanation", "→", None),
    "example": FieldMap("Explanation", None, "→"),
    "translation": FieldMap("Short Vietnamese", None, None),
    "ipa": FieldMap("Transcription", None, None),
    "word_audio": FieldMap("Keyword_Sound", None, None),
    "meaning_audio": FieldMap("Meaning_Sound", None, None),
    "example_audio": FieldMap("Example_Sound", None, None),
    "image": FieldMap("Image", None, None),
}


def note(
    n: int,
    word: str,
    explanation: str,
    **extra: str,
) -> dict[str, str]:
    return {
        "№": str(n),
        "Keyword": word,
        "Short Vietnamese": f"vi-{word}",
        "Transcription": f"/{word}/",
        "Explanation": explanation,
        **extra,
    }


GOOD = [
    note(
        3,
        "afraid",
        "When someone is {{c1::afraid}}, they feel fear. → "
        "I was {{c1::afraid}} of the dog.",
    ),
    note(1, "arrive", "to reach a place → We arrived at the station."),
    note(2, "stop", "to end a move → The car stopped at the light."),
]


def config(tmp_path: Path, **overrides: object) -> CourseConfig:
    values: dict[str, object] = {
        "id": "mini",
        "title": "Mini",
        "deck": tmp_path / "mini.apkg",
        "language": "en",
        "translation": "vi",
        "license": "Own work",
        "test_only": False,
        "note_type": None,
        "order": "№",
        "fields": MAPPING,
    }
    values.update(overrides)
    return CourseConfig(**values)  # type: ignore[arg-type]


def build(tmp_path: Path, notes, media=None, **overrides):
    make_apkg(tmp_path / "mini.apkg", notes, fields=FIELDS, media=media or {})
    result = build_course(config(tmp_path, **overrides), tmp_path / "out", SCHEMA)
    out = tmp_path / "out" / "mini"
    return result, json.loads((out / "course.json").read_text(encoding="utf-8")), out


def test_good_and_bad_notes(tmp_path: Path) -> None:
    notes = [
        *GOOD,
        note(4, "afraid", "scared → She went home early."),
        note(5, "brave", "not afraid, no arrow here"),
    ]
    result, course, out = build(tmp_path, notes)
    assert result.cards == 3
    reasons = sorted(reason for _, reason in result.left_out)
    assert reasons == ["missing meaning", "word not found in example"]
    assert len(course["cards"]) == 3
    report = (out / "report.txt").read_text(encoding="utf-8")
    assert "\tafraid\tword not found in example" in report
    assert "\tbrave\tmissing meaning" in report


def test_order_follows_number_column(tmp_path: Path) -> None:
    _, course, _ = build(tmp_path, GOOD)
    assert [c["word"] for c in course["cards"]] == ["arrive", "stop", "afraid"]


def test_non_numeric_order_goes_last_with_warning(tmp_path: Path) -> None:
    notes = [
        note(0, "stop", "to end a move → The car stopped at the light.")
        | {"№": "x"},
        *GOOD[1:2],
    ]
    result, course, _ = build(tmp_path, notes)
    assert [c["word"] for c in course["cards"]] == ["arrive", "stop"]
    assert any("№" in w for w in result.warnings)


def test_order_falls_back_to_note_id(tmp_path: Path) -> None:
    _, course, _ = build(tmp_path, GOOD, order=None)
    assert [c["word"] for c in course["cards"]] == ["afraid", "arrive", "stop"]


def test_words_from_cloze_marks(tmp_path: Path) -> None:
    notes = [
        note(
            1,
            "afraid",
            "When someone is {{c1::afraid}}, they feel fear. → "
            "I was {{c1::scared}} but also afraid.",
        )
    ]
    _, course, _ = build(tmp_path, notes)
    card = course["cards"][0]
    assert card["exampleWord"] == "scared"
    assert card["meaningWord"] == "afraid"
    assert card["meaning"] == "When someone is afraid, they feel fear."
    assert card["example"] == "I was scared but also afraid."


def test_word_found_when_no_cloze(tmp_path: Path) -> None:
    _, course, _ = build(tmp_path, GOOD)
    by_word = {c["word"]: c for c in course["cards"]}
    assert by_word["arrive"]["exampleWord"] == "arrived"
    assert by_word["arrive"]["meaningWord"] is None


def test_card_fields_and_course_fields(tmp_path: Path) -> None:
    _, course, _ = build(tmp_path, GOOD, test_only=True, license="Own work")
    assert course["format"] == 1
    assert course["testOnly"] is True
    assert course["license"] == "Own work"
    assert course["translation"] == "vi"
    card = course["cards"][0]
    assert card["id"] == "guid1"
    assert card["translation"] == "vi-arrive"
    assert card["ipa"] == "/arrive/"
    assert card["image"] is None and card["wordAudio"] is None


def test_media_hashed_and_deduplicated(tmp_path: Path) -> None:
    mp3 = b"same audio bytes"
    notes = [
        note(
            1,
            "arrive",
            "to reach a place → We arrived at the station.",
            Keyword_Sound="[sound:A.MP3]",
            Example_Sound="[sound:b.mp3]",
            Image='<img src="pic.jpg">',
        ),
        note(
            2,
            "stop",
            "to end a move → The car stopped at the light.",
            Keyword_Sound="[sound:c.mp3]",
        ),
    ]
    media = {"A.MP3": mp3, "b.mp3": mp3, "c.mp3": b"other", "pic.jpg": b"jpgdata"}
    result, course, out = build(tmp_path, notes, media)
    digest = hashlib.sha256(mp3).hexdigest()
    card = course["cards"][0]
    assert card["wordAudio"] == f"{digest}.mp3"
    assert card["exampleAudio"] == f"{digest}.mp3"
    assert card["image"] == f"{hashlib.sha256(b'jpgdata').hexdigest()}.jpg"
    files = sorted(p.name for p in (out / "media").iterdir())
    assert len(files) == 3
    assert (out / "media" / f"{digest}.mp3").read_bytes() == mp3
    assert result.media == 3


def test_missing_media_file_is_null_with_warning(tmp_path: Path) -> None:
    notes = [
        note(
            1,
            "arrive",
            "to reach a place → We arrived at the station.",
            Keyword_Sound="[sound:gone.mp3]",
        )
    ]
    result, course, _ = build(tmp_path, notes)
    assert course["cards"][0]["wordAudio"] is None
    assert any("gone.mp3" in w for w in result.warnings)


def test_media_without_extension_is_null_with_warning(tmp_path: Path) -> None:
    notes = [
        note(
            1,
            "arrive",
            "to reach a place → We arrived at the station.",
            Keyword_Sound="[sound:noext]",
        )
    ]
    result, course, _ = build(tmp_path, notes, {"noext": b"x"})
    assert course["cards"][0]["wordAudio"] is None
    assert any("noext" in w for w in result.warnings)


def test_validates_against_real_schema(tmp_path: Path) -> None:
    import jsonschema

    _, course, _ = build(tmp_path, GOOD)
    jsonschema.validate(course, json.loads(SCHEMA.read_text(encoding="utf-8")))


def test_duplicate_guid_keeps_first(tmp_path: Path) -> None:
    make_apkg(
        tmp_path / "mini.apkg", GOOD[1:], fields=FIELDS, guids=["same", "same"]
    )
    result = build_course(config(tmp_path), tmp_path / "out", SCHEMA)
    assert result.cards == 1
    assert [r for _, r in result.left_out] == ["duplicate id"]


def test_rebuild_replaces_stale_files(tmp_path: Path) -> None:
    out = tmp_path / "out" / "mini"
    (out / "media").mkdir(parents=True)
    (out / "media" / "stale.mp3").write_bytes(b"old")
    (out / "old.txt").write_text("old")
    build(tmp_path, GOOD)
    assert not (out / "media" / "stale.mp3").exists()
    assert not (out / "old.txt").exists()


def test_all_notes_failing_raises(tmp_path: Path) -> None:
    make_apkg(
        tmp_path / "mini.apkg",
        [note(1, "afraid", "scared → She went home.")],
        fields=FIELDS,
    )
    with pytest.raises(BuildError):
        build_course(config(tmp_path), tmp_path / "out", SCHEMA)


def test_cli_unknown_course_exits_1(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    code = main(["build", "nope"], root=tmp_path)
    assert code == 1
    assert "nope" in capsys.readouterr().err


def test_cli_builds_and_prints_summary(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    make_apkg(tmp_path / "mini.apkg", GOOD, fields=FIELDS)
    (tmp_path / "courses").mkdir()
    (tmp_path / "courses" / "mini.toml").write_text(
        'id = "mini"\ntitle = "Mini"\ndeck = "mini.apkg"\nlanguage = "en"\n'
        'license = "Own work"\norder = "№"\n\n[fields]\nword = "Keyword"\n'
        'meaning = { field = "Explanation", before = "→" }\n'
        'example = { field = "Explanation", after = "→" }\n',
        encoding="utf-8",
    )
    code = main(["build", "mini"], root=tmp_path, schema_path=SCHEMA)
    assert code == 0
    assert "Built mini: 3 cards, 0 left out, 0 media files, 0 warnings" in (
        capsys.readouterr().out
    )


MEDIA_NOTES = [
    note(
        1,
        "arrive",
        "to reach a place → We arrived at the station.",
        Keyword_Sound="[sound:a.mp3]",
        Example_Sound="[sound:b.mp3]",
    ),
    note(
        2,
        "stop",
        "to end a move → The car stopped at the light.",
        Keyword_Sound="[sound:c.mp3]",
    ),
]
MEDIA_FILES = {"a.mp3": b"aaa", "b.mp3": b"bbb", "c.mp3": b"ccc"}


def fail_second_write(monkeypatch: pytest.MonkeyPatch) -> None:
    real = Path.write_bytes
    calls: list[Path] = []

    def write_bytes(self: Path, data: bytes) -> int:
        calls.append(self)
        if len(calls) == 2:
            raise OSError(28, "No space left on device")
        return real(self, data)

    monkeypatch.setattr(Path, "write_bytes", write_bytes)


def test_failed_build_keeps_previous_output(tmp_path: Path) -> None:
    _, _, out = build(tmp_path, GOOD)
    before = sorted(p.name for p in out.rglob("*"))
    course_before = (out / "course.json").read_bytes()
    make_apkg(
        tmp_path / "mini.apkg",
        [note(1, "afraid", "scared → She went home.")],
        fields=FIELDS,
    )
    with pytest.raises(BuildError):
        build_course(config(tmp_path), tmp_path / "out", SCHEMA)
    assert sorted(p.name for p in out.rglob("*")) == before
    assert (out / "course.json").read_bytes() == course_before
    assert [p.name for p in (tmp_path / "out").iterdir()] == ["mini"]


def test_write_error_keeps_previous_output_and_cleans_up(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    _, _, out = build(tmp_path, GOOD)
    course_before = (out / "course.json").read_bytes()
    make_apkg(tmp_path / "mini.apkg", MEDIA_NOTES, fields=FIELDS, media=MEDIA_FILES)
    fail_second_write(monkeypatch)
    with pytest.raises(OSError):
        build_course(config(tmp_path), tmp_path / "out", SCHEMA)
    assert (out / "course.json").read_bytes() == course_before
    assert [p.name for p in (tmp_path / "out").iterdir()] == ["mini"]


def test_cli_reports_write_error_in_one_line(
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    make_apkg(tmp_path / "mini.apkg", MEDIA_NOTES, fields=FIELDS, media=MEDIA_FILES)
    (tmp_path / "courses").mkdir()
    (tmp_path / "courses" / "mini.toml").write_text(
        'id = "mini"\ntitle = "Mini"\ndeck = "mini.apkg"\nlanguage = "en"\n'
        'license = "Own work"\norder = "№"\n\n[fields]\nword = "Keyword"\n'
        'meaning = { field = "Explanation", before = "→" }\n'
        'example = { field = "Explanation", after = "→" }\n'
        'word_audio = "Keyword_Sound"\nexample_audio = "Example_Sound"\n',
        encoding="utf-8",
    )
    fail_second_write(monkeypatch)
    code = main(["build", "mini"], root=tmp_path, schema_path=SCHEMA)
    captured = capsys.readouterr()
    assert code == 1
    assert captured.err.startswith("Error: ")
    assert captured.err.count("\n") == 1
    assert "Traceback" not in captured.err
    assert not (tmp_path / "out" / "mini").exists()
    assert list((tmp_path / "out").iterdir()) == []
