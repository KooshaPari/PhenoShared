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
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700"
        >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-16">
                    {/* Logo and Title */}
                    <div className="flex items-center space-x-4">
                        <div className="flex items-center space-x-2">
                            <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                                <span className="text-white font-bold text-sm">A</span>
                            </div>
                            <div>
                                <h1 className="text-lg font-semibold text-gray-900 dark:text-white">
                                    {getTitle()}
                                </h1>
                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                    {getSubtitle()}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* User Info and Exit */}
                    <div className="flex items-center space-x-4">
                        <div className="hidden sm:flex items-center space-x-2">
                            <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center">
                                <span className="text-sm font-medium text-gray-600 dark:text-gray-300">
                                    {user.user_metadata?.full_name?.[0]?.toUpperCase() || 
                                     user.email?.[0]?.toUpperCase() || 'U'}
                                </span>
                            </div>
                            <div className="text-sm">
                                <p className="font-medium text-gray-900 dark:text-white">
                                    {user.user_metadata?.full_name || 'User'}
                                </p>
                                <p className="text-gray-500 dark:text-gray-400">
                                    {user.email}
                                </p>
                            </div>
                        </div>

                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleExit}
                            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                        >
                            <X className="h-4 w-4" />
                            <span className="sr-only">Exit onboarding</span>
                        </Button>
                    </div>
                </div>
            </div>
        </motion.header>
    );
}
