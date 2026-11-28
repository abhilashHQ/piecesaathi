import pytest

from app.nlu.numbers import numbers_in, parse_number, to_words


@pytest.mark.parametrize(
    ("phrase", "expected"),
    [
        ("तीन सौ", 300),
        ("दो हज़ार पांच सौ", 2500),
        ("दो हजार पाँच सौ छः", 2506),
        ("पच्चीस", 25),
        ("उनसठ", 59),
        ("पाँच", 5),
        ("पांच", 5),
        ("बारह", 12),
        ("सौ", 100),
        ("शून्य", 0),
        ("२५", 25),
        ("25", 25),
        ("२ हजार ५००", 2500),
        ("९९९९९", 99999),
        ("निन्यानवे हज़ार नौ सौ निन्यानवे", 99999),
    ],
)
def test_parse_number(phrase: str, expected: int) -> None:
    assert parse_number(phrase.split()) == expected


@pytest.mark.parametrize("phrase", ["", "दो तीन", "दो सौ हज़ार", "100000", "-५", "१.५", "पैसे"])
def test_invalid_number(phrase: str) -> None:
    assert parse_number(phrase.split()) is None


def test_number_spans() -> None:
    assert numbers_in("दो हजार पांच सौ पीस, और बारह रुपये।") == [(2500, 0, 4), (12, 6, 7)]
    assert numbers_in("२५ 12") == [(25, 0, 1), (12, 1, 2)]
    assert numbers_in("कितना बाकी है") == []


def test_round_trip() -> None:
    for value in range(10000):
        words = to_words(value)
        assert parse_number(words.split()) == value, (value, words)
    assert parse_number(to_words(99999).split()) == 99999


@pytest.mark.parametrize("value", [-1, 100000])
def test_readback_out_of_range(value: int) -> None:
    with pytest.raises(ValueError):
        to_words(value)
