/**
 * Structured Reasoning Tool for Claude Desktop
 *
 * This tool provides a structured reasoning framework for complex problem-solving.
 */
import { z } from 'zod';
declare const structuredReasoningSchema: z.ZodObject<{
    problem_statement: z.ZodString;
    context: z.ZodOptional<z.ZodString>;
    constraints: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    approach_options: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    context?: string;
    problem_statement?: string;
    constraints?: string[];
    approach_options?: string[];
}, {
    context?: string;
    problem_statement?: string;
    constraints?: string[];
    approach_options?: string[];
}>;
declare function structuredReasoningHandler(input: z.infer<typeof structuredReasoningSchema>): Promise<{
    problem: {
        statement: string;
        context: string;
        constraints: string[];
    };
    analysis: {
        key_factors: string[];
        potential_approaches: string[];
    };
    evaluation: {
        approach_evaluation: any[];
    };
    recommendation: {
        selected_approach: string;
        implementation_steps: string[];
    };
} | {
    error: string;
}>;
declare const _default: {
    name: string;
    description: string;
    handler: typeof structuredReasoningHandler;
    schema: z.ZodObject<{
        problem_statement: z.ZodString;
        context: z.ZodOptional<z.ZodString>;
        constraints: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        approach_options: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    }, "strip", z.ZodTypeAny, {
        context?: string;
        problem_statement?: string;
        constraints?: string[];
        approach_options?: string[];
    }, {
        context?: string;
        problem_statement?: string;
        constraints?: string[];
        approach_options?: string[];
    }>;
};
export default _default;
