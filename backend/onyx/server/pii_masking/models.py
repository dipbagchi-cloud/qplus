from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel
from pydantic import Field
from pydantic import field_validator

EntityRegion = Literal["common", "usa", "eu", "custom"]
EntitySource = Literal["builtin", "custom"]


class PiiEntityDefinition(BaseModel):
    key: str
    label: str
    description: str
    region: EntityRegion = "custom"
    source: EntitySource = "builtin"
    enabled: bool = True
    pattern: str | None = None

    @field_validator("key")
    @classmethod
    def _validate_key(cls, value: str) -> str:
        cleaned = re.sub(r"[^A-Za-z0-9_]", "_", value.strip().upper()).strip("_")
        if not cleaned:
            raise ValueError("Entity key must not be empty")
        return cleaned

    @field_validator("pattern")
    @classmethod
    def _validate_pattern(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        if not trimmed:
            return None
        try:
            re.compile(trimmed)
        except re.error as exc:
            raise ValueError(f"Invalid regex pattern: {exc}") from exc
        return trimmed


class PiiMaskingPolicy(BaseModel):
    mask_external_models: bool = True
    also_mask_local_models: bool = False
    restore_masked_values_in_answers: bool = True
    min_name_length: int = Field(default=2, ge=1, le=30)
    never_mask_regexes: list[str] = Field(default_factory=list)
    active_preset: str = "custom"
    entities: list[PiiEntityDefinition] = Field(default_factory=list)

    @field_validator("never_mask_regexes")
    @classmethod
    def _validate_exempt_regexes(cls, patterns: list[str]) -> list[str]:
        cleaned: list[str] = []
        for raw in patterns:
            item = raw.strip()
            if not item:
                continue
            try:
                re.compile(item)
            except re.error as exc:
                raise ValueError(f"Invalid never-mask regex '{item}': {exc}") from exc
            cleaned.append(item)
        return cleaned


class PiiMatchItem(BaseModel):
    entity_key: str
    label: str
    original: str
    placeholder: str
    start: int
    end: int


class PiiTryRequest(BaseModel):
    text: str
    policy_override: PiiMaskingPolicy | None = None


class PiiTryResponse(BaseModel):
    masked_text: str
    restored_text: str
    matches: list[PiiMatchItem]
    placeholder_map: dict[str, str]


def default_pii_entities() -> list[PiiEntityDefinition]:
    return [
        # Common (US and EU)
        PiiEntityDefinition(
            key="PERSON",
            label="Person name",
            description="Names of people (NER/heuristic + min name length)",
            region="common",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="EMAIL_ADDRESS",
            label="Email address",
            description="Standard email addresses (e.g. name@company.com)",
            region="common",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="POSTAL_ADDRESS",
            label="Postal address",
            description="Street addresses, ZIP/postal codes and apartment numbers",
            region="common",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="PHONE_NUMBER",
            label="Phone number",
            description="Phone numbers in national and international formats",
            region="common",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="CREDIT_CARD",
            label="Credit card",
            description="Payment card numbers validated with Luhn checksum",
            region="common",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="IBAN_CODE",
            label="IBAN",
            description="International Bank Account Numbers (mod-97 validated)",
            region="common",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="IP_ADDRESS",
            label="IP address",
            description="IPv4 and IPv6 host addresses",
            region="common",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="CRYPTO",
            label="Crypto wallet",
            description="Bitcoin, Ethereum and public blockchain wallet addresses",
            region="common",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="LOCATION",
            label="Location",
            description="Named cities, regions and countries when standalone",
            region="common",
            source="builtin",
            enabled=False,
        ),
        PiiEntityDefinition(
            key="DATE_TIME",
            label="Date / time",
            description="Calendar dates, timestamps and durations (off by default)",
            region="common",
            source="builtin",
            enabled=False,
        ),
        PiiEntityDefinition(
            key="NRP",
            label="Nationality / religion / political group",
            description="Sensitive demographic, religious or political affiliations",
            region="common",
            source="builtin",
            enabled=False,
        ),
        PiiEntityDefinition(
            key="ORGANIZATION",
            label="Organization",
            description="Company, institution and legal entity names",
            region="common",
            source="builtin",
            enabled=False,
        ),
        PiiEntityDefinition(
            key="URL",
            label="URL",
            description="Full HTTP/HTTPS web links (off by default to preserve citations)",
            region="common",
            source="builtin",
            enabled=False,
        ),
        # USA
        PiiEntityDefinition(
            key="US_SSN",
            label="US Social Security Number (SSN)",
            description="9-digit SSN format (XXX-XX-XXXX)",
            region="usa",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="US_ITIN",
            label="US ITIN",
            description="Individual Taxpayer Identification Number (9XX-XX-XXXX)",
            region="usa",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="US_PASSPORT",
            label="US passport ID",
            description="9-digit / alphanumeric US passport identifiers",
            region="usa",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="US_DRIVER_LICENSE",
            label="US driver license",
            description="State driver license IDs with license context",
            region="usa",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="US_BANK_NUMBER",
            label="US bank account ID",
            description="US routing and account numbers in financial context",
            region="usa",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="MEDICAL_LICENSE",
            label="US medical license ID",
            description="DEA and medical practitioner license numbers",
            region="usa",
            source="builtin",
            enabled=True,
        ),
        # European Union
        PiiEntityDefinition(
            key="ES_NIF",
            label="Spain NIF",
            description="Spanish DNI/NIF tax identifier (checksum validated)",
            region="eu",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="ES_NIE",
            label="Spain NIE",
            description="Spanish foreigner identification number (X/Y/Z prefix)",
            region="eu",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="IT_FISCAL_CODE",
            label="Italy fiscal code",
            description="16-character Italian Codice Fiscale",
            region="eu",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="IT_IDENTITY_CARD",
            label="Italy identity card",
            description="Italian Carta d'Identita (electronic/paper)",
            region="eu",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="IT_PASSPORT",
            label="Italy passport",
            description="Italian passport number (2 letters + 7 digits)",
            region="eu",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="IT_DRIVER_LICENSE",
            label="Italy driver license",
            description="Italian Patente di guida number",
            region="eu",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="IT_VAT_CODE",
            label="Italy VAT number",
            description="11-digit Italian Partita IVA (off by default)",
            region="eu",
            source="builtin",
            enabled=False,
        ),
        PiiEntityDefinition(
            key="PL_PESEL",
            label="Poland PESEL",
            description="11-digit Polish national ID (weighted checksum)",
            region="eu",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="FI_PERSONAL_IDENTITY_CODE",
            label="Finland personal ID",
            description="Finnish Henkilotunnus (DDMMYY[-+A]NNNC)",
            region="eu",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="UK_NHS",
            label="UK NHS number",
            description="10-digit UK National Health Service number (mod-11 check)",
            region="eu",
            source="builtin",
            enabled=True,
        ),
        PiiEntityDefinition(
            key="LU_NATIONAL_ID",
            label="Luxembourg national ID",
            description="13-digit Matricule national (YYYYMMDDXXXXX)",
            region="eu",
            source="custom",
            enabled=True,
            pattern=r"\b(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{5}\b",
        ),
        PiiEntityDefinition(
            key="DE_TAX_ID",
            label="Germany tax ID",
            description="German Steuer-ID (11 digits with tax/Steuer context or standalone)",
            region="eu",
            source="custom",
            enabled=True,
            pattern=r"\b[1-9]\d{10}\b",
        ),
        PiiEntityDefinition(
            key="FR_SSN",
            label="France social security no.",
            description="15-digit INSEE / NIR social security identifier",
            region="eu",
            source="custom",
            enabled=True,
            pattern=r"\b[12]\s?\d{2}\s?(?:0[1-9]|1[0-2]|[2-9]\d)\s?(?:\d{2}|2[AB])\s?\d{3}\s?\d{3}\s?\d{2}\b",
        ),
        PiiEntityDefinition(
            key="BE_NATIONAL_NUMBER",
            label="Belgium national number",
            description="11-digit Belgian Rijksregisternummer (YY.MM.DD-XXX.CC)",
            region="eu",
            source="custom",
            enabled=True,
            pattern=r"\b\d{2}\.\d{2}\.\d{2}-\d{3}\.\d{2}\b",
        ),
        PiiEntityDefinition(
            key="EU_VAT_NUMBER",
            label="EU VAT number",
            description="European Union member state VAT ID (e.g. DE123456789, FRXX123456789)",
            region="eu",
            source="custom",
            enabled=False,
            pattern=r"\b(?:AT|BE|BG|CY|CZ|DE|DK|EE|EL|ES|FI|FR|HR|HU|IE|IT|LT|LU|LV|MT|NL|PL|PT|RO|SE|SI|SK)[A-Z0-9]{8,12}\b",
        ),
    ]


def default_pii_policy() -> PiiMaskingPolicy:
    return PiiMaskingPolicy(
        mask_external_models=True,
        also_mask_local_models=False,
        restore_masked_values_in_answers=True,
        min_name_length=2,
        never_mask_regexes=[],
        active_preset="custom",
        entities=default_pii_entities(),
    )
