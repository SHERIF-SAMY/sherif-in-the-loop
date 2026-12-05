from sherif_agent.clean import StreamCleaner, clean


def stream(text: str, size: int = 3) -> str:
    c = StreamCleaner()
    out = "".join(c.feed(text[i : i + size]) for i in range(0, len(text), size))
    return out + c.flush()


def test_removes_bold_urls_and_pseudo_tool_calls():
    raw = 'وصل لـ **80.9 %** دقة. الكود على https://github.com/SHERIF-SAMY/x [get_links topics=["renthub"]] شوف الكارت.'
    out = stream(raw)
    assert "**" not in out and "http" not in out and "[" not in out and "get_links" not in out
    assert "80.9 %" in out and "شوف الكارت." in out


def test_markdown_link_keeps_its_text():
    assert stream("See [the RentHub repo](https://github.com/x) below.") == "See the RentHub repo below."


def test_plain_text_and_lines_pass_through_unchanged():
    text = "He won:\n- IC-ESI, 1st of 175 teams\n- E-GNITE, 2nd, 20,000 EGP\nEmail sherif.ai.nlp@gmail.com"
    assert stream(text, 1) == text
    assert clean(text) == text


def test_unclosed_bracket_is_released_eventually():
    out = stream("a [" + "x " * 100)
    assert out.startswith("a [x")
