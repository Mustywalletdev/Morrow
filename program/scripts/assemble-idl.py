#!/usr/bin/env python3
"""Assemble the Anchor IDL from `cargo test --features idl-build __anchor_private_print_idl` output.

Mirrors what `anchor build` does, for machines without the Anchor CLI. Usage:
  assemble-idl.py <printed-output> <program-id> > target/idl/morrow.json
"""
import json, re, sys

out, program_id = open(sys.argv[1]).read(), sys.argv[2]
segs = re.findall(r"--- IDL begin (\w+) ---\n(.*?)\n--- IDL end \1 ---", out, re.S)
idl, events, types, errors = None, [], [], []
for kind, body in segs:
    v = json.loads(body)
    if kind == "program":
        idl = v
    elif kind == "event":
        events.append(v["event"]); types += v["types"]
    elif kind == "errors":
        errors = v
idl["address"] = program_id
idl["events"] = events
idl["errors"] = errors
seen = {t["name"] for t in idl.get("types", [])}
for t in types:
    if t["name"] not in seen:
        idl.setdefault("types", []).append(t); seen.add(t["name"])

def short(o):
    if isinstance(o, dict):
        return {k: (v.split("::")[-1] if k == "name" and isinstance(v, str) and "::" in v else short(v)) for k, v in o.items()}
    if isinstance(o, list):
        return [short(x) for x in o]
    return o

idl = short(idl)
for k in ("accounts", "events", "types"):
    idl[k] = sorted(idl.get(k, []), key=lambda x: x["name"])
print(json.dumps(idl, indent=2))
