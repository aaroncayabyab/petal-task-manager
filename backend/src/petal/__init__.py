"""Petal: a cosy all-in-one task manager."""


def main() -> None:
    """`uv run petal` — serve the API and built frontend on :8000."""
    import os

    import uvicorn

    uvicorn.run(
        "petal.main:app",
        host=os.environ.get("PETAL_HOST", "127.0.0.1"),
        port=int(os.environ.get("PETAL_PORT", "8000")),
        reload=os.environ.get("PETAL_RELOAD") == "1",
    )
