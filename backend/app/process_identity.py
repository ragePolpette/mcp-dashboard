"""Facts about a process id: is it alive, when did it start, which processes does it own.

Used for services that are switched off in an orderly way. ``os.kill(pid, 0)`` is not a liveness
check on Windows (signal 0 is CTRL_C_EVENT there), and a pid file alone does not say whether the
number still belongs to the process it was written for.
"""

from __future__ import annotations

import ctypes
import os
import subprocess
from pathlib import Path

PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
SYNCHRONIZE = 0x00100000
WAIT_TIMEOUT = 0x102
ERROR_ACCESS_DENIED = 5
_FILETIME_EPOCH_SECONDS = 11_644_473_600  # 1601-01-01 to 1970-01-01
# The dashboard writes the pid file right after creating the process. The margin covers the
# one-second resolution of the Linux boot time and small clock corrections.
PID_FILE_MARGIN_SECONDS = 10.0


def _kernel32():
    from ctypes import wintypes

    api = ctypes.WinDLL("kernel32", use_last_error=True)
    api.OpenProcess.argtypes = (wintypes.DWORD, wintypes.BOOL, wintypes.DWORD)
    api.OpenProcess.restype = wintypes.HANDLE
    api.WaitForSingleObject.argtypes = (wintypes.HANDLE, wintypes.DWORD)
    api.WaitForSingleObject.restype = wintypes.DWORD
    api.GetProcessTimes.argtypes = (wintypes.HANDLE, *([ctypes.POINTER(wintypes.FILETIME)] * 4))
    api.GetProcessTimes.restype = wintypes.BOOL
    api.CloseHandle.argtypes = (wintypes.HANDLE,)
    return api


def windows_is_alive(pid: int) -> bool:
    api = _kernel32()
    handle = api.OpenProcess(SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
    if not handle:
        return ctypes.get_last_error() == ERROR_ACCESS_DENIED
    try:
        return api.WaitForSingleObject(handle, 0) == WAIT_TIMEOUT
    finally:
        api.CloseHandle(handle)


def _windows_started_at(pid: int) -> float | None:
    from ctypes import wintypes

    api = _kernel32()
    handle = api.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
    if not handle:
        return None
    try:
        created, *others = [wintypes.FILETIME() for _ in range(4)]
        if not api.GetProcessTimes(handle, ctypes.byref(created), *(ctypes.byref(item) for item in others)):
            return None
        ticks = (created.dwHighDateTime << 32) | created.dwLowDateTime
        return ticks / 10_000_000 - _FILETIME_EPOCH_SECONDS
    finally:
        api.CloseHandle(handle)


def _proc_started_at(pid: int) -> float | None:
    try:
        stat = Path(f"/proc/{pid}/stat").read_text(encoding="utf-8", errors="replace")
        start_ticks = int(stat.rpartition(")")[2].split()[19])  # field 22; the name may contain spaces
        boot = next(line for line in Path("/proc/stat").read_text(encoding="utf-8").splitlines()
                    if line.startswith("btime "))
        return int(boot.split()[1]) + start_ticks / os.sysconf("SC_CLK_TCK")
    except (OSError, ValueError, IndexError, StopIteration):
        return None


def started_at(pid: int) -> float | None:
    """Start time as a Unix timestamp, or None where it cannot be read."""
    return _windows_started_at(pid) if os.name == "nt" else _proc_started_at(pid)


def matches_pid_file(pid: int, pid_file: Path) -> bool:
    """False when ``pid`` was certainly not started together with ``pid_file`` (reused or wrong number)."""
    started = started_at(pid)
    if started is None:
        return True
    try:
        written = pid_file.stat().st_mtime
    except OSError:
        return False
    return abs(written - started) <= PID_FILE_MARGIN_SECONDS


def posix_descendants(pid: int) -> list[int]:
    """Children, grandchildren and so on (what ``taskkill /T`` covers on Windows)."""
    try:
        listing = subprocess.run(["ps", "-A", "-o", "pid=,ppid="], capture_output=True, text=True, check=False, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return []
    children: dict[int, list[int]] = {}
    for line in listing.stdout.splitlines():
        parts = line.split()
        if len(parts) == 2 and all(part.isdigit() for part in parts):
            children.setdefault(int(parts[1]), []).append(int(parts[0]))
    found: list[int] = []
    queue = [pid]
    while queue:
        for child in children.get(queue.pop(), []):
            if child not in found and child != pid:
                found.append(child)
                queue.append(child)
    return found
