"""Create explicit JSON publication projections without modifying canonical inputs."""
from copy import deepcopy

RULES_VERSION = "browser-publication-redaction/v1"


def project_document(document, replacements):
    """Replace exact sensitive strings and return JSON Pointer change locations.

    Callers retain raw inputs separately. Replacement values are public labels;
    source sensitive values are never included in returned receipts.
    """
    if not isinstance(replacements, dict) or not replacements:
        raise ValueError("explicit replacement rules required")
    if any(not isinstance(source, str) or not source or not isinstance(label, str)
           or not label or source == label for source, label in replacements.items()):
        raise ValueError("rules require nonempty distinct strings")
    locations = []

    def walk(value, pointer):
        if isinstance(value, dict):
            return {key: walk(item, pointer + "/" + str(key).replace("~", "~0").replace("/", "~1"))
                    for key, item in value.items()}
        if isinstance(value, list):
            return [walk(item, pointer + "/" + str(index)) for index, item in enumerate(value)]
        if isinstance(value, str):
            output = value
            for sensitive, label in replacements.items():
                count = output.count(sensitive)
                if count:
                    output = output.replace(sensitive, label)
                    locations.append({"json_pointer": pointer, "replacement_label": label,
                                      "occurrences": count})
            return output
        return deepcopy(value)

    return walk(document, ""), locations
