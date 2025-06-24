import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

const newsletterSchema = z.object({
    email: z.string().email('Invalid email address'),
});

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { email } = newsletterSchema.parse(body);

        // Here you would typically:
        // 1. Save to database
        // 2. Add to email service (like Mailchimp, ConvertKit, etc.)
        // 3. Send confirmation email
        
        // For now, we'll just log it (in production, save to database)
        console.log(`Newsletter subscription: ${email} at ${new Date().toISOString()}`);

        // Simulate some processing time
        await new Promise(resolve => setTimeout(resolve, 1000));

        return NextResponse.json(
            { 
                success: true, 
                message: 'Successfully subscribed to newsletter' 
            },
            { status: 200 }
        );
    } catch (error) {
        console.error('Newsletter subscription error:', error);
        
        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { 
                    success: false, 
                    message: 'Invalid email address' 
                },
                { status: 400 }
            );
        }

        return NextResponse.json(
            { 
                success: false, 
                message: 'Failed to subscribe to newsletter' 
            },
            { status: 500 }
        );
    }
}
