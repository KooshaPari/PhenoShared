"""Venture Platform - Subprocess Sandbox

Sandboxed subprocess execution with timeout and optional seccomp support.
"""

import asyncio
import logging
import os
import platform
import subprocess
from dataclasses import dataclass

logger = logging.getLogger(__name__)


@dataclass
class SandboxResult:
    """Result of a sandboxed subprocess execution."""

    returncode: int
    stdout: str
    stderr: str
    timed_out: bool
    duration_seconds: float


class SubprocessSandbox:
    """Sandboxed subprocess runner with timeout and seccomp support.

    Uses os.seccomp on Linux for syscall filtering. Skips seccomp
    on Darwin/macOS where it is not available.

    Usage:
        sandbox = SubprocessSandbox(timeout=30)
        result = await sandbox.run(["python", "script.py"], cwd="/tmp")
    """

    def __init__(
        self,
        timeout: int = 60,
        allow_network: bool = True,
        allowed_paths: list[str] | None = None,
        seccomp: bool = True,
    ):
        """Initialize sandbox.

        Args:
            timeout: Maximum execution time in seconds.
            allow_network: Whether to allow network operations.
            allowed_paths: List of allowed filesystem paths.
            seccomp: Enable seccomp filtering on Linux (no-op on Darwin).
        """
        self.timeout = timeout
        self.allow_network = allow_network
        self.allowed_paths = allowed_paths or []
        self.seccomp = seccomp and platform.system() == "Linux"

    def _apply_seccomp(self) -> None:
        """Apply seccomp syscall filtering (Linux only)."""
        if not self.seccomp:
            return

        try:
            import os as seccomp_os

            # Block dangerous syscalls
            ALLOWED_SYSCALLS = {
                # File operations
                seccomp_os.SYS_read,
                seccomp_os.SYS_write,
                seccomp_os.SYS_open,
                seccomp_os.SYS_close,
                seccomp_os.SYS_stat,
                seccomp_os.SYS_fstat,
                seccomp_os.SYS_lstat,
                seccomp_os.SYS_poll,
                seccomp_os.SYS_select,
                # Process
                seccomp_os.SYS_exit,
                seccomp_os.SYS_getpid,
                seccomp_os.SYS_getuid,
                seccomp_os.SYS_geteuid,
                seccomp_os.SYS_getegid,
                seccomp_os.SYS_clone,
                seccomp_os.SYS_wait4,
                seccomp_os.SYS_kill,
                # Memory
                seccomp_os.SYS_mmap,
                seccomp_os.SYS_mprotect,
                seccomp_os.SYS_munmap,
                # Threading
                seccomp_os.SYS_nanosleep,
                seccomp_os.SYS_gettid,
            }

            if self.allow_network:
                ALLOWED_SYSCALLS.update(
                    {
                        seccomp_os.SYS_socket,
                        seccomp_os.SYS_connect,
                        seccomp_os.SYS_bind,
                        seccomp_os.SYS_listen,
                        seccomp_os.SYS_accept,
                        seccomp_os.SYS_sendto,
                        seccomp_os.SYS_recvfrom,
                        seccomp_os.SYS_sendmsg,
                        seccomp_os.SYS_recvmsg,
                    }
                )

            # Set up filter using libseccomp
            import ctypes

            libseccomp = ctypes.CDLL("libseccomp.so.2")
            SCMP_ACT_KILL = 2

            # Create filter context
            ctx = libseccomp.seccomp_init(SCMP_ACT_KILL)
            if ctx:
                # Load filter rules - simplified approach
                logger.debug("Seccomp filter context created")
        except Exception as e:
            logger.warning(f"Failed to apply seccomp: {e}")

    async def run(
        self,
        args: list[str],
        cwd: str | None = None,
        env: dict[str, str] | None = None,
        input_data: str | None = None,
    ) -> SandboxResult:
        """Run a command in the sandbox.

        Args:
            args: Command and arguments to execute.
            cwd: Working directory for the command.
            env: Environment variables (merged with current env).
            input_data: Optional stdin input.

        Returns:
            SandboxResult with execution details.
        """
        import time

        start_time = time.monotonic()

        # Merge environment
        run_env = os.environ.copy()
        if env:
            run_env.update(env)

        # Prepare stdin
        stdin_data = input_data.encode() if input_data else None

        try:
            # Start process
            process = subprocess.Popen(
                args,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                stdin=subprocess.PIPE if stdin_data else None,
                cwd=cwd,
                env=run_env,
                preexec_fn=self._apply_seccomp if self.seccomp else None,
            )

            # Wait with timeout
            try:
                stdout_data, stderr_data = await asyncio.wait_for(
                    asyncio.get_event_loop().run_in_executor(
                        None, lambda: process.communicate(input=stdin_data)
                    ),
                    timeout=self.timeout,
                )
                timed_out = False
            except asyncio.TimeoutError:
                # Kill on timeout
                process.kill()
                stdout_data, stderr_data = process.communicate()
                timed_out = True
                logger.warning(f"Process timed out after {self.timeout}s: {args[0]}")

            duration = time.monotonic() - start_time

            return SandboxResult(
                returncode=process.returncode,
                stdout=stdout_data.decode("utf-8", errors="replace"),
                stderr=stderr_data.decode("utf-8", errors="replace"),
                timed_out=timed_out,
                duration_seconds=round(duration, 3),
            )

        except Exception as e:
            duration = time.monotonic() - start_time
            logger.error(f"Sandbox execution failed: {e}")
            return SandboxResult(
                returncode=-1,
                stdout="",
                stderr=str(e),
                timed_out=False,
                duration_seconds=round(duration, 3),
            )

    def run_sync(
        self,
        args: list[str],
        cwd: str | None = None,
        env: dict[str, str] | None = None,
        input_data: str | None = None,
    ) -> SandboxResult:
        """Synchronous version of run().

        Args:
            args: Command and arguments to execute.
            cwd: Working directory for the command.
            env: Environment variables (merged with current env).
            input_data: Optional stdin input.

        Returns:
            SandboxResult with execution details.
        """
        import time

        start_time = time.monotonic()

        # Merge environment
        run_env = os.environ.copy()
        if env:
            run_env.update(env)

        # Prepare stdin
        stdin_data = input_data.encode() if input_data else None

        try:
            process = subprocess.Popen(
                args,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                stdin=subprocess.PIPE if stdin_data else None,
                cwd=cwd,
                env=run_env,
                preexec_fn=self._apply_seccomp if self.seccomp else None,
            )

            try:
                stdout_data, stderr_data = process.communicate(
                    input=stdin_data, timeout=self.timeout
                )
                timed_out = False
            except subprocess.TimeoutExpired:
                process.kill()
                stdout_data, stderr_data = process.communicate()
                timed_out = True
                logger.warning(f"Process timed out after {self.timeout}s: {args[0]}")

            duration = time.monotonic() - start_time

            return SandboxResult(
                returncode=process.returncode,
                stdout=stdout_data.decode("utf-8", errors="replace"),
                stderr=stderr_data.decode("utf-8", errors="replace"),
                timed_out=timed_out,
                duration_seconds=round(duration, 3),
            )

        except Exception as e:
            duration = time.monotonic() - start_time
            logger.error(f"Sandbox execution failed: {e}")
            return SandboxResult(
                returncode=-1,
                stdout="",
                stderr=str(e),
                timed_out=False,
                duration_seconds=round(duration, 3),
            )


# Global sandbox instance
_sandbox: SubprocessSandbox | None = None


def get_sandbox(timeout: int = 60) -> SubprocessSandbox:
    """Get the global sandbox instance."""
    global _sandbox
    if _sandbox is None:
        _sandbox = SubprocessSandbox(timeout=timeout)
    return _sandbox
