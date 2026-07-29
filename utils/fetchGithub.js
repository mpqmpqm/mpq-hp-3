import { readdir, readFile, stat } from "node:fs/promises"
import { homedir } from "node:os"
import { basename, join, relative, resolve, sep } from "node:path"
import { Octokit } from "@octokit/core"
import * as matter from "gray-matter"

const owner = "mpqmpqm"
const localResumeRoot = resolve(
  process.env.RESUME_CONTENT_PATH || join(homedir(), "code", "resume")
)
const token =
  process.env.GITHUB_CONTENT_TOKEN ||
  process.env.GITHUB_TOKEN ||
  process.env.GITHUB_KEY

const octokit = new Octokit({
  ...(token ? { auth: token } : {}),
  userAgent: "mpq-hp-3",
})

const fetchLocalContent = async (path) => {
  const normalizedPath = path.replace(/^\/+/, "")
  const localPath = resolve(localResumeRoot, normalizedPath)

  if (
    localPath !== localResumeRoot &&
    !localPath.startsWith(`${localResumeRoot}${sep}`)
  ) {
    throw new Error(`Local resume path escapes ${localResumeRoot}: ${path}`)
  }

  const localStat = await stat(localPath)

  if (localStat.isDirectory()) {
    const entries = await readdir(localPath, { withFileTypes: true })

    return {
      data: entries.map((entry) => ({
        name: entry.name,
        path: relative(localResumeRoot, join(localPath, entry.name)),
        type: entry.isDirectory() ? "dir" : "file",
      })),
    }
  }

  return {
    data: {
      content: (await readFile(localPath)).toString("base64"),
      name: basename(localPath),
      path: relative(localResumeRoot, localPath),
      type: "file",
    },
  }
}

const fetchContent = async ({ repo, path }) => {
  if (process.env.NODE_ENV === "development" && repo === "resume") {
    try {
      return await fetchLocalContent(path)
    } catch (error) {
      throw new Error(
        `Unable to read local resume content at ${localResumeRoot}: ${error.message}`,
        { cause: error }
      )
    }
  }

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
  const res = await fetchContent({ repo, path })

  if (Array.isArray(res.data) || !("content" in res.data)) {
    throw new Error(`Expected a file at ${owner}/${repo}/${path}`)
  }

  return {
    ...matter(Buffer.from(res.data.content, "base64").toString()),
  }
}

export const fetchGithubOrder = async ({ repo, path }) => {
  const order = await fetchContent({ repo, path })

  if (Array.isArray(order.data) || !("content" in order.data)) {
    throw new Error(`Expected a file at ${owner}/${repo}/${path}`)
  }

  return {
    order: Buffer.from(order.data.content, "base64").toString().split(`\n`),
  }
}

export const fetchGithubLinks = async ({ repo, path, pathsOnly }) => {
  const fileNames = await fetchContent({ repo, path })

  if (!Array.isArray(fileNames.data)) {
    throw new Error(`Expected a directory at ${owner}/${repo}/${path}`)
  }

  const markdownFiles = fileNames.data.filter(
    ({ name, type }) => type === "file" && name.endsWith(".md")
  )

  if (pathsOnly)
    return markdownFiles.map(({ name }) => ({
      params: { project: name.replace(`.md`, ``) },
    }))

  const files = await Promise.all(
    markdownFiles.map(async ({ name: filename, path }) => ({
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
