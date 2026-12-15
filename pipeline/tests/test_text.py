import pytest

from margin_pipeline.text import (
    clean,
    cloze_text,
    find_word,
    image_ref,
    sound_ref,
    split_part,
)


def test_clean_strips_cloze_tags_entities_sound_and_whitespace():
    raw = "<div>When someone is {{c1::afraid::adj}}, they&nbsp;feel fear.</div> [sound:a.mp3]"
    assert clean(raw) == "When someone is afraid, they feel fear."


def test_clean_keeps_words_apart_across_block_tags():
    assert clean("<div>one</div><div>two<br>three</div>") == "one two three"


def test_clean_leaves_words_joined_across_inline_tags():
    assert clean("<b>afraid</b>s") == "afraids"


def test_split_part_after_and_before():
    assert clean(split_part("A {{c1::x}} → B", "→", "after")) == "B"
    assert clean(split_part("A &rarr; B", "→", "before")) == "A"


def test_split_part_matches_numeric_entities():
    assert clean(split_part("A &#8594; B", "→", "after")) == "B"
    assert clean(split_part("A &#x2192; B", "→", "after")) == "B"


def test_split_part_splits_at_the_first_separator():
    assert clean(split_part("A → B → C", "→", "before")) == "A"
    assert clean(split_part("A → B → C", "→", "after")) == "B → C"


def test_split_part_without_separator_is_none():
    assert split_part("no arrow here", "→", "before") is None
    assert split_part("no arrow here", "→", "after") is None


def test_cloze_text_returns_first_cloze():
    assert cloze_text("<div>To {{c1::agree}} is…") == "agree"
    assert cloze_text("{{c1::first::hint}} and {{c2::second}}") == "first"


def test_cloze_text_without_cloze_is_none():
    assert cloze_text("nothing to blank") is None


@pytest.mark.parametrize(
    ("text", "word", "expected"),
    [
        ("We arrived at noon.", "arrive", "arrived"),
        ("She is studying.", "study", "studying"),
        ("He studies.", "study", "studies"),
        ("It stopped.", "stop", "stopped"),
        ("Arrive early.", "arrive", "Arrive"),
        ("We are arriving now.", "arrive", "arriving"),
        ("She looked after him.", "look after", "looked after"),
        ("He went home.", "go", None),
        ("a cargo ship", "car", None),
        ("She looked at him after lunch.", "look after", None),
        ("She said 'arrive' twice.", "arrive", "arrive"),
    ],
)
def test_find_word(text, word, expected):
    assert find_word(text, word) == expected


def test_sound_ref_and_image_ref():
    assert sound_ref("[sound:4000B1_afraid.mp3]") == "4000B1_afraid.mp3"
    assert sound_ref("no sound") is None
    assert image_ref("<img src='a.jpg'>") == "a.jpg"
    assert image_ref('<img class="x" src="b.png">') == "b.png"
    assert image_ref("<img src=c.gif>") == "c.gif"
    assert image_ref("no image") is None
