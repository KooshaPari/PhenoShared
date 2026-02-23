"""Venture - Autonomous AI economic civilization platform."""

import sys

# Python version requirements: CPython 3.14+ or PyPy 3.11+
if sys.implementation.name == "cpython" and sys.version_info < (3, 14):
    raise RuntimeError("Venture requires CPython 3.14+. For PyPy, use PyPy 3.11+")
if sys.implementation.name == "pypy" and sys.version_info < (3, 11):
    raise RuntimeError("Venture requires PyPy 3.11+. For CPython, use 3.14+")

__version__ = "0.1.0"
