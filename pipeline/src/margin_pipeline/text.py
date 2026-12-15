"""Pure text helpers: clean Anki field text and find the word to blank out."""

import html
import re
from html.entities import codepoint2name
from typing import Literal

_CLOZE = re.compile(r"\{\{c\d+::(.*?)(?:::.*?)?\}\}", re.DOTALL)
_SOUND = re.compile(r"\[sound:([^\]]*)\]")
_BLOCK_TAG = re.compile(r"</?(?:br|div|p|li|ul|ol|tr|td|h[1-6])\b[^>]*>", re.IGNORECASE)
_TAG = re.compile(r"<[^>]*>")
_IMG_SRC = re.compile(
    r"""<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))""",
    re.IGNORECASE,
)
_TOKEN = re.compile(r"[A-Za-z]+(?:'[A-Za-z]+)*")
_SUFFIXES = ("s", "es", "ed", "d", "ing", "er", "est", "ly")


def clean(raw: str) -> str:
    """Plain text of a field: no cloze marks, tags, entities or [sound:] tags."""
    text = _CLOZE.sub(lambda m: m.group(1), raw)
    text = _SOUND.sub("", text)
    text = _BLOCK_TAG.sub(" ", text)
    text = _TAG.sub("", text)
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def _char_pattern(char: str) -> str:
    """Match one character written literally or as an HTML entity."""
    code = ord(char)
    options = [re.escape(char), f"&#0*{code};", f"&#[xX]0*{code:x};"]
    if code in codepoint2name:
        options.append(f"&{codepoint2name[code]};")
    return "(?:" + "|".join(options) + ")"


def split_part(raw: str, sep: str, side: Literal["before", "after"]) -> str | None:
    """The raw text before or after the first separator, or None if absent."""
    match = re.search("".join(_char_pattern(c) for c in sep), raw)
    if match is None:
        return None
    return raw[: match.start()] if side == "before" else raw[match.end() :]


def cloze_text(raw: str) -> str | None:
    """Text of the first {{cN::text::hint}} mark, cleaned, or None."""
    match = _CLOZE.search(raw)
    if match is None:
        return None
    return clean(match.group(1)) or None


def _forms(word: str) -> set[str]:
    forms = {word}
    for suffix in _SUFFIXES:
        forms.add(word + suffix)
        forms.add(word + word[-1] + suffix)
        if word.endswith("y"):
            forms.add(word[:-1] + "i" + suffix)
        if word.endswith("e"):
            forms.add(word[:-1] + suffix)
    return forms


def find_word(text: str, word: str) -> str | None:
    """The first stretch of `text` that is a form of `word`, as written there.

    The first word of `word` may be inflected; any following words must match
    exactly and sit right after it, separated only by whitespace.
    """
    parts = word.lower().split()
    if not parts:
        return None
    first_forms = _forms(parts[0])
    tokens = list(_TOKEN.finditer(text))
    for i, token in enumerate(tokens):
        if token.group().lower() not in first_forms:
            continue
        last = token
        for offset, part in enumerate(parts[1:], start=1):
            if i + offset >= len(tokens):
                break
            nxt = tokens[i + offset]
            gap = text[last.end() : nxt.start()]
            if nxt.group().lower() != part or not gap or gap.strip():
                break
            last = nxt
        else:
            return text[token.start() : last.end()]
    return None


def sound_ref(raw: str) -> str | None:
    """File name in the first [sound:name] tag, or None."""
    match = _SOUND.search(raw)
    return (match.group(1).strip() or None) if match else None


def image_ref(raw: str) -> str | None:
    """File name in the first <img src=…> tag (any quotes), or None."""
    match = _IMG_SRC.search(raw)
    if match is None:
        return None
    return (match.group(1) or match.group(2) or match.group(3) or "").strip() or None
