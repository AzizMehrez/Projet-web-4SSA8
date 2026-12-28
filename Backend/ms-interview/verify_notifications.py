"""Check the sibling consumer in a temporary directory with SMTP disabled."""
import gc
import json
import os
from pathlib import Path
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "ms-notification"))
events = json.load(sys.stdin)
with tempfile.TemporaryDirectory() as tmp:
    cwd = os.getcwd()
    try:
        os.chdir(tmp)
        os.environ.update(SMTP_ENABLED="false", DATABASE_PATH=str(Path(tmp) / "test.db"))
        from app.services.event_processor import EventProcessor
        processor = EventProcessor()
        assert not processor.settings.SMTP_ENABLED
        for event in events:
            key = event.pop("key")
            for _ in range(2):
                assert processor.process_event(event, routing_key=key)[0]
        logs = processor.repository.get_recent_logs()
        assert len(logs) == 2
        assert {row["template_name"] for row in logs} == {
            "interview_scheduled.html", "interview_cancelled.html"
        }
        assert all(row["status"] == "SIMULATED" and row["recipient"] == "test@example.org" for row in logs)
        print("RabbitMQ OK, two simulated notifications, duplicate deliveries ignored")
    finally:
        os.chdir(cwd)
        gc.collect()  # Release SQLite handles before Windows removes the directory.
