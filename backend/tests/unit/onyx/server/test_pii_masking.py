from onyx.server.pii_masking.detector import PiiMaskSession
from onyx.server.pii_masking.detector import StreamingPlaceholderRestorer
from onyx.server.pii_masking.detector import is_local_llm_provider
from onyx.server.pii_masking.detector import mask_messages_for_llm
from onyx.server.pii_masking.detector import restore_text
from onyx.server.pii_masking.models import default_pii_policy


def test_pii_masking_and_restoration() -> None:
    policy = default_pii_policy()
    session = PiiMaskSession(policy)
    text = (
        "Email john.miller@acme.de or call +1 415-555-0192. "
        "SSN 123-45-6789, IBAN DE89370400440532013000."
    )
    masked, matches = session.mask_text(text)

    assert "john.miller@acme.de" not in masked
    assert "123-45-6789" not in masked
    assert "DE89370400440532013000" not in masked
    assert len(matches) >= 3
    assert restore_text(masked, session.placeholder_map) == text


def test_never_mask_regex_exemption_and_min_name_length() -> None:
    policy = default_pii_policy()
    policy.never_mask_regexes = [r"\bINV-\d{4}\b"]
    policy.min_name_length = 4
    session = PiiMaskSession(policy)

    # Bo Li has short words (<4), INV-2026 is exempt, Alice Henderson should mask
    text = "Invoice INV-2026 prepared by Bo Li and Alice Henderson."
    masked, _ = session.mask_text(text)
    assert "INV-2026" in masked
    assert "Bo Li" in masked
    assert "Alice Henderson" not in masked


def test_local_vs_external_llm_policy() -> None:
    policy = default_pii_policy()
    policy.mask_external_models = True
    policy.also_mask_local_models = False

    messages = [{"role": "user", "content": "Reach Jane Doe at jane@example.com"}]
    local_masked, local_map = mask_messages_for_llm(
        messages,
        policy,
        model_provider="ollama_chat",
        api_base="http://host.docker.internal:11434",
    )
    assert local_map == {}
    assert "jane@example.com" in local_masked[0]["content"]

    ext_masked, ext_map = mask_messages_for_llm(
        messages,
        policy,
        model_provider="openai",
        api_base=None,
    )
    assert "jane@example.com" not in ext_masked[0]["content"]
    assert ext_map
    assert not is_local_llm_provider("openai", None)
    assert is_local_llm_provider("ollama", "http://localhost:11434")


def test_streaming_placeholder_restorer_handles_split_tokens() -> None:
    pmap = {"<EMAIL_ADDRESS_1>": "alice@acme.io"}
    restorer = StreamingPlaceholderRestorer(pmap)
    deltas = ["Hello <EM", "AIL_ADDRESS_1", ">! How <can", " I help?"]
    out = "".join(restorer.process_delta(d) for d in deltas) + restorer.flush()
    assert out == "Hello alice@acme.io! How <can I help?"
