import { useState } from "react"
import styles from "./DownloadButton.module.css"
import Spinner from "../../../Spinner"

const DownloadButton = ({ fetchPath }) => {
  const [fetching, setFetching] = useState(false)
  const [takingLong, setTakingLong] = useState(false)
  const [error, setError] = useState(false)

  const handleClick = async () => {
    setFetching(true)
    setTakingLong(false)
    setError(false)

    const takingLongTimer = setTimeout(() => setTakingLong(true), 2000)

    try {
      const response = await fetch(fetchPath, {
        headers: {
          Accept: "application/pdf",
        },
      })

      if (!response.ok) {
        throw new Error(`PDF request failed with status ${response.status}`)
      }

      const contentType = response.headers.get("content-type")
      if (!contentType?.includes("application/pdf")) {
        throw new Error(`Unexpected PDF response type: ${contentType}`)
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement("a")

      link.href = url
      link.download = "MPQ_Resume.pdf"
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => window.URL.revokeObjectURL(url), 0)
    } catch (requestError) {
      console.error(requestError)
      setError(true)
    } finally {
      clearTimeout(takingLongTimer)
      setFetching(false)
      setTakingLong(false)
    }
  }

  return (
    <div className={styles.container}>
      <button
        type="button"
        onClick={handleClick}
        className={styles.button}
        disabled={fetching}
      >
        Download PDF
      </button>
      {fetching && (
        <>
          <Spinner
            color="var(--bright-purple)"
            size="1em"
            reverse
            key="spinner"
          />
          <p>{takingLong ? "Still working 😉" : "Generating PDF…"}</p>
        </>
      )}
      {error && (
        <p className={styles.error}>
          Something went wrong. Please try again, or use your browser&apos;s
          print dialog.
        </p>
      )}
    </div>
  )
}

export default DownloadButton
