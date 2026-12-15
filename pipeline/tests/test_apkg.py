import zipfile
from pathlib import Path

import pytest
from apkg_factory import make_apkg, make_apkg_types

from margin_pipeline.apkg import Note, PackageError, read_package

NEWEST_FORMAT = (
    "This deck uses the newest Anki format. "
    "Re-export it from Anki with 'Support older Anki versions' ticked."
)


def test_notes_round_trip(tmp_path: Path) -> None:
    path = make_apkg(
        tmp_path / "deck.apkg",
        [{"Word": "afraid", "Meaning": "scared"}, {"Word": "brave", "Meaning": "bold"}],
        note_type="Vocab",
        fields=["Word", "Meaning"],
        guids=["g-afraid", "g-brave"],
    )
    package = read_package(path)
    assert sorted(package.notes, key=lambda n: n.id) == [
        Note(1000, "g-afraid", "Vocab", {"Word": "afraid", "Meaning": "scared"}),
        Note(1001, "g-brave", "Vocab", {"Word": "brave", "Meaning": "bold"}),
    ]
    assert package.media == {}


def test_anki21_wins_over_dummy_anki2(tmp_path: Path) -> None:
    path = make_apkg(
        tmp_path / "deck.apkg",
        [{"Word": "afraid"}],
        fields=["Word"],
        dummy_anki2=True,
    )
    package = read_package(path)
    assert [n.fields for n in package.notes] == [{"Word": "afraid"}]


def test_reads_plain_anki2(tmp_path: Path) -> None:
    path = make_apkg(
        tmp_path / "deck.apkg",
        [{"Word": "afraid"}],
        fields=["Word"],
        collection="collection.anki2",
    )
    assert [n.fields for n in read_package(path).notes] == [{"Word": "afraid"}]


def test_anki21b_only_is_rejected(tmp_path: Path) -> None:
    path = tmp_path / "deck.apkg"
    with zipfile.ZipFile(path, "w") as zf:
        zf.writestr("collection.anki21b", b"zstd bytes")
        zf.writestr("meta", b"")
        zf.writestr("media", b"")
    with pytest.raises(PackageError) as error:
        read_package(path)
    assert str(error.value) == NEWEST_FORMAT


def test_anki21b_with_dummy_anki2_is_rejected(tmp_path: Path) -> None:
    # Anki's latest-format export ships a placeholder collection.anki2.
    path = make_apkg(
        tmp_path / "deck.apkg",
        [{"Front": "Please update Anki to read this deck."}],
        fields=["Front"],
        collection="collection.anki2",
    )
    with zipfile.ZipFile(path, "a") as zf:
        zf.writestr("collection.anki21b", b"zstd bytes")
    with pytest.raises(PackageError) as error:
        read_package(path)
    assert str(error.value) == NEWEST_FORMAT


def test_not_a_collection_is_rejected(tmp_path: Path) -> None:
    path = tmp_path / "deck.apkg"
    with zipfile.ZipFile(path, "w") as zf:
        zf.writestr("readme.txt", "nothing here")
    with pytest.raises(PackageError):
        read_package(path)


def test_media_is_read_lazily_by_file_name(tmp_path: Path) -> None:
    path = make_apkg(
        tmp_path / "deck.apkg",
        [{"Word": "afraid"}],
        fields=["Word"],
        media={"afraid.mp3": b"audio-bytes", "pic.jpg": b"image-bytes"},
    )
    package = read_package(path)
    assert set(package.media) == {"afraid.mp3", "pic.jpg"}
    assert package.media["afraid.mp3"]() == b"audio-bytes"
    assert package.media["pic.jpg"]() == b"image-bytes"
    # Callables work repeatedly and independently of order.
    assert package.media["afraid.mp3"]() == b"audio-bytes"


def test_two_note_types_are_both_exposed(tmp_path: Path) -> None:
    path = make_apkg_types(
        tmp_path / "deck.apkg",
        [
            ("Vocab", ["Word"], [{"Word": "afraid"}]),
            ("Phrase", ["Text", "Gloss"], [{"Text": "look after", "Gloss": "care for"}]),
        ],
    )
    notes = {n.note_type: n for n in read_package(path).notes}
    assert set(notes) == {"Vocab", "Phrase"}
    assert notes["Vocab"].fields == {"Word": "afraid"}
    assert notes["Phrase"].fields == {"Text": "look after", "Gloss": "care for"}
