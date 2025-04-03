import path from "path";
import { fileExistsAtPath } from "../../utils/fs"; // Adjusted path
import fs from "fs/promises";
import ignore from "ignore";
import chokidar from "chokidar"; // Use chokidar for watching
export const LOCK_TEXT_SYMBOL = "\u{1F512}"; // This might not be relevant for standalone client
/**
 * Controls LLM access to files by enforcing ignore patterns.
 * Uses the 'ignore' library to support standard .gitignore syntax in .clineignore files.
 */
export class ClineIgnoreController {
    cwd;
    ignoreInstance;
    fileWatcher; // Use chokidar watcher type
    clineIgnoreContent;
    ignoreFilePath;
    constructor(cwd) {
        this.cwd = cwd;
        this.ignoreFilePath = path.join(this.cwd, ".clineignore");
        this.ignoreInstance = ignore();
        this.clineIgnoreContent = undefined;
        // File watcher setup moved to initialize
    }
    /**
     * Initialize the controller by loading custom patterns and setting up watcher.
     * Must be called after construction and before using the controller.
     */
    async initialize() {
        await this.loadClineIgnore();
        this.setupFileWatcher(); // Setup watcher after initial load
    }
    /**
     * Set up the file watcher for .clineignore changes using chokidar
     */
    setupFileWatcher() {
        // Close existing watcher if any
        if (this.fileWatcher) {
            this.fileWatcher.close();
        }
        try {
            this.fileWatcher = chokidar.watch(this.ignoreFilePath, {
                // persistent: true, // Keep watcher running if needed
                ignoreInitial: true, // Don't fire on initial setup
                // awaitWriteFinish: true // Wait for writes to settle
            });
            const reloadIgnore = () => {
                console.log(`.clineignore file changed, reloading rules...`);
                this.loadClineIgnore();
            };
            this.fileWatcher
                .on('add', reloadIgnore) // File created
                .on('change', reloadIgnore) // File modified
                .on('unlink', reloadIgnore) // File deleted
                .on('error', error => console.error(`ClineIgnore watcher error: ${error}`));
        }
        catch (error) {
            console.error("Failed to set up .clineignore file watcher:", error);
        }
    }
    /**
     * Load custom patterns from .clineignore if it exists
     */
    async loadClineIgnore() {
        try {
            // Reset ignore instance to prevent duplicate patterns
            this.ignoreInstance = ignore();
            if (await fileExistsAtPath(this.ignoreFilePath)) {
                const content = await fs.readFile(this.ignoreFilePath, "utf8");
                this.clineIgnoreContent = content;
                this.ignoreInstance.add(content);
                this.ignoreInstance.add(".clineignore"); // Always ignore itself
            }
            else {
                this.clineIgnoreContent = undefined;
            }
            console.log(".clineignore rules reloaded.");
        }
        catch (error) {
            console.error("Unexpected error loading .clineignore:", error);
            this.clineIgnoreContent = undefined; // Reset on error
            this.ignoreInstance = ignore(); // Reset ignore instance
        }
    }
    /**
     * Check if a file should be accessible to the LLM
     * @param filePath - Path to check (relative or absolute)
     * @returns true if file is accessible, false if ignored
     */
    validateAccess(filePath) {
        // Always allow access if .clineignore does not exist or is empty
        if (!this.clineIgnoreContent) {
            return true;
        }
        try {
            // Normalize path to be relative to cwd and use forward slashes
            const absolutePath = path.resolve(this.cwd, filePath);
            const relativePath = path.relative(this.cwd, absolutePath).replace(/\\/g, "/"); // Ensure forward slashes
            // Handle case where path is outside cwd - currently allowed
            if (relativePath.startsWith('..')) {
                return true;
            }
            // Handle case where path *is* cwd
            if (relativePath === '') {
                return true; // Allow access to the root directory itself? Or should this be ignored? Assuming allowed for now.
            }
            // Ignore expects paths to be relative and use forward slashes
            return !this.ignoreInstance.ignores(relativePath);
        }
        catch (error) {
            console.error(`Error validating access for ${filePath}:`, error);
            // If path resolution fails or ignore check fails, deny access for safety
            return false;
        }
    }
    /**
     * Check if a terminal command should be allowed to execute based on file access patterns
     * @param command - Terminal command to validate
     * @returns path of file that is being accessed if it is being accessed, undefined if command is allowed
     */
    validateCommand(command) {
        // Always allow if no .clineignore exists or is empty
        if (!this.clineIgnoreContent) {
            return undefined;
        }
        // Split command into parts and get the base command
        const parts = command.trim().split(/\s+/);
        const baseCommand = parts[0].toLowerCase();
        // Commands that read file contents (expand this list as needed)
        const fileReadingCommands = [
            "cat", "less", "more", "head", "tail", "grep", "awk", "sed",
            "get-content", "gc", "type", "select-string", "sls", // PowerShell
            "ls", "dir", // Listing commands might reveal ignored files/dirs
            "find", "rg", "ag" // Search commands
        ];
        // Commands that write/modify files (expand this list)
        const fileWritingCommands = [
            "touch", "echo", "tee", "cp", "mv", "rm", "del", "mkdir", "rmdir",
            "set-content", "sc", "add-content", "ac", "clear-content", "clc", // PowerShell
            "git" // Git commands can modify many files
        ];
        if (fileReadingCommands.includes(baseCommand) || fileWritingCommands.includes(baseCommand)) {
            // Check each argument that could be a file path
            for (let i = 1; i < parts.length; i++) {
                const arg = parts[i];
                // Basic check: skip command flags/options
                if (arg.startsWith("-") || (process.platform === 'win32' && arg.startsWith("/"))) {
                    continue;
                }
                // Skip arguments that are clearly part of the command structure (e.g., subcommands like 'git add')
                // This is a heuristic and might need refinement
                if (i === 1 && (baseCommand === 'git' || baseCommand === 'npm' || baseCommand === 'npx')) {
                    continue;
                }
                // Validate file access - if *any* argument points to an ignored file, block the command
                if (!this.validateAccess(arg)) {
                    return arg; // Return the ignored path
                }
            }
        }
        return undefined; // Command seems safe regarding .clineignore
    }
    /**
     * Filter an array of paths, removing those that should be ignored
     * @param paths - Array of paths to filter (relative or absolute)
     * @returns Array of allowed paths
     */
    filterPaths(paths) {
        try {
            return paths.filter(p => this.validateAccess(p));
        }
        catch (error) {
            console.error("Error filtering paths:", error);
            return []; // Fail closed for security
        }
    }
    /**
     * Clean up resources when the controller is no longer needed
     */
    dispose() {
        if (this.fileWatcher) {
            this.fileWatcher.close();
            this.fileWatcher = undefined;
        }
    }
}
