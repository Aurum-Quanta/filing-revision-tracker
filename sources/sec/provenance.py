"""Where an export came from: when it ran and which pipeline code it ran beside.

The pipeline commit is the one checked out when the export ran. The database
holds whatever that pipeline last built, so `pipelineModified` records whether
the checkout had uncommitted changes to tracked files at the time.
"""

import re
import subprocess
from datetime import UTC, datetime
from pathlib import Path

# The SEC pipeline's checkout, in the folder that holds this repository.
DEFAULT_PIPELINE_DIR = Path(__file__).resolve().parents[3] / "sec-restatement-analysis"
COMMIT_PATTERN = re.compile(r"[0-9a-f]{40}")


def git_output(repository: Path, *arguments: str) -> str:
    """Run a read-only git command in `repository` and return its output."""
    completed = subprocess.run(
        ["git", "-C", str(repository), *arguments],
        check=True,
        capture_output=True,
        text=True,
    )
    return completed.stdout.strip()


def pipeline_provenance(pipeline_dir: Path) -> dict:
    status = git_output(pipeline_dir, "status", "--porcelain", "--untracked-files=no")
    return {
        "pipelineCommit": git_output(pipeline_dir, "rev-parse", "HEAD"),
        "pipelineModified": bool(status),
    }


def export_time() -> str:
    """The current time in UTC, to the second, in ISO 8601."""
    return datetime.now(UTC).isoformat(timespec="seconds")


def has_provenance(manifest: dict) -> bool:
    try:
        datetime.fromisoformat(manifest["exportedAt"])
    except (KeyError, TypeError, ValueError):
        return False
    commit = str(manifest.get("pipelineCommit"))
    modified = manifest.get("pipelineModified")
    return COMMIT_PATTERN.fullmatch(commit) is not None and isinstance(modified, bool)
