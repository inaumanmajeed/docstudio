# Accordion rules

Every collapsible area of the designer follows the same accordion behavior. Use the shared `Group` primitive (`src/designer/ui/primitives.tsx`) or, for inspector sections, `Section` and `useSections`.

- Panels and sections are accordions: Toolbox, Layers, the Header, Body and Footer sections inside Layers, every Inspector section and every group in the Data tab.
- Several accordions in one panel can be open at the same time. Opening one never closes another.
- Inspector and Data tab: all accordions are closed by default except the first one.
- Layers is closed by default. Toolbox is open by default.
- An accordion keeps the state the user gave it while its panel stays mounted, including when the selection changes.
- An accordion head that also has an action (a Layers region selects the insert target) keeps that action and toggles open or closed in the same click.
- Use a chevron icon, never a colored side stripe.
- Anything the user could not guess is a dropdown, not a free text input.
- Scrollbars inside the designer are 5px or thinner.
- Forms that fill a tab (JSON, Problems) use the full height available.
