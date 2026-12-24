"""Public URL validation and SSRF protection.

Blocks non-HTTP(S) schemes and any private, loopback, link-local, multicast,
reserved, or unspecified IP addresses (including after DNS resolution and
optional redirect hops). Note: link-check mode NEVER fetches the URL.
"""

from __future__ import annotations

import ipaddress
import socket
from urllib.parse import urljoin, urlparse

import requests

ALLOWED_SCHEMES = {"http", "https"}


class UnsafeURLError(Exception):
    """Raised when a URL fails scheme or public-address validation."""


def _is_public_ip(ip_str: str) -> bool:
    ip = ipaddress.ip_address(ip_str)
    return not (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    )


def validate_public_url(url: str, *, resolve_dns: bool = True) -> str:
    """Validate that `url` is http/https and does not target private/local hosts."""
    if not url or not isinstance(url, str):
        raise UnsafeURLError("URL is empty.")
    cleaned = url.strip()
    if any(c in cleaned for c in ("\r", "\n", "\x00")):
        raise UnsafeURLError("URL contains invalid control characters.")

    parsed = urlparse(cleaned)
    if parsed.scheme.lower() not in ALLOWED_SCHEMES:
        raise UnsafeURLError("Only http and https links are allowed.")
    host = parsed.hostname
    if not host:
        raise UnsafeURLError("URL has no hostname.")

    lower_host = host.lower()
    if lower_host in {"localhost", "localhost.localdomain"} or lower_host.endswith(".localhost"):
        raise UnsafeURLError("Local addresses are blocked.")

    # Direct IP literal check (IPv4 or IPv6).
    try:
        ip = ipaddress.ip_address(host)
        if not _is_public_ip(str(ip)):
            raise UnsafeURLError("Private or local IP addresses are blocked.")
        return cleaned
    except ValueError:
        pass

    if not resolve_dns:
        return cleaned

    try:
        infos = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80), proto=socket.IPPROTO_TCP)
    except socket.gaierror as exc:
        raise UnsafeURLError(f"Could not resolve hostname: {exc}") from exc

    if not infos:
        raise UnsafeURLError("Hostname resolved to no addresses.")

    for info in infos:
        ip_str = info[4][0]
        if not _is_public_ip(ip_str):
            raise UnsafeURLError("Hostname resolves to a private or local address.")

    return cleaned


def safe_head_check(url: str, *, max_redirects: int = 3, timeout: float = 4.0) -> str:
    """Optional redirect-safe HEAD validator; never used by rule-based link check."""
    current = validate_public_url(url, resolve_dns=True)
    for _ in range(max_redirects):
        resp = requests.head(current, allow_redirects=False, timeout=timeout)
        if resp.is_redirect and "Location" in resp.headers:
            next_url = urljoin(current, resp.headers["Location"])
            current = validate_public_url(next_url, resolve_dns=True)
            continue
        return current
    return current
