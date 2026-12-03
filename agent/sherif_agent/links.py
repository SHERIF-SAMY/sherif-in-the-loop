"""Fixed link registry. The model picks topics; the URLs always come from here."""

from __future__ import annotations

from .kb import Lang, load


def registry() -> dict[str, dict]:
    return load()["links"]


def topics() -> list[str]:
    return list(registry())


def get_links(names: list[str], lang: Lang) -> list[dict]:
    reg = registry()
    out = []
    for name in dict.fromkeys(names):  # keep order, drop duplicates
        if name in reg:
            out.append({"topic": name, "label": reg[name]["label"][lang], "url": reg[name]["url"]})
    return out
