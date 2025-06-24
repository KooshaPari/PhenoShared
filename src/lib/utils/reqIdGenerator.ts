import { supabase } from '@/lib/supabase/supabaseBrowser';

/**
 * Generates the next sequential REQ-ID for a document
 * Format: REQ-XXX (e.g., REQ-001, REQ-002, etc.)
 * 
 * @param documentId - The document ID to scope the REQ-ID generation
 * @returns Promise<string> - The next available REQ-ID
 */
export async function generateNextReqId(documentId: string): Promise<string> {
    try {
        // Query all existing requirements in the document to find the highest REQ-ID
        const { data: requirements, error } = await supabase
            .from('requirements')
            .select('external_id')
            .eq('document_id', documentId)
            .not('external_id', 'is', null)
            .not('is_deleted', 'eq', true);

        if (error) {
            console.error('Error fetching existing REQ-IDs:', error);
            // Fallback to REQ-001 if query fails
            return 'REQ-001';
        }

        // Extract numeric parts from existing REQ-IDs
        const existingNumbers: number[] = [];
        
        if (requirements && requirements.length > 0) {
            requirements.forEach((req) => {
                if (req.external_id) {
                    // Match REQ-XXX pattern and extract the number
                    const match = req.external_id.match(/^REQ-(\d+)$/);
                    if (match) {
                        const num = parseInt(match[1], 10);
                        if (!isNaN(num)) {
                            existingNumbers.push(num);
                        }
                    }
                }
            });
        }

        // Find the next available number
        let nextNumber = 1;
        if (existingNumbers.length > 0) {
            // Sort numbers and find the highest
            existingNumbers.sort((a, b) => a - b);
            nextNumber = Math.max(...existingNumbers) + 1;
        }

        // Format as REQ-XXX with zero padding
        const formattedNumber = nextNumber.toString().padStart(3, '0');
        return `REQ-${formattedNumber}`;

    } catch (error) {
        console.error('Unexpected error in generateNextReqId:', error);
        // Fallback to REQ-001 if anything goes wrong
        return 'REQ-001';
    }
}

/**
 * Validates if a REQ-ID follows the correct format
 * @param reqId - The REQ-ID to validate
 * @returns boolean - True if valid format
 */
export function isValidReqIdFormat(reqId: string): boolean {
    return /^REQ-\d{3}$/.test(reqId);
}

/**
 * Checks if a REQ-ID already exists in a document
 * @param documentId - The document ID to check
 * @param reqId - The REQ-ID to check for duplicates
 * @returns Promise<boolean> - True if REQ-ID already exists
 */
export async function reqIdExists(documentId: string, reqId: string): Promise<boolean> {
    try {
        const { data, error } = await supabase
            .from('requirements')
            .select('id')
            .eq('document_id', documentId)
            .eq('external_id', reqId)
            .not('is_deleted', 'eq', true)
            .limit(1);

        if (error) {
            console.error('Error checking REQ-ID existence:', error);
            return false;
        }

        return data && data.length > 0;
    } catch (error) {
        console.error('Unexpected error in reqIdExists:', error);
        return false;
    }
}
