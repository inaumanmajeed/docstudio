# Vercel deployment rules

The website in `website/` is deployed to Vercel as the project `docstudio-website`, served at `https://docstudio.nauman.live`.

- Deploy to Vercel only from the `feat/website` branch. Never create a deployment, preview or production, from any other branch, tag or commit that is not on `feat/website`.
- Never deploy `main`, a phase branch, a release branch or a work branch to Vercel. `main` holds only the published build and is not a website source.
- A deployment names `feat/website` as its Git ref. Refuse and report any request that would use another ref.
- The project skips builds for every other branch through its ignored build step, which compares the commit branch with `feat/website`. Do not remove or loosen that setting.
- Production uses `NEXT_PUBLIC_SITE_URL=https://docstudio.nauman.live`. Preview deployments leave it unset so they stay out of search indexes.
- Deploying is a public action. Do it only when the owner asks for it in the current task.
