# 0029: Instances, slots and authoring mode

Status: accepted for Phase 5.

## Context

A component node carries a pinned `ref`, open `props` and named `slots`. The host template must import the component. A component template may use `$props` and `slot` nodes; a host template may not.

## Decision

- Inserting an instance adds the pinned import (with a unique alias) and the node in one undoable batch. Props are edited with the expression editor in the call scope.
- Slots are shown as their own region layers under the instance, one per declared slot name, and accept drops like the empty region of a repeater.
- Authoring mode (`mode: 'component'`) passes the core validation options `allowProps` and `allowSlots` to the editor, offers `slot` in the toolbox and takes sample props that feed `$props` paths and previews. In template mode the same constructs are refused by the validity gate.
- The canvas compiles with the library as the component store, so previews show the expanded component through the shared pipeline.

## Consequences

- No core change: the options and the store already exist.
- Sample props are designer state, like sample data, and are never written to the template.
