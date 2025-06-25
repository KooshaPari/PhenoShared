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
        <div className="bg-white/50 dark:bg-gray-900/50 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2">
                        <span className="text-sm font-medium text-gray-900 dark:text-white">
                            Step {currentStep + 1} of {totalSteps}
                        </span>
                    </div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">
                        {Math.round(percentage)}% complete
                    </div>
                </div>
                
                <div className="relative">
                    <Progress 
                        value={percentage} 
                        className="h-2 bg-gray-200 dark:bg-gray-700"
                    />
                    
                    {/* Step indicators */}
                    <div className="absolute top-0 left-0 w-full h-2 flex justify-between items-center">
                        {Array.from({ length: totalSteps }, (_, index) => (
                            <motion.div
                                key={index}
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                transition={{ delay: index * 0.1 }}
                                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center -mt-1 ${
                                    index <= currentStep
                                        ? 'bg-blue-600 border-blue-600 text-white'
                                        : 'bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600'
                                }`}
                                style={{
                                    left: `${(index / (totalSteps - 1)) * 100}%`,
                                    transform: 'translateX(-50%)'
                                }}
                            >
                                {index < currentStep ? (
                                    <Check className="h-2.5 w-2.5" />
                                ) : (
                                    <div className={`w-1.5 h-1.5 rounded-full ${
                                        index === currentStep 
                                            ? 'bg-white' 
                                            : 'bg-gray-400 dark:bg-gray-500'
                                    }`} />
                                )}
                            </motion.div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
