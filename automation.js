const { chromium } = require("playwright")
const { getHolidays } = require("./holidays")

// --- Configuration Constants ---
const CONFIG = {
    ERP_URL: process.env.ERP_URL || "http://origtek.com:9101/Login.html",
    TIMEOUT_MS: parseInt(process.env.TIMEOUT_MS || "15000", 10),
    // Run 'headed' (headless: false) only if HEADLESS=false is explicitly set in .env
    HEADLESS: process.env.HEADLESS !== "false",
    SLOW_MO: process.env.HEADLESS === "false" ? 500 : 0,
}

/**
 * Gets the current local date in YYYY-MM-DD format.
 * @returns {string} YYYY-MM-DD formatted date
 */
function getLocalYYYYMMDD() {
    const date = new Date()
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, "0")
    const day = String(date.getDate()).padStart(2, "0")
    return `${year}-${month}-${day}`
}

/**
 * Opens the ERP, evaluates the current date (checking for weekends/holidays),
 * logs in, and checks if the daily attendance button has been clicked.
 *
 * @returns {Promise<{status: string, message?: string, time?: string}>} The attendance state evaluated.
 */
async function evaluateAttendanceState() {
    // 1. Pre-flight Environment Checks
    if (!process.env.ERP_USER || !process.env.ERP_PASS) {
        console.error(
            "[MCP-Attendance] Missing credentials in environment variables.",
        )
        return {
            status: "Error",
            message:
                "ERP_USER and ERP_PASS environment variables are not provided. Please check your .env file.",
        }
    }

    // 2. Date Evaluation Gate
    const today = getLocalYYYYMMDD()
    const dateObj = new Date()
    const dayOfWeek = dateObj.getDay()

    if (dayOfWeek === 0 || dayOfWeek === 6) {
        console.error(`[MCP-Attendance] Date ${today} is a weekend.`)
        return { status: "Weekend" }
    }

    const holidays = await getHolidays()
    if (holidays.includes(today)) {
        console.error(`[MCP-Attendance] Date ${today} is a configured holiday.`)
        return { status: "Holiday" }
    }

    console.error(
        `[MCP-Attendance] Date ${today} is a working day. Launching automation...`,
    )

    // 3. Browser Initialization
    let browser
    try {
        browser = await chromium.launch({
            headless: CONFIG.HEADLESS,
            slowMo: CONFIG.SLOW_MO,
        })
        const context = await browser.newContext()
        const page = await context.newPage()

        // 4. Setup Dialog Interceptors for Application Alerts
        let loginErrorDialog = null
        page.on("dialog", async (dialog) => {
            loginErrorDialog = dialog.message()
            console.error(
                `[MCP-Attendance] Intercepted browser dialog: ${loginErrorDialog}`,
            )
            await dialog.dismiss()
        })

        // 5. Navigate to ERP and Login
        console.error(`[MCP-Attendance] Navigating to ${CONFIG.ERP_URL}...`)
        await page.goto(CONFIG.ERP_URL, { waitUntil: "networkidle" })

        await page.fill("#txtUserId", process.env.ERP_USER)
        await page.fill("#txtPwd", process.env.ERP_PASS)
        await page.click("#btnLogin")

        // 6. Navigation and Error Validation Race
        const dashboardFrame = page.frameLocator("#Iframe_Header")

        try {
            await Promise.race([
                dashboardFrame.locator("#UserSign").waitFor({
                    state: "visible",
                    timeout: CONFIG.TIMEOUT_MS,
                }),
                page.waitForFunction(
                    () => {
                        const text = document.body
                            ? document.body.innerText
                            : ""
                        return (
                            text.includes("帳號或密碼錯誤") ||
                            text.includes("請輸入登入帳號與密碼")
                        )
                    },
                    { timeout: CONFIG.TIMEOUT_MS },
                ),
            ])
        } catch (e) {
            console.error(
                "[MCP-Attendance] Race condition caught a timeout or exception, proceeding to state validation.",
            )
        }

        // Validate Login Exceptions
        if (loginErrorDialog) {
            return {
                status: "Error",
                message: `Login failed: ${loginErrorDialog}`,
            }
        }

        const bodyText = await page.innerText("body")
        if (bodyText.includes("帳號或密碼錯誤")) {
            return {
                status: "Error",
                message: "Login failed: 帳號或密碼錯誤 (Incorrect credentials)",
            }
        }
        if (bodyText.includes("請輸入登入帳號與密碼")) {
            return {
                status: "Error",
                message:
                    "Login failed: 請輸入登入帳號與密碼 (Empty credentials)",
            }
        }

        // Validate Successful Entry
        const isUserSignVisible = await dashboardFrame
            .locator("#UserSign")
            .isVisible()
        if (!isUserSignVisible) {
            return {
                status: "Error",
                message:
                    "Login failed: Timed out waiting for the #UserSign button. The dashboard structure may have changed.",
            }
        }

        console.error(
            "[MCP-Attendance] Login successful. Opening attendance modal...",
        )
        await dashboardFrame.locator("#UserSign").click()

        // 7. Modal Interaction
        const popFrame = page.frameLocator(
            'iframe[src*="/page/Pop/Sign_Pop.aspx"]',
        )

        await Promise.race([
            popFrame.locator("#btnSign").waitFor({ state: "visible" }),
            popFrame.locator("#SignMinite").waitFor({ state: "visible" }),
        ])

        // 8. Analyze Final Attendance State
        const btnSignVisible = await popFrame.locator("#btnSign").isVisible()
        if (btnSignVisible) {
            console.error(
                "[MCP-Attendance] Evaluation: User hasn't signed in yet.",
            )
            return { status: "Haven't sign in" }
        } else {
            const min = await popFrame.locator("#SignMinite").textContent()
            const sec = await popFrame.locator("#SignSecont").textContent()
            const timeStr = `${min}:${sec}`
            console.error(
                `[MCP-Attendance] Evaluation: User signed in at ${timeStr}.`,
            )
            return { status: "Signed in", time: timeStr }
        }
    } catch (error) {
        console.error(
            `[MCP-Attendance] Fatal Execution Error: ${error.message}`,
        )
        return { status: "Error", message: error.message }
    } finally {
        if (browser) {
            console.error("[MCP-Attendance] Tearing down browser instance.")
            await browser.close()
        }
    }
}

module.exports = {
    evaluateAttendanceState,
}
