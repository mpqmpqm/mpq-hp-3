# Homepage for MPQ

## Development

Use Node 22 and install dependencies with npm:

```sh
nvm use
npm install
npm run dev
```

In development, content is read directly from `~/code/resume`. Refresh the page
after editing a Markdown file to see the change; no commit or push is required.
Set `RESUME_CONTENT_PATH` if the local repository lives somewhere else.

## GitHub content

Production pages are statically generated from the private
`mpqmpqm/resume` repository.
Set `GITHUB_CONTENT_TOKEN` to a fine-grained GitHub personal access token with
read-only Contents permission for that repository.

`GITHUB_TOKEN` and the legacy `GITHUB_KEY` name are accepted as fallbacks, but
new deployments should use `GITHUB_CONTENT_TOKEN`.

## Deployment

The app declares Node 22 in `package.json` and `.nvmrc`. Configure the deployment
project to use Node 22, add `GITHUB_CONTENT_TOKEN` to every environment that
builds the app, and redeploy after changing either setting.
