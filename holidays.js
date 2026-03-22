const fs = require("fs/promises")
const path = require("path")

const HOLIDAYS_FILE = path.join(__dirname, "holidays.json")

/**
 * Retrieves the list of holidays from holidays.json.
 * If the file doesn't exist, it creates it with an empty array.
 * @returns {Promise<string[]>} Array of date strings in YYYY-MM-DD format
 */
async function getHolidays() {
    try {
        const data = await fs.readFile(HOLIDAYS_FILE, "utf8")
        return JSON.parse(data)
    } catch (error) {
        if (error.code === "ENOENT") {
            await fs.writeFile(HOLIDAYS_FILE, JSON.stringify([], null, 2))
            return []
        }
        throw error
    }
}

/**
 * Saves the given array of holidays to holidays.json.
 * @param {string[]} holidays Array of date strings
 */
async function saveHolidays(holidays) {
    await fs.writeFile(HOLIDAYS_FILE, JSON.stringify(holidays, null, 2))
}

/**
 * Adds a date to the holidays list.
 * @param {string} date YYYY-MM-DD formatted date string
 * @returns {Promise<{success: boolean, message: string}>}
 */
async function addHoliday(date) {
    const holidays = await getHolidays()
    if (!holidays.includes(date)) {
        holidays.push(date)
        await saveHolidays(holidays)
        return {
            success: true,
            message: `Success: Date ${date} added to holidays.`,
        }
    }
    return {
        success: false,
        message: `Notice: Date ${date} was already in holidays.`,
    }
}

/**
 * Removes a date from the holidays list.
 * @param {string} date YYYY-MM-DD formatted date string
 * @returns {Promise<{success: boolean, message: string}>}
 */
async function removeHoliday(date) {
    let holidays = await getHolidays()
    if (holidays.includes(date)) {
        holidays = holidays.filter((d) => d !== date)
        await saveHolidays(holidays)
        return {
            success: true,
            message: `Success: Date ${date} removed from holidays.`,
        }
    }
    return {
        success: false,
        message: `Notice: Date ${date} was not found in holidays.`,
    }
}

module.exports = {
    getHolidays,
    saveHolidays,
    addHoliday,
    removeHoliday,
}
