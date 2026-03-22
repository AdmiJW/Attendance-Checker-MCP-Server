# Attendance Checker MCP Server

Welcome to the **Attendance Checker MCP Server**. This project serves as a Model Context Protocol (MCP) server that automates the daily task of checking attendance status within a company ERP system (Origtek).

It is designed to be easily extensible, maintainable, and perfect for AI assistants (like Claude, Copilot, etc.) to query and manage an employee's daily sign-in status.

## 🚀 What it Does

1. **Smart Date Gating**: It checks the current system date. If it's a weekend (Saturday/Sunday) or a predefined holiday, it stops early and returns the appropriate status without launching the browser.
2. **Headless Browser Automation**: Using Microsoft Playwright, it invisibly (or visibly for debugging) launches Chrome, navigates to the ERP login page, and authenticates.
3. **Complex UI Navigation**: It is programmed to pierce through external and nested `iframes` (specifically `#Iframe_Header` and `Sign_Pop.aspx`) to read the deep DOM state and extract exactly what time the user was signed in today.
4. **Holiday Management**: Features a lightweight file-based JSON store (`holidays.json`) to persist and manage non-working days interactively.

---

## 🛠️ MCP Tools Exposed

This server exposes the following tools to any connected MCP client or AI agent:

- **`check_attendance`**:
    - **Description**: Opens the ERP, evaluates the current date (checking for weekends/holidays), logs in, and checks if the daily attendance button has been clicked.
    - **Returns**: JSON containing `status` (e.g., "Signed in", "Haven't sign in", "Weekend", "Holiday") and `time` if signed in.
- **`list_holidays`**:
    - **Description**: Returns the current array of configured holidays from `holidays.json`.
- **`add_holiday`**:
    - **Description**: Adds a specific date to the non-working days list. (Required args: `date` in `YYYY-MM-DD` format).
- **`remove_holiday`**:
    - **Description**: Removes a specific date from the non-working days list. (Required args: `date` in `YYYY-MM-DD` format).

---

## 🏗️ Project Structure for Newcomers

To keep the logic maintainable, the codebase is modularized:

- **`index.js`**: The MCP Server entry point. It maps tool names to functions, handles standard IO (stdio) transport, and catches top-level errors.
- **`automation.js`**: The Playwright engine. Contains all the robotic execution logic, UI timing, modal detection, and iframe locators.
- **`holidays.js`**: A storage utility that asynchronously reads and writes to `holidays.json`. Gracefully creates the file if it does not exist.
- **`holidays.json`**: (Self-generated) A simple `["YYYY-MM-DD"]` array storing days off.

---

## ⚙️ Setup and Installation

**1. Install Dependencies**

```bash
npm install
```

**2. Install Playwright Browsers**
Playwright requires its own specific browser binaries to run:

```bash
npx playwright install chromium --with-deps
```

**3. Configure Environment Variables**
Copy `.env.example` to a new file named `.env`:

```bash
cp .env.example .env
```

Fill in your credentials in the `.env` file:

```ini
ERP_USER=your_real_username
ERP_PASS=your_real_password
# Set HEADLESS=false if you want to visually watch the browser for debugging
HEADLESS=true
```

---

## 🐛 Debugging & Testing

To test the MCP server locally without needing a full AI client, you can use the official MCP Inspector.

```bash
npx @modelcontextprotocol/inspector node index.js
```

**Visual Debugging Mode**:
If the automation is failing or timing out due to UI changes on the ERP site, change `HEADLESS=false` in your `.env` file. This forces the browser to open physically on your screen and slows down interactions by 500ms so you can watch what element is failing.

**Logging**:
Standard `console.log()` breaks the MCP protocol (which relies on stdout). Therefore, all execution logs inside the server utilize `console.error()` which cleanly outputs to the error stream while keeping the main JSON transport intact. You can view these logs directly in your MCP client or inspector.
