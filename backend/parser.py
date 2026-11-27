"""Turn spoken or typed answers (English / Hindi / Telugu) into profile fields.

Works with no API key: keyword and number parsing. Speech recognition usually
returns digits ("40"), but a few number words are handled too.
"""
import re

YES = ["yes", "yeah", "yep", "correct", "right", "haan", "han", "ha", "ji", "sahi", "avunu", "avnu",
       "हाँ", "हां", "जी", "सही", "అవును", "అవు", "సరే", "సరైనది"]
NO = ["no", "nope", "nahi", "nahin", "na", "illa", "kadu", "ledu", "नहीं", "ना", "कोई नहीं", "కాదు", "లేదు", "లేదండి", "లేరు"]

GENDER_F = ["woman", "female", "lady", "girl", "mahila", "aurat", "stri", "ladki",
            "महिला", "औरत", "स्त्री", "लड़की", "ఆడ", "మహిళ", "స్త్రీ", "అమ్మాయి"]
GENDER_M = ["man", "male", "boy", "purush", "aadmi", "ladka", "पुरुष", "आदमी", "लड़का", "మగ", "పురుషుడు", "అబ్బాయి"]

STATES = {
    "Telangana": ["telangana", "hyderabad", "warangal", "तेलंगाना", "తెలంగాణ", "హైదరాబాద్", "వరంగల్"],
    "Andhra Pradesh": ["andhra", "आंध्र", "ఆంధ్ర"],
    "Karnataka": ["karnataka", "bengaluru", "bangalore", "कर्नाटक", "కర్ణాటక"],
    "Tamil Nadu": ["tamil", "chennai", "तमिलनाडु", "తమిళనాడు"],
    "Maharashtra": ["maharashtra", "mumbai", "pune", "महाराष्ट्र", "మహారాష్ట్ర"],
    "Uttar Pradesh": ["uttar pradesh", "lucknow", "उत्तर प्रदेश", "ఉత్తరప్రదేశ్"],
    "Bihar": ["bihar", "patna", "बिहार", "బీహార్"],
    "Madhya Pradesh": ["madhya pradesh", "bhopal", "मध्य प्रदेश", "మధ్యప్రదేశ్"],
    "Rajasthan": ["rajasthan", "jaipur", "राजस्थान", "రాజస్థాన్"],
    "Gujarat": ["gujarat", "ahmedabad", "गुजरात", "గుజరాత్"],
    "West Bengal": ["bengal", "kolkata", "बंगाल", "పశ్చిమ బెంగాల్"],
    "Odisha": ["odisha", "orissa", "ओडिशा", "ఒడిశా"],
    "Kerala": ["kerala", "केरल", "కేరళ"],
    "Punjab": ["punjab", "पंजाब", "పంజాబ్"],
    "Delhi": ["delhi", "दिल्ली", "ఢిల్లీ"],
}

OCCUPATIONS = {
    "farmer": ["farmer", "farming", "agriculture", "kisan", "kheti", "kheti-baadi", "किसान", "खेती", "रैतु", "రైతు", "వ్యవసాయ"],
    "artisan": ["tailor", "tailoring", "carpenter", "weaver", "potter", "blacksmith", "cobbler", "barber", "artisan",
                "darzi", "badhai", "sewing", "दर्जी", "सिलाई", "बढ़ई", "कुम्हार", "बुनकर", "టైలర్", "కుట్టు", "వడ్రంగి", "కుమ్మరి", "నేత"],
    "vendor": ["vendor", "hawker", "street", "thela", "rehri", "cart", "ठेला", "रेहड़ी", "फेरी", "బండి", "వీధి"],
    "business": ["shop", "business", "dukan", "store", "दुकान", "व्यापार", "व्यवसाय", "దుకాణం", "వ్యాపారం"],
    "laborer": ["labour", "labor", "mazdoor", "worker", "daily wage", "coolie", "मजदूर", "मज़दूर", "कुली", "కూలీ", "కూలి", "కార్మికుడు"],
    "student": ["student", "study", "छात्र", "विद्यार्थी", "విద్యార్థి", "చదువు"],
    "homemaker": ["homemaker", "housewife", "house wife", "ghar", "गृहिणी", "गृहणी", "గృహిణి"],
}

NUM_WORDS = {"ten": 10, "twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80,
             "pachas": 50, "saath": 60, "chalis": 40, "tees": 30, "bees": 20}


def _has(text: str, words) -> bool:
    """ASCII words match on word boundaries; Indic words match as substrings."""
    t = text.lower()
    for w in words:
        if w.isascii():
            if re.search(r"\b" + re.escape(w) + r"\b", t):
                return True
        elif w in t:
            return True
    return False


def parse_yes_no(text: str):
    if _has(text, NO):
        return False
    if _has(text, YES):
        return True
    return None


def _number(text: str):
    m = re.search(r"\d[\d,]*\.?\d*", text)
    if m:
        return float(m.group().replace(",", ""))
    for w, n in NUM_WORDS.items():
        if re.search(r"\b" + w + r"\b", text.lower()):
            return float(n)
    return None


def parse_income(text: str):
    n = _number(text)
    if n is None:
        return None
    t = text.lower()
    if _has(t, ["lakh", "lac", "लाख", "లక్ష"]):
        n *= 100000
    elif _has(t, ["thousand", "hazar", "hajar", "हज़ार", "हजार", "వేల", "వెయ్యి"]):
        n *= 1000
    if _has(t, ["month", "mahina", "mahine", "महीना", "महीने", "నెల"]):
        n *= 12
    return n


def parse_field(field: str, text: str):
    """Return (value, ok). ok=False means ask the question again."""
    text = (text or "").strip()
    if not text:
        return None, False

    if field == "name":
        cleaned = re.sub(r"(?i)\b(my name is|i am|i'm|this is|mera naam|mera nam|naa peru|naa peru|naa pera)\b", "", text)
        cleaned = re.sub(r"(मेरा नाम|मेरा नाम है|है|నా పేరు|అండి)", "", cleaned).strip(" .,")
        words = cleaned.split()[:3]
        return (" ".join(words), True) if words else (None, False)

    if field == "age":
        n = _number(text)
        return (int(n), True) if n and 0 < n < 121 else (None, False)

    if field == "gender":
        if _has(text, GENDER_F):
            return "female", True
        if _has(text, GENDER_M):
            return "male", True
        return None, False

    if field == "state":
        for state, aliases in STATES.items():
            if _has(text, aliases + [state.lower()]):
                return state, True
        return None, False

    if field == "occupation":
        for occ, aliases in OCCUPATIONS.items():
            if _has(text, aliases):
                return occ, True
        return "other", True  # unknown work is still a valid answer

    if field == "land_acres":
        yn = parse_yes_no(text)
        if yn is False:
            return 0.0, True
        n = _number(text)
        return (n, True) if n is not None else ((1.0, True) if yn else (None, False))

    if field == "income":
        n = parse_income(text)
        return (n, True) if n is not None else (None, False)

    if field in ("widow", "disability", "confirm"):
        yn = parse_yes_no(text)
        return (yn, True) if yn is not None else (None, False)

    return None, False
