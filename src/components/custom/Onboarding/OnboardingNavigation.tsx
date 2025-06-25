'use client';

import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Loader2, AlertCircle } from 'lucide-react';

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
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full"
        >
            {/* Error messages */}
            {stepErrors.length > 0 && (
                <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl"
                >
                    <div className="text-sm text-red-600 dark:text-red-400">
                        <p className="font-medium mb-2 flex items-center">
                            <AlertCircle className="h-4 w-4 mr-2" />
                            Please complete the following:
                        </p>
                        <ul className="space-y-1 ml-6">
                            {stepErrors.map((error, index) => (
                                <li key={index} className="flex items-center">
                                    <div className="w-1 h-1 bg-red-400 rounded-full mr-2" />
                                    {error}
                                </li>
                            ))}
                        </ul>
                    </div>
                </motion.div>
            )}

            <div className="flex items-center justify-between">
                {/* Back button */}
                <div className="flex-1">
                    {canGoBack ? (
                        <Button
                            variant="ghost"
                            onClick={onPrevious}
                            disabled={isCompleting}
                            className="flex items-center space-x-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl px-4 py-2"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            <span>Back</span>
                        </Button>
                    ) : (
                        <div />
                    )}
                </div>

                {/* Center status */}
                <div className="flex-1 flex justify-center">
                    {stepValid && !isCompleting && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="flex items-center space-x-2 text-sm text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 px-3 py-1.5 rounded-full"
                        >
                            <Check className="h-3 w-3" />
                            <span>Ready to continue</span>
                        </motion.div>
                    )}
                </div>

                {/* Forward buttons */}
                <div className="flex-1 flex justify-end space-x-3">
                    {canSkip && !isLastStep && (
                        <Button
                            variant="ghost"
                            onClick={onSkip}
                            disabled={isCompleting}
                            className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl px-4 py-2"
                        >
                            Skip
                        </Button>
                    )}

                    <Button
                        onClick={handleNext}
                        disabled={!stepValid || isCompleting}
                        className={`flex items-center space-x-2 min-w-[120px] rounded-xl px-6 py-2.5 font-medium transition-all duration-200 ${
                            stepValid && !isCompleting
                                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg shadow-blue-600/25 hover:shadow-blue-600/40'
                                : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                        }`}
                    >
                        {isCompleting ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>Finishing...</span>
                            </>
                        ) : isLastStep ? (
                            <>
                                <Check className="h-4 w-4" />
                                <span>Complete Setup</span>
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
        </motion.div>
    );
}
