require("dotenv").config()

const { Server } = require("@modelcontextprotocol/sdk/server/index.js")
const {
    StdioServerTransport,
} = require("@modelcontextprotocol/sdk/server/stdio.js")
const {
    CallToolRequestSchema,
    ListToolsRequestSchema,
} = require("@modelcontextprotocol/sdk/types.js")

const { getHolidays, addHoliday, removeHoliday } = require("./holidays")
const { evaluateAttendanceState } = require("./automation")

// ==========================================
// MCP Server Initialization
// ==========================================
const server = new Server(
    {
        name: "attendance-checker-mcp",
        version: "1.0.0",
    },
    {
        capabilities: {
            tools: {},
        },
    },
)

// ==========================================
// Tool Definitions
// ==========================================
/**
 * Defines the capabilities and schemas for the tools provided by this MCP Server.
 */
const ATTENDANCE_TOOLS = [
    {
        name: "check_attendance",
        description:
            "Opens the ERP, evaluates the current date (checking for weekends/holidays), logs in, and checks if the daily attendance button has been clicked.",
        inputSchema: {
            type: "object",
            properties: {},
            required: [],
        },
    },
    {
        name: "add_holiday",
        description: "Adds a specific date to the non-working days list.",
        inputSchema: {
            type: "object",
            properties: {
                date: {
                    type: "string",
                    description: "The date to add in YYYY-MM-DD format",
                },
            },
            required: ["date"],
        },
    },
    {
        name: "remove_holiday",
        description: "Removes a specific date from the non-working days list.",
        inputSchema: {
            type: "object",
            properties: {
                date: {
                    type: "string",
                    description: "The date to remove in YYYY-MM-DD format",
                },
            },
            required: ["date"],
        },
    },
    {
        name: "list_holidays",
        description: "Returns the current array of configured holidays.",
        inputSchema: {
            type: "object",
            properties: {},
            required: [],
        },
    },
]

server.setRequestHandler(ListToolsRequestSchema, async () => {
    return { tools: ATTENDANCE_TOOLS }
})

// ==========================================
// Tool Handlers
// ==========================================
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    try {
        const { name, arguments: args } = request.params
        console.error(`[MCP-Server] Handling tool request: ${name}`)

        switch (name) {
            case "check_attendance": {
                const result = await evaluateAttendanceState()
                return {
                    content: [
                        { type: "text", text: JSON.stringify(result, null, 2) },
                    ],
                }
            }

            case "add_holiday": {
                const result = await addHoliday(args.date)
                return {
                    content: [{ type: "text", text: result.message }],
                }
            }

            case "remove_holiday": {
                const result = await removeHoliday(args.date)
                return {
                    content: [{ type: "text", text: result.message }],
                }
            }

            case "list_holidays": {
                const holidays = await getHolidays()
                return {
                    content: [
                        {
                            type: "text",
                            text: JSON.stringify(holidays, null, 2),
                        },
                    ],
                }
            }

            default:
                throw new Error(`Unknown tool: ${name}`)
        }
    } catch (error) {
        console.error(`[MCP-Server] Error executing tool: ${error.message}`)
        return {
            content: [{ type: "text", text: `Error: ${error.message}` }],
            isError: true,
        }
    }
})

// ==========================================
// Process Entry Point
// ==========================================
async function main() {
    const transport = new StdioServerTransport()
    await server.connect(transport)
    console.error(`[MCP-Server] Initialization complete.`)
    console.error(
        `[MCP-Server] Attendance Checker MCP Server running on stdio.`,
    )
}

main().catch((error) => {
    console.error("[MCP-Server] Server startup error:", error)
    process.exit(1)
})
