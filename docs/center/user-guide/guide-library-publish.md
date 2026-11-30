# Create and publish a reusable component

A reusable component is a template you publish once and use in many documents. It can take **props** (values you pass in) and **slots** (places where the document adds its own content).

## Author a component

Open the designer in component authoring mode (the host passes `mode: 'component'`; the example host does not enable this mode by default). In this mode:

- the **slot** element is available,
- `$props.name` paths are suggested and previewed from sample props,
- validation allows props and slots.

Build the template as usual. Read a prop with the data path `$props.title`. Mark a place for caller content with a **slot** element and give it a name.

## Publish

:::steps

1. Open the **Library** tab. The **Publish this component** form is enabled in authoring mode.
2. Enter a **Component name**: letters, digits, underscore or hyphen, starting with a letter, at most 64 characters. A dot is not allowed.
3. Choose **Version change**: major, minor or patch. The first publish is version 1.0.0.
4. Add **Release notes**.
5. Press **Check**. It shows the next version, the previous version, the content hash and the dependencies.
6. Press **Publish**.
   :::

## Rules

- A version is immutable: it can never be changed or removed. To change a component publish a new version.
- The component must be valid, every component it uses must be pinned and in the library, it cannot depend on itself and the content must differ from the previous version.
- A major publish shows how many documents use the previous major version.

## Naming and versions

Versions follow major.minor.patch. Use a patch for fixes, a minor for additions and a major for changes that can break existing documents.

## Limits

Publishing needs a host that provides a library. The example host keeps the library in memory in the page and sends each publish to the server.
