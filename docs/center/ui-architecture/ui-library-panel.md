# Library panel

The Library tab appears when the host provides a component library. It manages reusable components: templates that are published once and used in many documents.

## Browse and insert

The tab is made of three accordions: **Components**, **Pinned components** and **Publish this component**. The first one that applies is open: Components in template mode, Publish in component authoring mode. The Components accordion lists the components with a search field. For each component you can choose a version, then:

| Control | Action                                                                                                                                                                              |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Insert  | Adds an instance of that version to the document. The instance is pinned: it always uses that exact version. An import with a unique alias is added at the same time. One undo step |
| View    | Shows the published template read only, with its version and hash                                                                                                                   |

Instances are `component` elements. Their props are edited in the inspector and each slot is its own region in Layers.

## Pinned components

The **Pinned components** section lists the component versions the document uses. Each entry shows whether a newer version exists. You can:

- **Upgrade** or **roll back** a single pin. An impact preview compiles the document before and after and lists new and resolved problems,
- move all pins of one component to a version,
- **Upgrade all to latest**.

Each is one undo step and changes only the named references.

## Publishing

The **Publish this component** form is enabled only when the designer is in component authoring mode (the host passes `mode: 'component'`). The form asks for:

| Field          | Meaning                                                                               |
| -------------- | ------------------------------------------------------------------------------------- |
| Component name | Letters, digits, underscore and hyphen, starting with a letter, at most 64 characters |
| Version change | Major, minor or patch. The next version is computed                                   |
| Release notes  | Free text                                                                             |

**Check** validates the component and shows the next version, the previous version, the content hash and the dependencies. **Publish** stores the version. A published version is immutable: it can never be changed or removed, and a component cannot depend on itself.

## Versions and migrations

When a stored template is older than the current schema, the designer shows the migration steps, keeps the template read only until you accept the migrated document or keep the original, and never saves the migrated document by itself.

## Limits

- The library is read synchronously from a cache the host provides, so large libraries must be loaded in advance.
- Authoring a component and inserting it into a document happen in different sessions: in authoring mode the `slot` element is offered and `$props` paths are available.
- In the example host the library is held in memory per page load and publishes are sent to the server. The host is in template mode by default. Open it with `?mode=component` (the **Component authoring mode** link in its toolbar) to enable the Publish form.
