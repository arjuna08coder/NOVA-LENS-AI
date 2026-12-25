"""Rule-based scam message and link checks (never fetches or executes links).

Detects common Indian scam patterns across English, Tamil, and Hindi cues:
- OTP / PIN / CVV requests
- "Digital arrest" / police / CBI / customs threats
- Urgency / account-blocked pressure
- Lottery / prize / KYC / electricity-bill bait
- UPI / collect-request / QR-to-receive-money bait
- Family-emergency impersonation
"""

from __future__ import annotations

import ipaddress
import re
from typing import Tuple
from urllib.parse import urlparse

from schemas import ScamRisk

_SHORTENERS = {
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "goo.gl",
    "is.gd",
    "cutt.ly",
    "rb.gy",
    "ow.ly",
    "shorturl.at",
    "tiny.cc",
    "buff.ly",
}

_TRUSTED_BRAND_TOKENS = [
    ("sbi", "sbi.co.in"),
    ("hdfc", "hdfcbank.com"),
    ("icici", "icicibank.com"),
    ("axis", "axisbank.com"),
    ("paytm", "paytm.com"),
    ("phonepe", "phonepe.com"),
    ("gpay", "pay.google.com"),
    ("uidai", "uidai.gov.in"),
    ("aadhaar", "uidai.gov.in"),
    ("irctc", "irctc.co.in"),
    ("incometax", "incometax.gov.in"),
    ("npci", "npci.org.in"),
    ("indiapost", "indiapost.gov.in"),
]

_TEXT_PATTERNS: list[Tuple[str, int, str]] = [
    (
        r"\b(otp|one[\s-]?time[\s-]?password|mpin|upi\s*pin|atm\s*pin|cvv|passcode)\b|ओटीपी|पिन|ஒருமுறை\s*கடவுச்சொல்",
        2,
        "Asks for an OTP, PIN, or security code.",
    ),
    (
        r"\b(digital\s*arrest|video\s*call.*police|cbi|enforcement\s*directorate|narcotics|customs.*parcel|arrest\s*warrant|cyber\s*crime\s*cell.*pay)\b|डिजिटल\s*अरेस्ट|पुलिस|டிஜிட்டல்\s*அரெஸ்ட்|காவல்துறை",
        3,
        "Uses a 'digital arrest', police, or customs threat.",
    ),
    (
        r"\b(upi|collect\s*request|scan\s*(the\s*)?qr|gpay|phonepe|paytm|send\s*money|processing\s*fee|refundable\s*deposit)\b|यूपीआई|क्यूआर|पैसे\s*भेज|பணம்\s*அனுப்ப",
        2,
        "Asks for a UPI payment, fee, or QR scan.",
    ),
    (
        r"\b(kyc|account\s*(will\s*be\s*)?blocked|suspended|deactivated|electricity\s*bill|power\s*cut|sim\s*block|pan\s*card\s*update)\b|केवाईसी|खाता\s*बंद|बिजली\s*काट|கணக்கு\s*முடக்க",
        2,
        "Claims your KYC, bank account, SIM, or electricity will be blocked.",
    ),
    (
        r"\b(lottery|won\s*a?\s*prize|lucky\s*draw|crore|jackpot|gift\s*voucher|cashback\s*reward|part[\s-]?time\s*job.*daily)\b|लॉटरी|इनाम|பரிசு|லாட்டரி",
        2,
        "Promises a lottery prize, easy money, or big reward.",
    ),
    (
        r"\b(accident|hospital|emergency|in\s*trouble|bail|new\s*number|lost\s*my\s*phone|don'?t\s*tell\s*anyone)\b|अस्पताल|इमरजेंसी|किसी\s*को\s*मत\s*बताना|மருத்துவமனை|அவசரம்",
        2,
        "Claims an urgent family emergency or asks you to keep it secret.",
    ),
    (
        r"\b(urgent|immediately|within\s*\d+\s*(min|minute|hour)|last\s*warning|act\s*now|today\s*only)\b|तुरंत|अभी|உடனடியாக",
        1,
        "Pressures you to act immediately without checking.",
    ),
]


def _score_to_risk(score: int) -> ScamRisk:
    if score >= 3:
        return "high"
    if score >= 1:
        return "medium"
    return "low"


def check_text_scam(text: str) -> Tuple[ScamRisk, list[str]]:
    """Return (scam_risk, clues) using deterministic scam-pattern checks."""
    if not text:
        return "low", []
    lowered = text.lower()
    score = 0
    clues: list[str] = []
    for pattern, weight, message in _TEXT_PATTERNS:
        if re.search(pattern, lowered, flags=re.IGNORECASE):
            score += weight
            clues.append(message)

    # Also inspect any URLs embedded in pasted text without fetching them.
    embedded_urls = re.findall(r"https?://[^\s<>\"']+", text)
    for raw_url in embedded_urls[:3]:
        u_risk, u_clues = check_link_rules(raw_url)
        if u_risk == "high":
            score += 3
        elif u_risk == "medium":
            score += 1
        for c in u_clues:
            if c not in clues:
                clues.append(c)

    return _score_to_risk(score), clues[:4]


def check_link_rules(url: str) -> Tuple[ScamRisk, list[str]]:
    """Rule-based link inspection. Never opens or executes the link."""
    parsed = urlparse(url.strip())
    scheme = (parsed.scheme or "").lower()
    host = (parsed.hostname or "").lower()
    score = 0
    clues: list[str] = []

    if scheme == "http":
        score += 1
        clues.append("This link uses unencrypted http instead of https.")

    if "xn--" in host:
        score += 3
        clues.append("This link uses hidden lookalike characters (punycode).")

    try:
        ipaddress.ip_address(host)
        score += 3
        clues.append("This link uses a raw IP number instead of a real website name.")
    except ValueError:
        pass

    if host in _SHORTENERS or any(host.endswith("." + s) for s in _SHORTENERS):
        score += 2
        clues.append("This link is shortened, so the real destination is hidden.")

    if "@" in (parsed.netloc or ""):
        score += 3
        clues.append("This link contains '@' which can disguise the real website.")

    # Lookalike brand check (e.g., sbi-kyc-update.xyz or paytm.fake.in)
    for token, official in _TRUSTED_BRAND_TOKENS:
        if token in host and not (host == official or host.endswith("." + official)):
            score += 3
            clues.append(f"This link mentions '{token}' but is not the official {official} site.")
            break

    # Suspicious TLDs or excessive hyphens/subdomains
    suspicious_tlds = (".xyz", ".top", ".buzz", ".click", ".vip", ".loan", ".work", ".zip", ".rest", ".tk", ".ml")
    if host.endswith(suspicious_tlds):
        score += 2
        clues.append("This link ends with a website ending commonly used in scams.")

    if host.count("-") >= 3 or host.count(".") >= 4:
        score += 1
        clues.append("This website address looks unusually long or cluttered.")

    return _score_to_risk(score), clues[:4]


def merge_risk(a: ScamRisk, b: ScamRisk) -> ScamRisk:
    order = {"low": 0, "medium": 1, "high": 2}
    return a if order[a] >= order[b] else b
