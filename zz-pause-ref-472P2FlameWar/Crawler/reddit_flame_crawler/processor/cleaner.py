import re
from typing import Optional


MD_LINK = re.compile(r"\[(?P<text>[^\]]+)\]\((?P<url>[^)]+)\)")
CODE_BLOCK = re.compile(r"```[\s\S]*?```", re.MULTILINE)
INLINE_CODE = re.compile(r"`[^`]+`")
QUOTES = re.compile(r"(^>|\n>).*", re.MULTILINE)
MULTISPACE = re.compile(r"\s+")


def _strip_special_tokens(text: str) -> str:
    text = CODE_BLOCK.sub(" ", text)
    text = INLINE_CODE.sub(" ", text)
    text = QUOTES.sub(" ", text)
    text = MD_LINK.sub(lambda m: m.group("text"), text)
    text = text.replace("[deleted]", " ")
    text = text.replace("[removed]", " ")
    text = MULTISPACE.sub(" ", text).strip()
    return text


def clean_text(text: Optional[str]) -> str:
    if not text:
        return ""
    return _strip_special_tokens(text)
