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


def test_removes_a_tool_call_written_as_text():
    for size in (1, 3, 50):
        assert stream("The CV is below.\n\n*(get_links: cv, email)*", size).rstrip() == "The CV is below."
        assert stream("Here it is. (get_links: cv, email) Anything else?", size).split() == ["Here", "it", "is.", "Anything", "else?"]
        assert stream("One.\nsearch_knowledge(query=RentHub)\nTwo.", size) == "One.\n\nTwo."


def test_markdown_link_keeps_its_text():
    assert stream("See [the RentHub repo](https://github.com/x) below.") == "See the RentHub repo below."


def test_plain_text_and_lines_pass_through_unchanged():
    text = "He won:\n- IC-ESI, 1st of 175 teams\n- E-GNITE, 2nd, 20,000 EGP\nEmail sherif.ai.nlp@gmail.com"
    assert stream(text, 1) == text
    assert clean(text) == text


def test_unclosed_bracket_is_released_eventually():
    out = stream("a [" + "x " * 100)
    assert out.startswith("a [x")


def test_strips_other_emails_and_phone_numbers_even_across_tokens():
    raw = "Call +20 100 123 4567 or mail ali@corp.com; Sherif is at sherif.ai.nlp@gmail.com."
    out = stream(raw, 2)
    assert "4567" not in out and "ali@corp.com" not in out and "sherif.ai.nlp@gmail.com" in out


def test_misspelled_public_email_is_corrected():
    assert stream("Reach him at sherif.ai.nl@gmail.com to discuss it.") == "Reach him at sherif.ai.nlp@gmail.com to discuss it."


def test_years_and_prices_are_not_phone_numbers():
    text = "Between 2025 and 2026 he won 20,000 EGP and 100,000 EGP; 10 users took 2.8s."
    assert stream(text, 2) == text


def test_ungrounded_numbers():
    from sherif_agent.clean import ungrounded_numbers

    evidence = "Intent accuracy 80.9% on 110 queries. Prize: 20,000 EGP. 2nd of 175 teams."
    assert ungrounded_numbers("It reached 80.9% on 110 queries and won ٢٠٬٠٠٠ EGP.", evidence) == []
    assert ungrounded_numbers("It reached 92% accuracy, 2nd place.", evidence) == ["92"]


def test_phone_number_at_end_of_sentence_is_stripped():
    assert "0000" not in stream("Call me on +20 100 000 0000. Thanks", 3)
    assert "0000" not in clean("رقمي 01000000000.")
    assert clean("It took 2.8s, then 1234567890.5 units") == "It took 2.8s, then 1234567890.5 units"


def test_miscopied_abbreviation_is_corrected():
    c = StreamCleaner()
    c.evidence = "- 2025, IC-ESI, AASTMT: 1st (175 teams)\n- E-GNITE: 2nd\nWhat about AI-Powered search?"

    def say(text: str) -> str:
        return "".join(c.feed(ch) for ch in text) + c.flush()

    assert say("He won IC-ATI in 2025.") == "He won IC-ESI in 2025."
    assert say("في IC-Dates، المركز الأول") == "في IC-ESI، المركز الأول"
    for fine in ("He won IC-ESI, then E-GNITE.", "AI-Powered E-Commerce, an LLM-Based app"):
        assert say(fine) == fine
    c.evidence = ""
    assert say("IC-ATI") == "IC-ATI"  # nothing to check it against
