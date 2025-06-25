'use client';

import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useOnboarding } from './OnboardingContext';

interface OnboardingNavigationProps {
    currentStep: number;
    totalSteps: number;
    canGoBack: boolean;
    canSkip: boolean;
    isLastStep: boolean;
    isCompleting: boolean;
}

export function OnboardingNavigation({
    currentStep,
    totalSteps,
    canGoBack,
    canSkip,
    isLastStep,
    isCompleting
}: OnboardingNavigationProps) {
    const { 
        onNext, 
        onPrevious, 
        onSkip, 
        onComplete,
        isStepValid,
        getStepErrors,
        data
    } = useOnboarding();

    // Get current step name for validation
    const getStepName = () => {
        const steps = [
            'welcome',
            'profile-setup', 
            'role-selection',
            'first-project',
            'feature-tour',
            'completion'
        ];
        return steps[currentStep] || 'welcome';
    };

    const currentStepName = getStepName();
    const stepValid = isStepValid(currentStepName);
    const stepErrors = getStepErrors(currentStepName);

    const handleNext = () => {
        if (isLastStep) {
            onComplete();
        } else {
            onNext();
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm border-t border-gray-200 dark:border-gray-700"
        >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                {/* Error messages */}
                {stepErrors.length > 0 && (
                    <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                        <div className="text-sm text-red-600 dark:text-red-400">
                            <p className="font-medium mb-1">Please complete the following:</p>
                            <ul className="list-disc list-inside space-y-1">
                                {stepErrors.map((error, index) => (
                                    <li key={index}>{error}</li>
                                ))}
                            </ul>
                        </div>
                    </div>
                )}

                <div className="flex items-center justify-between">
                    {/* Back button */}
                    <div className="flex items-center space-x-3">
                        {canGoBack && (
                            <Button
                                variant="outline"
                                onClick={onPrevious}
                                disabled={isCompleting}
                                className="flex items-center space-x-2"
                            >
                                <ArrowLeft className="h-4 w-4" />
                                <span>Back</span>
                            </Button>
                        )}
                    </div>

                    {/* Center info */}
                    <div className="hidden sm:flex items-center space-x-4 text-sm text-gray-500 dark:text-gray-400">
                        <span>Step {currentStep + 1} of {totalSteps}</span>
                        {stepValid && (
                            <div className="flex items-center space-x-1 text-green-600 dark:text-green-400">
                                <Check className="h-4 w-4" />
                                <span>Ready to continue</span>
                            </div>
                        )}
                    </div>

                    {/* Forward buttons */}
                    <div className="flex items-center space-x-3">
                        {canSkip && !isLastStep && (
                            <Button
                                variant="ghost"
                                onClick={onSkip}
                                disabled={isCompleting}
                                className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                            >
                                Skip
                            </Button>
                        )}
                        
                        <Button
                            onClick={handleNext}
                            disabled={!stepValid || isCompleting}
                            className="flex items-center space-x-2 min-w-[100px]"
                        >
                            {isCompleting ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    <span>Finishing...</span>
                                </>
                            ) : isLastStep ? (
                                <>
                                    <Check className="h-4 w-4" />
                                    <span>Complete</span>
                                </>
                            ) : (
                                <>
                                    <span>Continue</span>
                                    <ArrowRight className="h-4 w-4" />
                                </>
                            )}
                        </Button>
                    </div>
                </div>
            </div>
        </motion.div>
    );
}
