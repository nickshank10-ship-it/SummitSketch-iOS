"""Choose an available iPhone from the active Xcode installation on a fresh CI runner."""
import json
import re
import sys
from uuid import UUID


def destination(devices):
    choices = []
    for runtime, rows in devices.items():
        matched = re.fullmatch(r"com\.apple\.CoreSimulator\.SimRuntime\.iOS-(\d+)-(\d+)(?:-(\d+))?", runtime)
        if not matched or int(matched[1]) < 17:
            continue
        version = tuple(int(part or 0) for part in matched.groups())
        for row in rows:
            if row.get("isAvailable") is not True or not row.get("name", "").startswith("iPhone "):
                continue
            try:
                identifier = str(UUID(str(row.get("udid")))).upper()
            except ValueError:
                continue
            choices.append((version, " SE " not in row["name"], row["name"], identifier))
    if not choices:
        raise SystemExit("No available iOS 17+ iPhone simulator. Upload stopped.")
    return max(choices)[-1]


if __name__ == "__main__":
    print(destination(json.load(sys.stdin)["devices"]))
