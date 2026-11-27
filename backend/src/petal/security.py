"""Keep other websites out of Petal's local server.

Petal has no login: it trusts whoever can reach it, which should only ever be this Mac. Two
browser tricks could otherwise let a web page you visit reach it anyway:

- **Cross-site requests.** A page can send "simple" requests (no JSON body) to
  http://127.0.0.1:47326 without the browser asking first, e.g. POST /api/reset. They carry
  an `Origin` header naming the page's site, so anything that changes data must come from
  Petal's own origin (or from the dev frontend in PETAL_CORS_ORIGINS).
- **DNS rebinding.** A site can point its own domain at 127.0.0.1 and then read Petal as
  "same origin". The browser still sends that domain in `Host`, so only local host names are
  accepted (plus any in PETAL_ALLOWED_HOSTS, e.g. a LAN name if you choose to expose Docker).
"""

import os
from urllib.parse import urlsplit

from starlette.responses import PlainTextResponse
from starlette.types import ASGIApp, Receive, Scope, Send

LOCAL_HOSTS = {"127.0.0.1", "localhost", "::1"}
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def _env_list(name: str) -> list[str]:
    return [v.strip() for v in os.environ.get(name, "").split(",") if v.strip()]


def _host_name(host: str) -> str:
    """'127.0.0.1:47326' -> '127.0.0.1', '[::1]:8000' -> '::1'."""
    return (urlsplit(f"//{host}").hostname or "").lower()


class LocalOnly:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app
        self.hosts = LOCAL_HOSTS | {h.lower() for h in _env_list("PETAL_ALLOWED_HOSTS")}
        self.origins = {o.rstrip("/").lower() for o in _env_list("PETAL_CORS_ORIGINS")}

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = {k.decode("latin-1"): v.decode("latin-1") for k, v in scope["headers"]}
        host = headers.get("host", "")
        if _host_name(host) not in self.hosts:
            return await PlainTextResponse("Unknown host", 400)(scope, receive, send)
        if scope["method"] not in SAFE_METHODS and not self._same_site(headers, host):
            return await PlainTextResponse("Cross-site request refused", 403)(scope, receive, send)
        await self.app(scope, receive, send)

    def _same_site(self, headers: dict[str, str], host: str) -> bool:
        # Browsers send Origin on every cross-origin POST/PATCH/PUT/DELETE (including no-cors
        # and form posts). Tools like curl send none; those already run on this Mac.
        origin = headers.get("origin")
        if origin is None:
            return headers.get("sec-fetch-site", "same-origin") in ("same-origin", "none")
        origin = origin.rstrip("/").lower()
        if origin in self.origins:
            return True
        parts = urlsplit(origin)
        return parts.scheme in ("http", "https") and parts.netloc == host.lower()
