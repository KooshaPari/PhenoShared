"use strict";
/**
 * Error Handling Demonstration Tool for Claude Desktop
 *
 * This tool demonstrates different error handling patterns for Claude Desktop integration.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const zod_1 = require("zod");
// Define the tool's input schema with validation rules to demonstrate error handling
const errorHandlingDemoSchema = zod_1.z.object({
    operation_type: zod_1.z.enum(["success", "missing_param", "invalid_value", "timeout", "external_error"]),
    input_value: zod_1.z.string().min(1, "Input value is required").optional(),
    timeout_seconds: zod_1.z.number().min(1).max(10).optional()
});
// Define the tool's handler function with explicit error handling
async function errorHandlingDemoHandler(input) {
    // Extract and validate input parameters
    const { operation_type, input_value, timeout_seconds = 5 } = input;
    try {
        // Simulate different error conditions based on operation_type
        switch (operation_type) {
            case "success":
                // Normal successful operation
                return {
                    status: "success",
                    message: "Operation completed successfully",
                    result: input_value ? `Processed: ${input_value}` : "No input provided but operation successful",
                    timestamp: new Date().toISOString()
                };
            case "missing_param":
                // Simulate a missing parameter error
                if (!input_value) {
                    return {
                        status: "error",
                        error_type: "MISSING_PARAMETER",
                        message: "Required parameter 'input_value' is missing",
                        recovery_hint: "Please provide the 'input_value' parameter and try again"
                    };
                }
                return {
                    status: "success",
                    message: "Operation completed despite expecting missing parameter error",
                    result: `Processed: ${input_value}`
                };
            case "invalid_value":
                // Simulate an invalid value error
                if (input_value && input_value.length < 5) {
                    return {
                        status: "error",
                        error_type: "INVALID_VALUE",
                        message: "Input value must be at least 5 characters long",
                        provided_value: input_value,
                        recovery_hint: "Please provide a longer input value and try again"
                    };
                }
                return {
                    status: "success",
                    message: "Operation completed with valid input",
                    result: `Processed: ${input_value}`
                };
            case "timeout":
                // Simulate a timeout error
                return new Promise((resolve) => {
                    setTimeout(() => {
                        resolve({
                            status: "error",
                            error_type: "TIMEOUT",
                            message: `Operation timed out after ${timeout_seconds} seconds`,
                            recovery_hint: "Try again with a simpler request or increase the timeout value"
                        });
                    }, timeout_seconds * 1000);
                });
            case "external_error":
                // Simulate an external service error
                return {
                    status: "error",
                    error_type: "EXTERNAL_SERVICE_ERROR",
                    message: "External service is unavailable",
                    service: "example-service",
                    error_details: {
                        code: 503,
                        description: "Service temporarily unavailable",
                        retry_after: 60
                    },
                    recovery_hint: "Try again later or use an alternative service"
                };
            default:
                // This should never happen due to the enum validation, but included for completeness
                return {
                    status: "error",
                    error_type: "UNKNOWN_OPERATION",
                    message: `Unknown operation type: ${operation_type}`,
                    recovery_hint: "Please provide a valid operation_type"
                };
        }
    }
    catch (error) {
        // Catch any unexpected errors and provide a structured error response
        return {
            status: "error",
            error_type: "UNEXPECTED_ERROR",
            message: error instanceof Error ? error.message : "An unexpected error occurred",
            recovery_hint: "Please check your input and try again"
        };
    }
}
// Export the tool
exports.default = {
    name: "error_handling_demo",
    description: "Demonstrates different error handling patterns for Claude Desktop integration",
    handler: errorHandlingDemoHandler,
    schema: errorHandlingDemoSchema
};
//# sourceMappingURL=error-handling-demo.js.map