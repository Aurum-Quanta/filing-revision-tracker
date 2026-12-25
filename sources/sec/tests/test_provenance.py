import subprocess
from datetime import datetime

import pytest

from sources.sec.provenance import export_time, has_provenance, pipeline_provenance

TEST_IDENTITY = ("-c", "user.name=Test", "-c", "user.email=test@example.invalid")
COMMIT = "0123456789abcdef0123456789abcdef01234567"


def git(repository, *arguments):
    subprocess.run(
        ["git", "-C", str(repository), *TEST_IDENTITY, *arguments],
        check=True,
        capture_output=True,
    )


@pytest.fixture
def pipeline(tmp_path):
    git(tmp_path, "init", "--quiet")
    (tmp_path / "model.sql").write_text("select 1")
    git(tmp_path, "add", "model.sql")
    git(tmp_path, "commit", "--quiet", "-m", "model")
    return tmp_path


def test_records_the_checked_out_commit_of_a_clean_pipeline(pipeline):
    head = subprocess.run(
        ["git", "-C", str(pipeline), "rev-parse", "HEAD"],
        check=True,
        capture_output=True,
        text=True,
    ).stdout.strip()
    assert pipeline_provenance(pipeline) == {
        "pipelineCommit": head,
        "pipelineModified": False,
    }


def test_untracked_files_do_not_count_as_modified(pipeline):
    (pipeline / "notes.md").write_text("working notes")
    assert pipeline_provenance(pipeline)["pipelineModified"] is False


def test_uncommitted_change_to_a_tracked_file_counts_as_modified(pipeline):
    (pipeline / "model.sql").write_text("select 2")
    assert pipeline_provenance(pipeline)["pipelineModified"] is True


def test_a_folder_that_is_not_a_git_checkout_stops_the_export(tmp_path):
    with pytest.raises(subprocess.CalledProcessError):
        pipeline_provenance(tmp_path)


def test_export_time_is_utc_to_the_second():
    moment = datetime.fromisoformat(export_time())
    assert moment.utcoffset().total_seconds() == 0
    assert moment.microsecond == 0


@pytest.mark.parametrize(
    "manifest",
    [
        {},
        {
            "exportedAt": "not a time",
            "pipelineCommit": COMMIT,
            "pipelineModified": False,
        },
        {
            "exportedAt": "2026-12-25T01:02:03+00:00",
            "pipelineCommit": "abc123",
            "pipelineModified": False,
        },
        {"exportedAt": "2026-12-25T01:02:03+00:00", "pipelineCommit": COMMIT},
    ],
)
def test_incomplete_provenance_is_rejected(manifest):
    assert not has_provenance(manifest)


def test_complete_provenance_is_accepted():
    manifest = {
        "exportedAt": "2026-12-25T01:02:03+00:00",
        "pipelineCommit": COMMIT,
        "pipelineModified": True,
    }
    assert has_provenance(manifest)
