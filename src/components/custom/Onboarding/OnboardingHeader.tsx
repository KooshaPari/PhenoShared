'use client';

import { motion } from 'framer-motion';
import { X, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { useOnboarding } from './OnboardingContext';

export function OnboardingHeader() {
    const router = useRouter();
    const { onboardingType, targetOrganization, user } = useOnboarding();

    const handleExit = () => {
        if (onboardingType === 'organization' && targetOrganization) {
            router.push(`/org/${targetOrganization.id}`);
        } else {
            router.push('/home');
        }
    };

    const getTitle = () => {
        if (onboardingType === 'organization') {
            return `Welcome to ${targetOrganization?.name || 'Your Organization'}`;
        }
        return 'Welcome to ATOMS.TECH';
    };

    const getSubtitle = () => {
        if (onboardingType === 'organization') {
            return 'Let\'s set up your organization for success';
        }
        return 'Let\'s get you started with requirements management';
    };

    return (
        <motion.header
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-10 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md border-b border-slate-200/50 dark:border-slate-700/50"
        >
            <div className="max-w-4xl mx-auto px-6 py-4">
                <div className="flex items-center justify-between">
                    {/* Minimal Logo */}
                    <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center shadow-sm">
                            <span className="text-white font-bold text-sm">A</span>
                        </div>
                        <div className="text-slate-900 dark:text-white font-medium">
                            ATOMS.TECH
                        </div>
                    </div>

                    {/* Exit Button */}
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleExit}
                        className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full h-8 w-8 p-0"
                    >
                        <X className="h-4 w-4" />
                        <span className="sr-only">Exit setup</span>
                    </Button>
                </div>
            </div>
        </motion.header>
    );
}
