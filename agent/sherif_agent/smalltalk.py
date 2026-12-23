"""Spots messages that are only small talk: "hi", "السلام عليكم", "thanks a lot", "انت مين؟".

These get a short friendly reply with no search and no tools. The check is a fixed list, not
a model: the whole message must be made of these phrases, so a real question that opens with
a greeting ("السلام عليكم، شريف اشتغل فين؟") still goes through the search, and an attack
can't pass as small talk.
"""

from __future__ import annotations

import re

from .kb import normalize

_PHRASES = """
hi | hey | hello | helo | yo | greetings | welcome | good morning | good afternoon | good evening | good night
how are you | how are you doing | how r u | how is it going | hows it going | whats up | what is up | sup | nice to meet you
thanks | thank you | thx | ty | many thanks | thanks a lot | thank you so much | appreciate it | cheers
bye | goodbye | good bye | see you | see you later | see ya | take care | have a nice day | have a good day
ok | okay | cool | great | nice | awesome | perfect | got it | good job | well done | amazing
who are you | what are you | are you a bot | are you a robot | are you an ai | are you ai | are you real | are you human
what can you do | what can i ask | what can i ask you | how can you help | how can you help me | can you help me | help
i have a question | can i ask you something | can i ask a question
salam | salam alaikum | salam alaykum | salamu alaikum | assalamu alaikum | ahlan | shokran | shukran | ezayak | 3amel eh

السلام عليكم | سلام عليكم | سلامو عليكم | السلام عليكم ورحمة الله | السلام عليكم ورحمة الله وبركاته | وعليكم السلام | سلام
أهلا | أهلا وسهلا | أهلا بيك | أهلا بحضرتك | أهلين | هلا | مرحبا | هاي | هالو | ألو | حياك الله
صباح الخير | صباح النور | صباح الفل | صباح الورد | مساء الخير | مساء النور | مساء الفل | تصبح على خير
ازيك | إزيك | ازيكم | ازي حضرتك | ازي الحال | عامل إيه | عاملة إيه | عاملين إيه | أخبارك | أخبارك إيه | إيه أخبارك | إيه الأخبار
كيفك | كيف حالك | كيف الحال | شلونك | الحمد لله | يا رب تكون بخير
شكرا | شكرا ليك | شكرا لك | شكرا لحضرتك | ألف شكر | متشكر | متشكرة | تسلم | تسلمي | تسلم إيدك | ميرسي | جزاك الله خيرا | جزاك الله خير | ربنا يخليك
مع السلامة | باي | في رعاية الله | أشوفك بعدين | نورت
تمام | ماشي | أوكي | اوك | حلو | حلو أوي | جميل | عظيم | ممتاز | برافو | الله ينور
انت مين | إنت مين | مين انت | مين معايا | انت بوت | انت روبوت | انت حقيقي | انت إنسان | انت ai
بتعرف تعمل إيه | تقدر تعمل إيه | تقدر تساعدني | تقدر تساعدني في إيه | ممكن تساعدني | ممكن سؤال | عندي سؤال | ممكن أسألك | أسألك عن إيه | أقدر أسألك عن إيه
"""
# Words that can sit around those phrases. On their own they aren't small talk ("شريف").
_FILLERS = """
there | everyone | all | again | man | bro | friend | dear | sir | sherif | so much | very much | and | then | today
يا | و | شريف | باشا | معلم | صاحبي | صديقي | بشمهندس | باشمهندس | هندسة | جدا | أوي | قوي | كتير | خالص | النهارده | طيب | طب
"""

MAX_CHARS = 100  # small talk is short; this also bounds the regex work


def _norm(text: str) -> str:
    """Spelling variants collapse: "أهلاً" and "اهلا", "heyyy" and "hey", "إزّيك" and "ازيك"."""
    text = re.sub(r"['’]", "", normalize(text))
    text = re.sub(r"[^\w\s]|_", " ", text)
    return " ".join(re.sub(r"(.)\1+", r"\1", text).split())


def _any_of(phrases: str) -> str:
    items = {_norm(p) for p in re.split(r"[|\n]", phrases)} - {""}
    return "|".join(re.escape(p) for p in sorted(items, key=len, reverse=True))


# "و" can be attached: "شكرا ومع السلامة"
_PHRASE = f"و?(?:{_any_of(_PHRASES)})"
_WHOLE = re.compile(rf"(?:(?:{_PHRASE}|{_any_of(_FILLERS)})(?: |$))+")
_SOME = re.compile(rf"(?:^| ){_PHRASE}(?: |$)")


def is_small_talk(message: str) -> bool:
    if len(message) > MAX_CHARS:
        return False
    text = _norm(message)
    if not text:  # only an emoji or punctuation, like a wave
        return True
    return bool(_WHOLE.fullmatch(text) and _SOME.search(text))
