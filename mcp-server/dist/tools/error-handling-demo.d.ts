/**
 * Error Handling Demonstration Tool for Claude Desktop
 *
 * This tool demonstrates different error handling patterns for Claude Desktop integration.
 */
import { z } from 'zod';
declare const errorHandlingDemoSchema: z.ZodObject<{
    operation_type: z.ZodEnum<["success", "missing_param", "invalid_value", "timeout", "external_error"]>;
    input_value: z.ZodOptional<z.ZodString>;
    timeout_seconds: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    operation_type?: "success" | "missing_param" | "invalid_value" | "timeout" | "external_error";
    input_value?: string;
    timeout_seconds?: number;
}, {
    operation_type?: "success" | "missing_param" | "invalid_value" | "timeout" | "external_error";
    input_value?: string;
    timeout_seconds?: number;
}>;
declare function errorHandlingDemoHandler(input: z.infer<typeof errorHandlingDemoSchema>): Promise<unknown>;
declare const _default: {
    name: string;
    description: string;
    handler: typeof errorHandlingDemoHandler;
    schema: z.ZodObject<{
        operation_type: z.ZodEnum<["success", "missing_param", "invalid_value", "timeout", "external_error"]>;
        input_value: z.ZodOptional<z.ZodString>;
        timeout_seconds: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        operation_type?: "success" | "missing_param" | "invalid_value" | "timeout" | "external_error";
        input_value?: string;
        timeout_seconds?: number;
    }, {
        operation_type?: "success" | "missing_param" | "invalid_value" | "timeout" | "external_error";
        input_value?: string;
        timeout_seconds?: number;
    }>;
};
export default _default;
