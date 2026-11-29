# Upgrade, roll back and migrate

## See what is available

In **Pinned components** every pinned reference shows whether a newer version exists.

## Upgrade a pin

Choose the newer version. Before applying, the **impact preview** compiles the document with the old and the new version and lists the new and the resolved problems. Apply it if the list is acceptable. The change is one undo step and rewrites only that reference.

## Roll back

Choose an older version the same way. Roll back is just a pin to an earlier version.

## Upgrade all

**Upgrade all to latest** moves every pinned component to its latest version in one step.

## Who uses a version

**Used by** lists the documents and components that depend on a version, directly or through other components. A major publish also shows how many things use the previous major version.

## Migrations of the template

If you open a template that was stored with an older schema version, the designer runs the host's migrations and shows the steps and any diagnostics. The template is read only until you accept the migrated document, or keep the original. Accepting is one undo step. The designer never saves the migrated document by itself: press Save to store it.

## Newer or unknown versions

A template with a schema version newer than the engine supports is reported and stays read only. A gap with no migration path is reported too.

## Limits

Scans for dependents are bounded (200,000 values per document). Very large libraries are best loaded in advance.
