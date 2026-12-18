"""Tests for dashboard metrics computation."""

from __future__ import annotations

import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.main import _compute_metrics  # noqa: E402


def test_activity_and_memory_counters_count_their_own_events():
    now = datetime.now(UTC)
    entries = [
        {
            "timestamp": (now - timedelta(minutes=1)).isoformat(),
            "event": "memory.retrieved",
            "level": "INFO",
            "fields": {},
        },
        {
            "timestamp": (now - timedelta(minutes=1)).isoformat(),
            "event": "log.python",
            "level": "INFO",
            "fields": {},
        },
        {
            "timestamp": (now - timedelta(minutes=3)).isoformat(),
            "event": "memory.retrieved",
            "level": "INFO",
            "fields": {},
        },
    ]

    metrics = _compute_metrics(entries)

    assert sum(metrics["activity_series"]) == 3
    assert metrics["memory_retrieved_today"] == 2
    assert "context_retrieved_today" not in metrics
