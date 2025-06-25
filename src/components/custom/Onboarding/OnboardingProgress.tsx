'use client';

import { motion } from 'framer-motion';
import { Check } from 'lucide-react';

import { Progress } from '@/components/ui/progress';

interface OnboardingProgressProps {
    currentStep: number;
    totalSteps: number;
    percentage: number;
}

export function OnboardingProgress({
    currentStep,
    totalSteps,
    percentage
}: OnboardingProgressProps) {
    return (
        <div className="w-full">
            {/* Step Counter */}
            <div className="text-center mb-6">
                <div className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-2">
                    Step {currentStep + 1} of {totalSteps}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-500">
                    {Math.round(percentage)}% complete
                </div>
            </div>

            {/* Modern Progress Bar */}
            <div className="relative">
                <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                    <motion.div
                        className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${percentage}%` }}
                        transition={{ duration: 0.6, ease: "easeOut" }}
                    />
                </div>

                {/* Step Dots */}
                <div className="absolute top-0 left-0 w-full h-2 flex justify-between items-center">
                    {Array.from({ length: totalSteps }, (_, index) => (
                        <motion.div
                            key={index}
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ delay: index * 0.1, duration: 0.3 }}
                            className={`w-3 h-3 rounded-full border-2 flex items-center justify-center -mt-0.5 transition-all duration-300 ${
                                index <= currentStep
                                    ? 'bg-blue-600 border-blue-600 shadow-lg shadow-blue-600/25'
                                    : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600'
                            }`}
                            style={{
                                left: `${(index / (totalSteps - 1)) * 100}%`,
                                transform: 'translateX(-50%)'
                            }}
                        >
                            {index < currentStep ? (
                                <Check className="h-2 w-2 text-white" />
                            ) : index === currentStep ? (
                                <motion.div
                                    className="w-1.5 h-1.5 bg-white rounded-full"
                                    animate={{ scale: [1, 1.2, 1] }}
                                    transition={{ duration: 2, repeat: Infinity }}
                                />
                            ) : (
                                <div className="w-1 h-1 bg-slate-400 dark:bg-slate-500 rounded-full" />
                            )}
                        </motion.div>
                    ))}
                </div>
            </div>
        </div>
    );
}
