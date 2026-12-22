from __future__ import annotations

import ipaddress
import re
from typing import Any
from urllib.parse import urlparse

from onyx.server.pii_masking.models import PiiEntityDefinition
from onyx.server.pii_masking.models import PiiMaskingPolicy
from onyx.server.pii_masking.models import PiiMatchItem

_PLACEHOLDER_TOKEN_RE = re.compile(r"<([A-Z][A-Z0-9_]{1,40}_\d+)>")

_LOCAL_HOST_HINTS = {
    "localhost",
    "127.0.0.1",
    "::1",
    "0.0.0.0",
    "host.docker.internal",
    "ollama",
    "vllm",
    "lmstudio",
}

_LOCAL_PROVIDER_NAMES = {
    "ollama",
    "ollama_chat",
    "lm_studio",
    "vllm",
    "llamacpp",
    "local",
}


def is_local_llm_provider(
    model_provider: str | None, api_base: str | None
) -> bool:
    provider = (model_provider or "").strip().lower()
    if provider in _LOCAL_PROVIDER_NAMES:
        return True
    if api_base:
        try:
            host = (urlparse(api_base).hostname or "").strip().lower()
            if host in _LOCAL_HOST_HINTS or host.endswith(".local"):
                return True
            try:
                ip_obj = ipaddress.ip_address(host)
                if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local:
                    return True
            except ValueError:
                pass
        except Exception:
            pass
    return False


def _is_valid_luhn(digits: str) -> bool:
    if not (13 <= len(digits) <= 19) or not digits.isdigit():
        return False
    total = 0
    reverse = digits[::-1]
    for idx, ch in enumerate(reverse):
        n = ord(ch) - 48
        if idx % 2 == 1:
            n *= 2
            if n > 9:
                n -= 9
        total += n
    return total % 10 == 0


def _is_valid_iban(raw: str) -> bool:
    cleaned = re.sub(r"\s+", "", raw).upper()
    if not (15 <= len(cleaned) <= 34):
        return False
    if not re.match(r"^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$", cleaned):
        return False
    rearranged = cleaned[4:] + cleaned[:4]
    expanded = "".join(str(ord(c) - 55) if c.isalpha() else c for c in rearranged)
    return int(expanded) % 97 == 1


def _is_valid_es_nif(raw: str) -> bool:
    cleaned = raw.upper().replace("-", "")
    if not re.match(r"^\d{8}[TRWAGMYFPDXBNJZSQVHLCKE]$", cleaned):
        return False
    letters = "TRWAGMYFPDXBNJZSQVHLCKE"
    return letters[int(cleaned[:8]) % 23] == cleaned[8]


def _is_valid_es_nie(raw: str) -> bool:
    cleaned = raw.upper().replace("-", "")
    if not re.match(r"^[XYZ]\d{7}[TRWAGMYFPDXBNJZSQVHLCKE]$", cleaned):
        return False
    prefix_map = {"X": "0", "Y": "1", "Z": "2"}
    num = int(prefix_map[cleaned[0]] + cleaned[1:8])
    letters = "TRWAGMYFPDXBNJZSQVHLCKE"
    return letters[num % 23] == cleaned[8]


def _is_valid_pl_pesel(raw: str) -> bool:
    if len(raw) != 11 or not raw.isdigit():
        return False
    weights = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3]
    checksum = sum(int(raw[i]) * weights[i] for i in range(10))
    control = (10 - (checksum % 10)) % 10
    return control == int(raw[10])


def _is_valid_uk_nhs(raw: str) -> bool:
    digits = re.sub(r"[\s-]", "", raw)
    if len(digits) != 10 or not digits.isdigit():
        return False
    total = sum(int(digits[i]) * (10 - i) for i in range(9))
    rem = 11 - (total % 11)
    check = 0 if rem == 11 else rem
    if check == 10:
        return False
    return check == int(digits[9])


# Built-in regex patterns ordered by priority
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")
_CREDIT_CARD_RE = re.compile(r"\b(?:\d[ \-]?){13,18}\d\b")
_IBAN_RE = re.compile(r"\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,4})?\b")
_US_SSN_RE = re.compile(r"\b(?!000|666|9\d{2})\d{3}[-\s](?!00)\d{2}[-\s](?!0000)\d{4}\b")
_US_ITIN_RE = re.compile(r"\b9\d{2}[-\s](?:5\d|6[0-5]|7\d|8[0-8]|9[0-2]|9[4-9])[-\s]\d{4}\b")
_US_PASSPORT_RE = re.compile(r"(?i)\b(?:passport\s*(?:#|no\.?|id)?[:\s]*)([A-Z0-9]{6,9})\b")
_US_DL_RE = re.compile(r"(?i)\b(?:driver'?s?\s*license|dl)\s*(?:#|no\.?|id)?[:\s]*([A-Z0-9\-]{6,15})\b")
_US_BANK_RE = re.compile(r"(?i)\b(?:bank\s*account|acct|routing)\s*(?:#|no\.?|id)?[:\s]*(\d{8,17})\b")
_MEDICAL_LIC_RE = re.compile(r"\b[ABCDEFGHJKLMNPRSTUVWXY][ABCDEFGHJKLMNPRSTUVWXY9]\d{7}\b")
_IPV4_RE = re.compile(r"\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b")
_CRYPTO_BTC_RE = re.compile(r"\b(?:bc1|[13])[a-zA-HJ-NP-Z0-9]{25,39}\b")
_CRYPTO_ETH_RE = re.compile(r"\b0x[a-fA-F0-9]{40}\b")
_PHONE_RE = re.compile(r"(?:(?<!\w)\+\d{1,3}[\s.\-]?)?(?:\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]?\d{4})\b")
_POSTAL_RE = re.compile(
    r"\b\d{1,5}\s+[A-Z][a-zA-Z0-9.\s]{2,32}\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Way|Strasse|Str\.?|Rue|Via)\b\.?(?:,\s*[A-Za-z\s]+(?:,\s*[A-Z]{2})?(?:\s+\d{4,6})?)?",
    re.IGNORECASE,
)
_URL_RE = re.compile(r"\bhttps?://[^\s<>\"']+\b")
_DATE_RE = re.compile(
    r"\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},\s+\d{4})\b",
    re.IGNORECASE,
)
_ES_NIF_RE = re.compile(r"\b\d{8}-?[TRWAGMYFPDXBNJZSQVHLCKE]\b", re.IGNORECASE)
_ES_NIE_RE = re.compile(r"\b[XYZ]-?\d{7}-?[TRWAGMYFPDXBNJZSQVHLCKE]\b", re.IGNORECASE)
_IT_CF_RE = re.compile(r"\b[A-Z]{6}\d{2}[ABCDEHLMPRST]\d{2}[A-Z]\d{3}[A-Z]\b", re.IGNORECASE)
_IT_ID_RE = re.compile(r"\b(?:CA|C[A-Z])\d{5}[A-Z]{2}\b", re.IGNORECASE)
_IT_PASSPORT_RE = re.compile(r"\b[A-Z]{2}\d{7}\b")
_IT_DL_RE = re.compile(r"\b(?:RM|MI|TO|NA|FI|BA|BO|PA|VE)\d{7}[A-Z]?\b")
_IT_VAT_RE = re.compile(r"(?i)\b(?:IT|P\.?\s*IVA[:\s]*)\d{11}\b")
_PL_PESEL_RE = re.compile(r"\b\d{11}\b")
_FI_HETU_RE = re.compile(r"\b\d{6}[-+A]\d{3}[0-9A-FHJ-NPR-Y]\b", re.IGNORECASE)
_UK_NHS_RE = re.compile(r"\b\d{3}[\s-]?\d{3}[\s-]?\d{4}\b")
_ORG_RE = re.compile(
    r"\b[A-Z][A-Za-z0-9&'\-]{1,28}(?:\s+[A-Z][A-Za-z0-9&'\-]{1,24}){0,2}\s+(?:Inc\.?|LLC|Ltd\.?|GmbH|AG|SAS|S\.A\.|Corp\.?|Corporation|Bank|Holdings)\b"
)
_NRP_RE = re.compile(
    r"(?i)\b(?:Catholic|Protestant|Muslim|Jewish|Hindu|Buddhist|Sikh|Democrat|Republican|Socialist|Conservative)\b"
)
_PERSON_RE = re.compile(r"\b([A-Z][a-z]{1,20})\s+([A-Z][a-z]{1,20})\b")
_COMMON_NON_PERSON_FIRST = {
    "United",
    "European",
    "North",
    "South",
    "East",
    "West",
    "New",
    "Street",
    "Avenue",
    "Dear",
    "Hello",
    "Best",
    "Kind",
    "Email",
    "Phone",
    "Credit",
    "Account",
    "Invoice",
    "Order",
    "Ticket",
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
    "National",
    "Federal",
    "Tax",
    "Medical",
    "Identity",
    "Social",
    "Security",
    "Driver",
    "Bank",
    "Postal",
    "Internal",
    "External",
}


def _find_builtin_spans(
    text: str, key: str, min_name_length: int
) -> list[tuple[int, int, str]]:
    spans: list[tuple[int, int, str]] = []
    if key == "EMAIL_ADDRESS":
        for m in _EMAIL_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "CREDIT_CARD":
        for m in _CREDIT_CARD_RE.finditer(text):
            digits = re.sub(r"\D", "", m.group(0))
            if _is_valid_luhn(digits):
                spans.append((m.start(), m.end(), m.group(0)))
    elif key == "IBAN_CODE":
        for m in _IBAN_RE.finditer(text):
            if _is_valid_iban(m.group(0)):
                spans.append((m.start(), m.end(), m.group(0)))
    elif key == "US_SSN":
        for m in _US_SSN_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "US_ITIN":
        for m in _US_ITIN_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "US_PASSPORT":
        for m in _US_PASSPORT_RE.finditer(text):
            spans.append((m.start(1), m.end(1), m.group(1)))
    elif key == "US_DRIVER_LICENSE":
        for m in _US_DL_RE.finditer(text):
            spans.append((m.start(1), m.end(1), m.group(1)))
    elif key == "US_BANK_NUMBER":
        for m in _US_BANK_RE.finditer(text):
            spans.append((m.start(1), m.end(1), m.group(1)))
    elif key == "MEDICAL_LICENSE":
        for m in _MEDICAL_LIC_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "IP_ADDRESS":
        for m in _IPV4_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "CRYPTO":
        for m in _CRYPTO_BTC_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
        for m in _CRYPTO_ETH_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "PHONE_NUMBER":
        for m in _PHONE_RE.finditer(text):
            if len(re.sub(r"\D", "", m.group(0))) >= 10:
                spans.append((m.start(), m.end(), m.group(0)))
    elif key == "POSTAL_ADDRESS":
        for m in _POSTAL_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "URL":
        for m in _URL_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "DATE_TIME":
        for m in _DATE_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "ES_NIF":
        for m in _ES_NIF_RE.finditer(text):
            if _is_valid_es_nif(m.group(0)):
                spans.append((m.start(), m.end(), m.group(0)))
    elif key == "ES_NIE":
        for m in _ES_NIE_RE.finditer(text):
            if _is_valid_es_nie(m.group(0)):
                spans.append((m.start(), m.end(), m.group(0)))
    elif key == "IT_FISCAL_CODE":
        for m in _IT_CF_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "IT_IDENTITY_CARD":
        for m in _IT_ID_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "IT_PASSPORT":
        for m in _IT_PASSPORT_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "IT_DRIVER_LICENSE":
        for m in _IT_DL_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "IT_VAT_CODE":
        for m in _IT_VAT_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "PL_PESEL":
        for m in _PL_PESEL_RE.finditer(text):
            if _is_valid_pl_pesel(m.group(0)):
                spans.append((m.start(), m.end(), m.group(0)))
    elif key == "FI_PERSONAL_IDENTITY_CODE":
        for m in _FI_HETU_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "UK_NHS":
        for m in _UK_NHS_RE.finditer(text):
            if _is_valid_uk_nhs(m.group(0)):
                spans.append((m.start(), m.end(), m.group(0)))
    elif key == "ORGANIZATION":
        for m in _ORG_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "NRP":
        for m in _NRP_RE.finditer(text):
            spans.append((m.start(), m.end(), m.group(0)))
    elif key == "PERSON":
        for m in _PERSON_RE.finditer(text):
            first, last = m.group(1), m.group(2)
            if first in _COMMON_NON_PERSON_FIRST or last in _COMMON_NON_PERSON_FIRST:
                continue
            if len(first) < min_name_length or len(last) < min_name_length:
                continue
            spans.append((m.start(), m.end(), m.group(0)))
    return spans


def _collect_entity_spans(
    text: str,
    entities: list[PiiEntityDefinition],
    min_name_length: int,
    exempt_patterns: list[re.Pattern[str]],
) -> list[tuple[int, int, PiiEntityDefinition, str]]:
    exempt_ranges: list[tuple[int, int]] = []
    for pat in exempt_patterns:
        for m in pat.finditer(text):
            exempt_ranges.append((m.start(), m.end()))

    raw_candidates: list[tuple[int, int, PiiEntityDefinition, str]] = []
    for entity in entities:
        if not entity.enabled:
            continue
        if entity.source == "custom" and entity.pattern:
            try:
                compiled = re.compile(entity.pattern)
            except re.error:
                continue
            for m in compiled.finditer(text):
                if m.start() < m.end():
                    raw_candidates.append((m.start(), m.end(), entity, m.group(0)))
        else:
            for start, end, val in _find_builtin_spans(
                text, entity.key, min_name_length
            ):
                if start < end:
                    raw_candidates.append((start, end, entity, val))

    # Filter out exempt spans and resolve overlaps (prefer longer, then earlier priority)
    valid_candidates: list[tuple[int, int, PiiEntityDefinition, str]] = []
    for start, end, ent, val in raw_candidates:
        overlaps_exempt = any(
            not (end <= ex_s or start >= ex_e) for ex_s, ex_e in exempt_ranges
        )
        if not overlaps_exempt:
            valid_candidates.append((start, end, ent, val))

    valid_candidates.sort(key=lambda item: (-(item[1] - item[0]), item[0]))
    accepted: list[tuple[int, int, PiiEntityDefinition, str]] = []
    for cand in valid_candidates:
        c_s, c_e = cand[0], cand[1]
        if any(not (c_e <= a_s or c_s >= a_e) for a_s, a_e, _, _ in accepted):
            continue
        accepted.append(cand)

    accepted.sort(key=lambda item: item[0])
    return accepted


class PiiMaskSession:
    """Deterministic reversible PII masker across all messages in one LLM call."""

    def __init__(self, policy: PiiMaskingPolicy) -> None:
        self.policy = policy
        self._exempt: list[re.Pattern[str]] = []
        for raw in policy.never_mask_regexes:
            try:
                self._exempt.append(re.compile(raw))
            except re.error:
                pass
        self._value_to_placeholder: dict[tuple[str, str], str] = {}
        self._placeholder_to_value: dict[str, str] = {}
        self._counters: dict[str, int] = {}

    @property
    def placeholder_map(self) -> dict[str, str]:
        return dict(self._placeholder_to_value)

    def _get_or_create_placeholder(self, entity_key: str, original: str) -> str:
        cache_key = (entity_key, original)
        existing = self._value_to_placeholder.get(cache_key)
        if existing:
            return existing
        next_idx = self._counters.get(entity_key, 0) + 1
        self._counters[entity_key] = next_idx
        placeholder = f"<{entity_key}_{next_idx}>"
        self._value_to_placeholder[cache_key] = placeholder
        self._placeholder_to_value[placeholder] = original
        return placeholder

    def mask_text(self, text: str) -> tuple[str, list[PiiMatchItem]]:
        if not text:
            return text, []
        spans = _collect_entity_spans(
            text,
            self.policy.entities,
            self.policy.min_name_length,
            self._exempt,
        )
        if not spans:
            return text, []

        out_parts: list[str] = []
        matches: list[PiiMatchItem] = []
        cursor = 0
        for start, end, entity, val in spans:
            placeholder = self._get_or_create_placeholder(entity.key, val)
            out_parts.append(text[cursor:start])
            out_parts.append(placeholder)
            matches.append(
                PiiMatchItem(
                    entity_key=entity.key,
                    label=entity.label,
                    original=val,
                    placeholder=placeholder,
                    start=start,
                    end=end,
                )
            )
            cursor = end
        out_parts.append(text[cursor:])
        return "".join(out_parts), matches


def restore_text(text: str, placeholder_map: dict[str, str]) -> str:
    if not text or not placeholder_map:
        return text
    result = text
    for placeholder, original in placeholder_map.items():
        if placeholder in result:
            result = result.replace(placeholder, original)
    return result


def mask_messages_for_llm(
    messages: list[dict[str, Any]],
    policy: PiiMaskingPolicy,
    *,
    model_provider: str | None = None,
    api_base: str | None = None,
) -> tuple[list[dict[str, Any]], dict[str, str]]:
    is_local = is_local_llm_provider(model_provider, api_base)
    should_mask = policy.also_mask_local_models if is_local else policy.mask_external_models
    if not should_mask:
        return messages, {}

    if not any(e.enabled for e in policy.entities):
        return messages, {}

    session = PiiMaskSession(policy)
    masked_messages: list[dict[str, Any]] = []
    for msg in messages:
        content = msg.get("content")
        if isinstance(content, str):
            masked_str, _ = session.mask_text(content)
            masked_messages.append({**msg, "content": masked_str})
        elif isinstance(content, list):
            new_blocks: list[Any] = []
            for block in content:
                if isinstance(block, dict) and block.get("type") == "text":
                    txt = block.get("text")
                    if isinstance(txt, str):
                        masked_txt, _ = session.mask_text(txt)
                        new_blocks.append({**block, "text": masked_txt})
                        continue
                new_blocks.append(block)
            masked_messages.append({**msg, "content": new_blocks})
        else:
            masked_messages.append(msg)

    return masked_messages, session.placeholder_map


class StreamingPlaceholderRestorer:
    """Buffers partial `<ENTITY_N>` tokens across streamed LLM deltas."""

    def __init__(self, placeholder_map: dict[str, str]) -> None:
        self._map = placeholder_map
        self._pending = ""

    def process_delta(self, delta: str) -> str:
        if not self._map or not delta:
            return delta
        buf = self._pending + delta
        self._pending = ""

        # Replace any complete placeholder present in buffer
        for placeholder, original in self._map.items():
            if placeholder in buf:
                buf = buf.replace(placeholder, original)

        # Hold back trailing `<...` only if it looks like an incomplete placeholder prefix
        last_lt = buf.rfind("<")
        if last_lt != -1:
            tail = buf[last_lt:]
            if ">" not in tail and len(tail) <= 44 and re.match(r"^<[A-Z0-9_]*$", tail):
                self._pending = tail
                return buf[:last_lt]
        return buf

    def flush(self) -> str:
        if not self._pending:
            return ""
        rem = restore_text(self._pending, self._map)
        self._pending = ""
        return rem
