"""Pluggable parsers for raw log lines."""

from __future__ import annotations

import json
import re
from typing import Any

from .models import ParsedLogEntry

_PY_LOG_RE = re.compile(
    r"^(?P<timestamp>\d{4}-\d{2}-\d{2}[\sT][0-9:,.\-+:]+)\s+\[(?P<level>[A-Z]+)\]\s+(?P<logger>[^:]+):\s+(?P<message>.*)$"
)
_UVICORN_ACCESS_RE = re.compile(
    r"^(?P<level>INFO|WARNING|ERROR):\s+(?P<client>[\d\.:]+)\s+-\s+\"(?P<method>[A-Z]+)\s+(?P<path>[^ ]+)\s+HTTP/[0-9.]+\"\s+(?P<status>\d+)\s+(?P<status_text>.*)$"
)
_NODE_DEPRECATION_RE = re.compile(
    r"^\(node:(?P<pid>\d+)\)\s+\[(?P<code>[A-Z0-9]+)\]\s+DeprecationWarning:\s+(?P<message>.*)$"
)
_DB_MCP_EVENT_RE = re.compile(
    r"^\[(?P<logger>DB_[A-Z0-9_]+_MCP)\]\s+(?P<timestamp>\d{4}-\d{2}-\d{2}T[0-9:.]+Z)\s+(?P<event>[a-z_]+)\s+(?P<payload>\{.*\})$"
)
_MCP_ACTIVITY_RE = re.compile(
    r"^\[(?P<logger>MCP_ACTIVITY)\]\s+(?P<payload>\{.*\})$"
)


def _normalize_level(value: str | None, fallback: str = "INFO") -> str:
    if not value:
        return fallback
    level = value.strip().upper()
    if level in {"DEBUG", "INFO", "WARN", "WARNING", "ERROR", "CRITICAL"}:
        return "WARN" if level == "WARNING" else level
    # .NET Microsoft.Extensions.Logging level names.
    if level == "INFORMATION":
        return "INFO"
    if level == "TRACE":
        return "DEBUG"
    return fallback


# Keys written by the .NET JSON console formatter (JsonConsoleFormatter).
_DOTNET_JSON_KEYS = {"Message", "LogLevel", "Timestamp", "Category"}


def _first(payload: dict[str, Any], *keys: str) -> Any:
    for key in keys:
        value = payload.get(key)
        if value:
            return value
    return None


def _apply_json_parser(line: str, entry: ParsedLogEntry) -> bool:
    text = line.strip()
    if not text.startswith("{") or not text.endswith("}"):
        return False
    try:
        payload = json.loads(text)
    except json.JSONDecodeError:
        return False
    if not isinstance(payload, dict):
        return False

    entry.raw = line
    entry.message = str(_first(payload, "message", "msg", "Message") or line).strip()
    entry.level = _normalize_level(str(_first(payload, "level", "severity", "LogLevel") or "INFO"))
    entry.timestamp = str(_first(payload, "timestamp", "ts", "Timestamp") or "") or None
    entry.logger = str(_first(payload, "logger", "source", "Category") or "") or None
    entry.event = str(payload.get("event") or "log.json")
    consumed = {"message", "msg", "level", "severity", "timestamp", "ts", "logger", "source", "event"}
    if not consumed & payload.keys():
        consumed |= _DOTNET_JSON_KEYS
    entry.fields.update({k: v for k, v in payload.items() if k not in consumed})
    entry.tags.append("json")
    return True


def _apply_python_parser(line: str, entry: ParsedLogEntry) -> bool:
    match = _PY_LOG_RE.match(line.strip())
    if not match:
        return False
    entry.raw = line
    entry.message = match.group("message")
    entry.level = _normalize_level(match.group("level"))
    entry.timestamp = match.group("timestamp")
    entry.logger = match.group("logger")
    entry.event = "log.python"
    entry.tags.append("python")
    return True


def _apply_uvicorn_access_parser(line: str, entry: ParsedLogEntry) -> bool:
    match = _UVICORN_ACCESS_RE.match(line.strip())
    if not match:
        return False
    entry.raw = line
    entry.message = f'{match.group("method")} {match.group("path")} -> {match.group("status")}'
    entry.level = _normalize_level(match.group("level"))
    entry.event = "http.request"
    entry.fields.update(
        {
            "client": match.group("client"),
            "method": match.group("method"),
            "path": match.group("path"),
            "status": int(match.group("status")),
            "status_text": match.group("status_text").strip(),
        }
    )
    entry.tags.extend(["http", "access"])
    return True


def _apply_node_deprecation_parser(line: str, entry: ParsedLogEntry) -> bool:
    match = _NODE_DEPRECATION_RE.match(line.strip())
    if not match:
        return False
    entry.raw = line
    entry.message = match.group("message")
    entry.level = "WARN"
    entry.event = "node.deprecation"
    entry.fields.update({"pid": int(match.group("pid")), "deprecation_code": match.group("code")})
    entry.tags.extend(["node", "deprecation"])
    return True


def _apply_db_mcp_event_parser(line: str, entry: ParsedLogEntry) -> bool:
    match = _DB_MCP_EVENT_RE.match(line.strip())
    if not match:
        return False

    payload_text = match.group("payload")
    try:
        payload = json.loads(payload_text)
    except json.JSONDecodeError:
        return False
    if not isinstance(payload, dict):
        return False

    event = match.group("event")
    entry.raw = line
    entry.logger = match.group("logger")
    entry.timestamp = match.group("timestamp")
    entry.event = event
    entry.fields.update(payload)
    entry.level = _normalize_level(str(payload.get("level") or entry.level or "INFO"))
    entry.message = str(payload.get("message") or line.rstrip("\r\n")).strip()
    entry.tags.extend(["db-mcp", "embedded-timestamp"])
    return True


def _apply_mcp_activity_parser(line: str, entry: ParsedLogEntry) -> bool:
    match = _MCP_ACTIVITY_RE.match(line.strip())
    if not match:
        return False

    payload_text = match.group("payload")
    try:
        payload = json.loads(payload_text)
    except json.JSONDecodeError:
        return False
    if not isinstance(payload, dict):
        return False

    entry.raw = line
    entry.logger = match.group("logger")
    entry.timestamp = str(payload.get("timestamp") or entry.timestamp or "") or None
    entry.event = str(payload.get("event") or entry.event or "mcp.activity")
    entry.fields.update({k: v for k, v in payload.items() if k not in {"timestamp", "event"}})
    entry.level = _normalize_level(str(payload.get("level") or entry.level or "INFO"))
    entry.message = str(payload.get("message") or entry.event).strip()
    entry.tags.extend(["mcp-activity", "embedded-timestamp"])
    return True


_LLM_BB_MCP_EVENT_RE = re.compile(
    r"^\[(?P<logger>LLM_BB_MCP)\]\s+(?P<timestamp>\d{4}-\d{2}-\d{2}T[0-9:.]+Z)\s+(?P<event>[a-z_.]+)\s+(?P<payload>\{.*\})$"
)


def _apply_llm_bb_mcp_event_parser(line: str, entry: ParsedLogEntry) -> bool:
    match = _LLM_BB_MCP_EVENT_RE.match(line.strip())
    if not match:
        return False

    payload_text = match.group("payload")
    try:
        payload = json.loads(payload_text)
    except json.JSONDecodeError:
        return False
    if not isinstance(payload, dict):
        return False

    event = match.group("event")
    entry.raw = line
    entry.logger = match.group("logger")
    entry.timestamp = match.group("timestamp")
    entry.event = event
    entry.fields.update(payload)
    entry.level = _normalize_level(str(payload.get("level") or entry.level or "INFO"))
    entry.message = str(payload.get("message") or line.rstrip("\r\n")).strip()
    entry.tags.extend(["llm-bb-mcp", "embedded-timestamp"])
    return True


_LLM_JENKINS_MCP_EVENT_RE = re.compile(
    r"^\[(?P<logger>LLM_JENKINS_MCP)\]\s+(?P<timestamp>\d{4}-\d{2}-\d{2}T[0-9:.]+Z)\s+(?P<event>[a-z_.]+)\s+(?P<payload>\{.*\})$"
)


def _apply_llm_jenkins_mcp_event_parser(line: str, entry: ParsedLogEntry) -> bool:
    match = _LLM_JENKINS_MCP_EVENT_RE.match(line.strip())
    if not match:
        return False

    payload_text = match.group("payload")
    try:
        payload = json.loads(payload_text)
    except json.JSONDecodeError:
        return False
    if not isinstance(payload, dict):
        return False

    event = match.group("event")
    entry.raw = line
    entry.logger = match.group("logger")
    entry.timestamp = match.group("timestamp")
    entry.event = event
    entry.fields.update(payload)
    entry.level = _normalize_level(str(payload.get("level") or entry.level or "INFO"))
    tool = payload.get("tool")
    outcome = payload.get("outcome")
    entry.message = str(
        payload.get("message")
        or (f"{tool} -> {outcome}" if tool else line.rstrip("\r\n"))
    ).strip()
    entry.tags.extend(["llm-jenkins-mcp", "embedded-timestamp"])
    return True


_MEMORY_SAVE_TOOLS = {"memory.note", "memory.save", "memory.supersede"}
_MEMORY_READ_TOOLS = {"memory.recall", "memory.get", "memory.list"}
_MEMORY_EMBEDDING_WARNINGS = ("recall fell back to text", "embedding pass stopped", "embedding pass failed")


def _apply_llm_memory_event_parser(line: str, entry: ParsedLogEntry) -> bool:
    """llm-memory v2 JSON logs (MEMORY_LOG_FORMAT=json).

    One `memory.tool` event per tool call (never content or queries), mapped to the
    dashboard events counted by the metrics and alerts; standard-library lines
    (`event: log`) about the embedding provider become `memory.embedding_unavailable`.
    """

    text = line.strip()
    if not text.startswith("{") or '"event"' not in text:
        return False
    try:
        payload = json.loads(text)
    except json.JSONDecodeError:
        return False
    if not isinstance(payload, dict):
        return False
    event = payload.get("event")

    if event == "memory.tool":
        tool = str(payload.get("tool") or "")
        ok = bool(payload.get("ok"))
        if not ok:
            mapped = "memory.secret_rejected" if payload.get("error_code") == "secret_rejected" else "memory.tool_error"
        elif tool in _MEMORY_SAVE_TOOLS:
            mapped = "memory.saved"
        elif tool in _MEMORY_READ_TOOLS:
            mapped = "memory.retrieved"
        else:
            mapped = "memory.projects"
        entry.raw = line
        entry.event = mapped
        entry.timestamp = str(payload.get("timestamp") or "") or None
        entry.level = _normalize_level(str(payload.get("level") or "INFO"))
        entry.logger = "llm-memory"
        entry.fields.update({k: v for k, v in payload.items() if k not in {"event", "timestamp", "level"}})
        outcome = "ok" if ok else str(payload.get("error_code") or "error")
        details = []
        if payload.get("items") is not None:
            details.append(f"{payload.get('items')} items, {payload.get('mode')}")
        if payload.get("degraded"):
            details.append("degraded")
        entry.message = f"{tool} -> {outcome}" + (f" ({', '.join(details)})" if details else "")
        entry.tags.extend(["llm-memory", "llm-memory-tool"] + (["degraded"] if payload.get("degraded") else []))
        return True

    if event == "log" and str(payload.get("logger") or "").startswith("src."):
        message = str(payload.get("message") or "").strip()
        entry.raw = line
        entry.message = message
        entry.timestamp = str(payload.get("timestamp") or "") or None
        entry.level = _normalize_level(str(payload.get("level") or "INFO"))
        entry.logger = str(payload.get("logger"))
        entry.event = ("memory.embedding_unavailable" if message.startswith(_MEMORY_EMBEDDING_WARNINGS)
                       else "log.python")
        entry.tags.append("llm-memory")
        return True
    return False


_EXODIA_EVENT_PREFIX = "exodia."


def _exodia_message_parts(payload: dict[str, Any]) -> list[str]:
    parts = [str(payload[key]) for key in ("ticketKey", "status", "reasonCode") if payload.get(key)]
    duration = payload.get("durationMs")
    if isinstance(duration, (int, float)) and not isinstance(duration, bool):
        parts.append(f"{duration / 1000:.1f} s")
    cost = payload.get("costUsd")
    if isinstance(cost, (int, float)) and not isinstance(cost, bool) and cost > 0:
        parts.append(f"{cost:.2f} USD")
    return parts


def _apply_exodia_event_parser(line: str, entry: ParsedLogEntry) -> bool:
    """Exodia `serve` JSON lines: one `exodia.*` event per line, keys and numbers only, no ticket text."""

    text = line.strip()
    if not text.startswith("{") or '"exodia.' not in text:
        return False
    try:
        payload = json.loads(text)
    except json.JSONDecodeError:
        return False
    if not isinstance(payload, dict):
        return False
    event = payload.get("event")
    if not isinstance(event, str) or not event.startswith(_EXODIA_EVENT_PREFIX):
        return False

    entry.raw = line
    entry.event = event
    entry.timestamp = str(payload.get("ts") or "") or entry.timestamp
    entry.level = _normalize_level(str(payload.get("level") or "INFO"))
    entry.logger = "exodia"
    entry.fields.update({k: v for k, v in payload.items() if k not in {"ts", "level", "event"}})
    entry.message = " · ".join(_exodia_message_parts(payload)) or event.removeprefix(_EXODIA_EVENT_PREFIX)
    entry.tags.append("exodia")
    return True


_PARSER_MAP: dict[str, Any] = {
    "llm_memory_event": _apply_llm_memory_event_parser,
    "exodia_event": _apply_exodia_event_parser,
    "json": _apply_json_parser,
    "python": _apply_python_parser,
    "uvicorn_access": _apply_uvicorn_access_parser,
    "node_deprecation": _apply_node_deprecation_parser,
    "db_mcp_event": _apply_db_mcp_event_parser,
    "mcp_activity": _apply_mcp_activity_parser,
    "llm_bb_mcp_event": _apply_llm_bb_mcp_event_parser,
    "llm_jenkins_mcp_event": _apply_llm_jenkins_mcp_event_parser,
}


def parse_with_chain(line: str, entry: ParsedLogEntry, parser_chain: list[str]) -> ParsedLogEntry:
    """Apply parser chain and fallback to plain text."""

    chain = parser_chain or ["json", "python", "uvicorn_access", "node_deprecation"]
    for parser_name in chain:
        parser = _PARSER_MAP.get(parser_name)
        if parser and parser(line, entry):
            return entry

    entry.raw = line
    entry.message = line.rstrip("\r\n")
    entry.level = _normalize_level(entry.level)
    entry.event = entry.event or "log.line"
    return entry

