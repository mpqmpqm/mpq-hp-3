import { Octokit } from "@octokit/core"
import * as matter from "gray-matter"

const owner = "mpqmpqm"
const token =
  process.env.GITHUB_CONTENT_TOKEN ||
  process.env.GITHUB_TOKEN ||
  process.env.GITHUB_KEY

const octokit = new Octokit({
  ...(token ? { auth: token } : {}),
  userAgent: "mpq-hp-3",
})

const fetchGithubContent = async ({ repo, path }) => {
  const normalizedPath = path.replace(/^\/+/, "")

  try {
    return await octokit.request(
      "GET /repos/{owner}/{repo}/contents/{path}",
      {
        owner,
        repo,
        path: normalizedPath,
        headers: {
          accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2026-03-10",
        },
      }
    )
  } catch (error) {
    throw new Error(
      `Unable to fetch GitHub content at ${owner}/${repo}/${normalizedPath}: ${error.message}`,
      { cause: error }
    )
  }
}

export const fetchGithubMarkdown = async ({ repo, path }) => {
  const res = await fetchGithubContent({ repo, path })

  if (Array.isArray(res.data) || !("content" in res.data)) {
    throw new Error(`Expected a file at ${owner}/${repo}/${path}`)
  }

  return {
    ...matter(Buffer.from(res.data.content, "base64").toString()),
  }
}

export const fetchGithubOrder = async ({ repo, path }) => {
  const order = await fetchGithubContent({ repo, path })

  if (Array.isArray(order.data) || !("content" in order.data)) {
    throw new Error(`Expected a file at ${owner}/${repo}/${path}`)
  }

  return {
    order: Buffer.from(order.data.content, "base64").toString().split(`\n`),
  }
}

export const fetchGithubLinks = async ({ repo, path, pathsOnly }) => {
  const fileNames = await fetchGithubContent({ repo, path })

  if (!Array.isArray(fileNames.data)) {
    throw new Error(`Expected a directory at ${owner}/${repo}/${path}`)
  }

  if (pathsOnly)
    return fileNames.data.map(({ name }) => ({
      params: { project: name.replace(`.md`, ``) },
    }))

  const files = await Promise.all(
    fileNames.data.map(async ({ name: filename, path }) => ({
      filename,
      path: path.replace(`.md`, ``),
      file: await fetchGithubMarkdown({ repo, path }),
    }))
  )

  const titles = files.map(
    ({
      filename,
      path,
      file: {
        content,
        data: { title, tags },
      },
    }) => ({
      filename,
      path,
      title,
      tags: tags || null,
      content,
    })
  )

  return titles
}
