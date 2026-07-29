/** @type {import("next").NextConfig} */
module.exports = {
  outputFileTracingIncludes: {
    "/api/resume": ["./node_modules/@sparticuz/chromium/bin/**/*"],
  },
}
