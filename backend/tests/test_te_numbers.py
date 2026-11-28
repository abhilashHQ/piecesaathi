import pytest

from app.nlu.lang.te import money, numbers_in, parse_number, spoken, to_words


@pytest.mark.parametrize(("phrase", "expected"), [
    ("సున్నా", 0), ("ఒకటి", 1), ("ఐదు", 5), ("అయిదు", 5),
    ("పది", 10), ("పదకొండు", 11), ("పన్నెండు", 12), ("పద్దెనిమిది", 18), ("పంతొమ్మిది", 19),
    ("ఇరవై", 20), ("ఇరవై ఒకటి", 21), ("ఇరవైరెండు", 22), ("ఇరవైనాలుగు", 24),
    ("ఇరవై ఐదు", 25), ("ఇరవైఐదు", 25), ("ఇరవై అయిదు", 25), ("ఇరవైఅయిదు", 25),
    ("ముప్పైమూడు", 33), ("నలభై ఆరు", 46), ("యాభై ఏడు", 57), ("అరవై ఎనిమిది", 68),
    ("డెబ్బై తొమ్మిది", 79), ("ఎనభై రెండు", 82), ("తొంభై తొమ్మిది", 99),
    ("వంద", 100), ("నూట ఇరవై", 120), ("నూట యాభై", 150), ("మూడు వందలు", 300),
    ("మూడు వందల పది", 310), ("నాలుగు వందల యాభై", 450), ("నాలుగు వందల అరవై", 460),
    ("వెయ్యి", 1000), ("వెయ్యి నూట ఇరవై", 1120), ("రెండు వేలు", 2000),
    ("రెండు వేల ఐదు వందలు", 2500), ("౨ వేల ౫౦౦", 2500), ("౨౫", 25), ("२५", 25), ("99999", 99999),
    ("తొంభై తొమ్మిది వేల తొమ్మిది వందల తొంభై తొమ్మిది", 99999),
    ("సున్న", 0), ("ఒక", 1), ("ఒక వేయి", 1000), ("ఒక వెయ్యి", 1000),
    ("౯ వందల ९९", 999), ("(౨౫).", 25),
])
def test_number_fixtures(phrase, expected):
    assert parse_number(phrase.split()) == expected


@pytest.mark.parametrize("phrase", [
    "", "12.5", ".5", "+12", "-౧", "1/2", "౧.౫", "100000", "ఇరవై పది", "ఇరవై సున్నా",
    "చఇరవైఐదు", "మూడు నాలుగు", "నూట", "రెండు నూట మూడు", "నూట 100",
    "సున్నా వేల", "0 వందలు", "100 వేల", "పది వందలు", "రెండు వెయ్యి",
    "వేలు", "వందలు", "వంద 100", "వంద వెయ్యి", "వెయ్యి 1000",
    "వెయ్యి వెయ్యి", "రెండు వేల మూడు వేల", "వంద వంద",
])
def test_reject_invalid_scalar(phrase):
    assert parse_number(phrase.split()) is None


@pytest.mark.parametrize(("quantity", "end"), [("ఇరవైఐదు", 2), ("ఇరవై అయిదు", 3), ("౨౫", 2)])
def test_span_offsets(quantity, end):
    assert numbers_in(f"ఈరోజు {quantity} పీసులు, పన్నెండు రూపాయలు.") == [(25, 1, end), (12, end + 1, end + 2)]


def test_spans_at_scale_boundaries():
    assert numbers_in("ఇరవైఐదు పీసులు") == [(25, 0, 1)]
    assert numbers_in("మూడు వందల రూపాయలు") == [(300, 0, 2)]
    assert numbers_in("కూలి తొంభై తొమ్మిది వేల తొమ్మిది వందల తొంభై తొమ్మిది రూపాయలు") == [(99999, 1, 8)]
    assert numbers_in("100000 +5 -౫ 12.5") == []


def test_sampled_number_round_trip():
    for number in set(range(0, 1001)) | set(range(1, 100_000, 7)):
        assert parse_number(to_words(number).split()) == number


def test_spoken_money():
    assert to_words(25) == "ఇరవై ఐదు"
    assert to_words(300) == "మూడు వందలు"
    assert to_words(310) == "మూడు వందల పది"
    assert to_words(2000) == "రెండు వేలు"
    assert to_words(2100) == "రెండు వేల వంద"
    assert money(300) == "మూడు వందల రూపాయలు"
    assert money(2000) == "రెండు వేల రూపాయలు"
    assert money(1) == "ఒక రూపాయి"
    assert money(1, change_to=True) == "ఒక రూపాయికి"
    assert money(20, change_to=True) == "ఇరవై రూపాయలకు"
    assert money(-150) == "-150 రూపాయలు"
    assert spoken(99999 * 99999) == "9999800001"
    for out_of_range in (-1, 100_000):
        with pytest.raises(ValueError):
            to_words(out_of_range)
