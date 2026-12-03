# Medical Report Studio

A minimal React app that uses the published `docstudio@0.2.0` package. `docstudio/designer` provides the builder together with its built-in **View**, **Print** and **Submit** actions. All the code is in `src/App.tsx`.

```tsx
<Designer onSubmit={({ template, data }) => save(template, data)} />
```

- **View** opens a modal with the rendered document.
- **Print** opens the browser print dialog for the document only.
- **Submit** calls `onSubmit` with the template and the data. Here it logs them to the console.

There is no server, API, Playwright or Chromium requirement.

```bash
npm install
npm run dev
npm run build
```
