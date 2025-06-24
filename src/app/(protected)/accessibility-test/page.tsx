'use client';

import { AccessibilityDemo } from '@/components/accessibility/AccessibilityDemo';
import { SkipLinks, DEFAULT_SKIP_LINKS } from '@/components/ui/skip-link';

export default function AccessibilityTestPage() {
    return (
        <div className="min-h-screen bg-background">
            <SkipLinks links={DEFAULT_SKIP_LINKS} />
            
            <header id="navigation" className="border-b">
                <div className="container mx-auto px-4 py-4">
                    <h1 className="text-3xl font-bold">Accessibility Test Page</h1>
                    <p className="text-muted-foreground mt-2">
                        Test all accessibility features including keyboard navigation, copy/paste, and shortcuts.
                    </p>
                </div>
            </header>

            <main id="main-content" className="container mx-auto px-4 py-8">
                <AccessibilityDemo />
            </main>

            <footer id="footer" className="border-t mt-16">
                <div className="container mx-auto px-4 py-8">
                    <p className="text-center text-muted-foreground">
                        Accessibility Test Page - Press Shift+? for keyboard shortcuts
                    </p>
                </div>
            </footer>
        </div>
    );
}
