# Library component problems

## Symptom

A component cannot be published or inserted, or its content is missing.

## Likely causes

- The name is not valid.
- The content did not change since the last version.
- A dependency is not pinned or not in the library.
- The component depends on itself.
- A version is requested that does not exist.
- A slot is empty because nothing was dropped on it.

## Diagnose

1. Press **Check**: it lists the reason.
2. Open **Pinned components** to see the status of each pin.

## Solution

- Fix the name: letters, digits, underscore or hyphen, starting with a letter, at most 64 characters. A dot is not allowed.
- Change the component, then publish.
- Pin and publish dependencies first.
- Use **View** to confirm which versions exist.
- Drop content on the slot region in Layers.

## Limitation

A published version can never be changed or deleted.
