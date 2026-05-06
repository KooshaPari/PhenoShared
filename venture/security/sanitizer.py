"""Venture Platform - Prompt Sanitizer

Sanitizes prompts and text content to prevent secret leakage.
Implements regex patterns for common secret types.
"""

import re
from typing import Any


class PromptSanitizer:
    """Sanitizer for removing sensitive data from prompts and text.

    Uses regex patterns to detect and redact API keys, tokens,
    private keys, database URLs, and other secrets.
    """

    # API Key patterns
    _AWS_KEY_PATTERN = re.compile(
        r'(?i)(aws[_-]?access[_-]?key[_-]?id|aws[_-]?secret[_-]?access[_-]?key)\s*[:=]\s*["\']?([A-Za-z0-9/+=]{20,})["\']?',
        re.IGNORECASE,
    )
    _GITHUB_TOKEN_PATTERN = re.compile(
        r"(?i)(github[_-]?token|gh[_-]?token|gho_[a-zA-Z0-9]{36})", re.IGNORECASE
    )
    _OPENAI_KEY_PATTERN = re.compile(
        r"(?i)(openai[_-]?api[_-]?key|sk-[a-zA-Z0-9]{20,})", re.IGNORECASE
    )
    _ANTHROPIC_KEY_PATTERN = re.compile(
        r"(?i)(anthropic[_-]?api[_-]?key|sk-ant-[a-zA-Z0-9-]{20,})", re.IGNORECASE
    )

    # Bearer token pattern
    _BEARER_TOKEN_PATTERN = re.compile(
        r"(?i)bearer\s+([a-zA-Z0-9_=-]{20,})", re.IGNORECASE
    )

    # Private key patterns
    _RSA_KEY_PATTERN = re.compile(
        r"-----BEGIN\s+RSA\s+PRIVATE\s+KEY-----", re.IGNORECASE
    )
    _EC_KEY_PATTERN = re.compile(r"-----BEGIN\s+EC\s+PRIVATE\s+KEY-----", re.IGNORECASE)
    _ED25519_KEY_PATTERN = re.compile(
        r"-----BEGIN\s+(OPENSSH\s+)?PRIVATE\s+KEY(\s+FILE)?-----", re.IGNORECASE
    )

    # Database URL pattern
    _DB_URL_PATTERN = re.compile(
        r'(?i)(postgresql|mysql|mongodb|redis|amqp)://[^\s"\']{10,}', re.IGNORECASE
    )

    # Generic secret patterns (in context)
    _PASSWORD_IN_CONTEXT = re.compile(
        r'(?i)(password|passwd|pwd)\s*[:=]\s*["\']?([^\s"\']{4,})["\']?', re.IGNORECASE
    )
    _SECRET_IN_CONTEXT = re.compile(
        r'(?i)secret\s*[:=]\s*["\']?([^\s"\']{4,})["\']?', re.IGNORECASE
    )
    _TOKEN_IN_CONTEXT = re.compile(
        r'(?i)(api[_-]?token|auth[_-]?token|access[_-]?token)\s*[:=]\s*["\']?([a-zA-Z0-9_=-]{10,})["\']?',
        re.IGNORECASE,
    )

    # SSH key pattern
    _SSH_KEY_PATTERN = re.compile(
        r"ssh-(rsa|ed25519|ecdsa)\s+[A-Za-z0-9+/]+={0,3}", re.IGNORECASE
    )

    # Generic high-entropy string (fallback)
    _HIGH_ENTROPY = re.compile(
        r"(?<![A-Za-z0-9])([a-zA-Z0-9]{32,}://)?[a-zA-Z0-9]{40,}(?![A-Za-z0-9])"
    )

    def __init__(self, replacement: str = "[REDACTED]"):
        """Initialize sanitizer.

        Args:
            replacement: String to replace detected secrets with.
        """
        self.replacement = replacement

    def sanitize(self, text: str) -> str:
        """Sanitize text by replacing all detected secrets.

        Args:
            text: Input text to sanitize.

        Returns:
            Sanitized text with secrets replaced.
        """
        if not text:
            return text

        result = text

        # API Keys
        result = self._AWS_KEY_PATTERN.sub(r"\1: " + self.replacement, result)
        result = self._GITHUB_TOKEN_PATTERN.sub(
            "github_token: " + self.replacement, result
        )
        result = self._OPENAI_KEY_PATTERN.sub(
            "openai_api_key: " + self.replacement, result
        )
        result = self._ANTHROPIC_KEY_PATTERN.sub(
            "anthropic_api_key: " + self.replacement, result
        )

        # Bearer tokens
        result = self._BEARER_TOKEN_PATTERN.sub("Bearer " + self.replacement, result)

        # Private keys
        result = self._RSA_KEY_PATTERN.sub("-----BEGIN RSA PRIVATE KEY-----", result)
        result = self._EC_KEY_PATTERN.sub("-----BEGIN EC PRIVATE KEY-----", result)
        result = self._ED25519_KEY_PATTERN.sub("-----BEGIN PRIVATE KEY-----", result)

        # Database URLs
        result = self._DB_URL_PATTERN.sub(self.replacement + "://***", result)

        # SSH keys
        result = self._SSH_KEY_PATTERN.sub("ssh-*** " + self.replacement, result)

        # Generic secrets in context
        result = self._PASSWORD_IN_CONTEXT.sub(r"\1: " + self.replacement, result)
        result = self._SECRET_IN_CONTEXT.sub("secret: " + self.replacement, result)
        result = self._TOKEN_IN_CONTEXT.sub(r"\1: " + self.replacement, result)

        return result

    def detect_secrets(self, text: str) -> list[dict[str, Any]]:
        """Detect all secrets in text without replacing them.

        Args:
            text: Input text to scan.

        Returns:
            List of detected secrets with type and match info.
        """
        if not text:
            return []

        secrets = []

        # Check each pattern
        patterns = [
            ("aws_key", self._AWS_KEY_PATTERN),
            ("github_token", self._GITHUB_TOKEN_PATTERN),
            ("openai_key", self._OPENAI_KEY_PATTERN),
            ("anthropic_key", self._ANTHROPIC_KEY_PATTERN),
            ("bearer_token", self._BEARER_TOKEN_PATTERN),
            ("rsa_private_key", self._RSA_KEY_PATTERN),
            ("ec_private_key", self._EC_KEY_PATTERN),
            ("private_key", self._ED25519_KEY_PATTERN),
            ("db_url", self._DB_URL_PATTERN),
            ("ssh_key", self._SSH_KEY_PATTERN),
            ("password", self._PASSWORD_IN_CONTEXT),
            ("secret", self._SECRET_IN_CONTEXT),
            ("token", self._TOKEN_IN_CONTEXT),
        ]

        for secret_type, pattern in patterns:
            for match in pattern.finditer(text):
                secrets.append(
                    {
                        "type": secret_type,
                        "match": match.group(0)[:50] + "..."
                        if len(match.group(0)) > 50
                        else match.group(0),
                        "start": match.start(),
                        "end": match.end(),
                    }
                )

        return secrets

    def is_safe(self, text: str) -> bool:
        """Check if text appears to be safe (no secrets detected).

        Args:
            text: Input text to check.

        Returns:
            True if no secrets detected, False otherwise.
        """
        return len(self.detect_secrets(text)) == 0


# Global sanitizer instance
_sanitizer: PromptSanitizer | None = None


def get_sanitizer() -> PromptSanitizer:
    """Get the global sanitizer instance."""
    global _sanitizer
    if _sanitizer is None:
        _sanitizer = PromptSanitizer()
    return _sanitizer


def sanitize(text: str) -> str:
    """Convenience function to sanitize text using global sanitizer."""
    return get_sanitizer().sanitize(text)
