import { existsSync } from "node:fs"
import chromium from "@sparticuz/chromium"
import puppeteer from "puppeteer-core"

const localChromePaths = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
]

const getBrowserLaunchOptions = async () => {
  if (process.platform === "linux") {
    return {
      args: chromium.args,
      executablePath: await chromium.executablePath(),
      headless: "shell",
    }
  }

  const executablePath =
    process.env.CHROME_EXECUTABLE_PATH ||
    localChromePaths.find((path) => existsSync(path))

  if (!executablePath) {
    throw new Error(
      "No local Chrome installation found. Set CHROME_EXECUTABLE_PATH."
    )
  }

  return {
    executablePath,
    headless: true,
  }
}

const getResumeUrl = (req) => {
  const forwardedHost = req.headers["x-forwarded-host"]
  const host = String(forwardedHost || req.headers.host).split(",")[0].trim()
  const forwardedProtocol = req.headers["x-forwarded-proto"]
  const protocol = String(
    forwardedProtocol || (host.startsWith("localhost") ? "http" : "https")
  )
    .split(",")[0]
    .trim()

  return `${protocol}://${host}/resume`
}

export default async function returnResume(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET")
    return res.status(405).json({ error: "Method not allowed" })
  }

  let browser

  try {
    browser = await puppeteer.launch(await getBrowserLaunchOptions())
    const page = await browser.newPage()

    await page.goto(getResumeUrl(req), {
      waitUntil: "networkidle0",
      timeout: 30_000,
    })
    await page.emulateMediaType("print")
    await page.evaluate(() => document.fonts.ready)

    const pdf = await page.pdf({
      format: "Letter",
      margin: {
        top: "0.5in",
        right: "0.5in",
        bottom: "0.5in",
        left: "0.5in",
      },
      printBackground: true,
    })
    const pdfBuffer = Buffer.from(pdf)

    res.setHeader(
      "Content-Disposition",
      'attachment; filename="MPQ_Resume.pdf"'
    )
    res.setHeader("Content-Type", "application/pdf")
    res.setHeader("Content-Length", pdfBuffer.length)
    return res.status(200).send(pdfBuffer)
  } catch (error) {
    console.error("Unable to generate resume PDF", error)
    return res.status(500).json({ error: "Unable to generate resume PDF" })
  } finally {
    await browser?.close()
  }
}
