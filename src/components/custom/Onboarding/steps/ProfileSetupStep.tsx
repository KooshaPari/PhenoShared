'use client';

import { motion } from 'framer-motion';
import { User, Briefcase, Building, Target } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
// Note: Using custom checkbox implementation since the existing one is a toggle
import { useOnboarding } from '../OnboardingContext';

const roles = [
    'Product Manager',
    'Business Analyst',
    'Systems Engineer',
    'Software Developer',
    'Project Manager',
    'Quality Assurance',
    'Technical Writer',
    'Consultant',
    'Student',
    'Other'
];

const departments = [
    'Engineering',
    'Product',
    'Quality Assurance',
    'Operations',
    'Marketing',
    'Sales',
    'Consulting',
    'Research & Development',
    'Other'
];

const goals = [
    'Improve requirements quality',
    'Enhance team collaboration',
    'Streamline documentation',
    'Ensure compliance',
    'Reduce project risks',
    'Accelerate delivery',
    'Better traceability',
    'Learn best practices'
];

export function ProfileSetupStep() {
    const { data, updateData } = useOnboarding();

    const handleInputChange = (field: string, value: string) => {
        updateData('profileData', { [field]: value });
    };

    const handleGoalsChange = (goal: string, checked: boolean) => {
        const currentGoals = data.profileData.goals || [];
        const updatedGoals = checked
            ? [...currentGoals, goal]
            : currentGoals.filter(g => g !== goal);
        
        updateData('profileData', { goals: updatedGoals });
    };

    return (
        <div className="relative overflow-hidden">
            {/* Background Pattern */}
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-50/30 to-blue-50/30 dark:from-emerald-950/20 dark:to-blue-950/20" />

            <div className="relative p-12">
                {/* Header */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-center mb-10"
                >
                    <motion.div
                        initial={{ scale: 0, rotate: -180 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ duration: 0.6, type: "spring", stiffness: 200 }}
                        className="w-16 h-16 bg-gradient-to-br from-emerald-600 to-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-emerald-600/25"
                    >
                        <User className="h-8 w-8 text-white" />
                    </motion.div>
                    <motion.h2
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-emerald-900 dark:from-white dark:to-emerald-100 bg-clip-text text-transparent mb-3"
                    >
                        Set up your profile
                    </motion.h2>
                    <motion.p
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        className="text-lg text-slate-600 dark:text-slate-300"
                    >
                        Help us personalize your experience by telling us about yourself
                    </motion.p>
                </motion.div>

                {/* Form Fields */}
                <div className="space-y-8">
                    {/* Display Name */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                        className="space-y-3"
                    >
                        <Label htmlFor="displayName" className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                            <User className="h-4 w-4 mr-2" />
                            Display Name *
                        </Label>
                        <Input
                            id="displayName"
                            value={data.profileData.displayName || ''}
                            onChange={(e) => handleInputChange('displayName', e.target.value)}
                            placeholder="How should we address you?"
                            className="w-full h-12 px-4 rounded-xl border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-200"
                        />
                    </motion.div>

                    {/* Role */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5 }}
                        className="space-y-3"
                    >
                        <Label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                            <Briefcase className="h-4 w-4 mr-2" />
                            Your Role *
                        </Label>
                        <Select
                            value={data.profileData.role || ''}
                            onValueChange={(value) => handleInputChange('role', value)}
                        >
                            <SelectTrigger className="w-full h-12 px-4 rounded-xl border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-200">
                                <SelectValue placeholder="Select your role" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 backdrop-blur-md">
                                {roles.map((role) => (
                                    <SelectItem
                                        key={role}
                                        value={role}
                                        className="rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/50 focus:bg-emerald-50 dark:focus:bg-emerald-950/50"
                                    >
                                        {role}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </motion.div>

                    {/* Department */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.6 }}
                        className="space-y-3"
                    >
                        <Label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                            <Building className="h-4 w-4 mr-2" />
                            Department
                        </Label>
                        <Select
                            value={data.profileData.department || ''}
                            onValueChange={(value) => handleInputChange('department', value)}
                        >
                            <SelectTrigger className="w-full h-12 px-4 rounded-xl border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-200">
                                <SelectValue placeholder="Select your department" />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 backdrop-blur-md">
                                {departments.map((dept) => (
                                    <SelectItem
                                        key={dept}
                                        value={dept}
                                        className="rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/50 focus:bg-emerald-50 dark:focus:bg-emerald-950/50"
                                    >
                                        {dept}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </motion.div>

                    {/* Goals */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.7 }}
                        className="space-y-4"
                    >
                        <Label className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center">
                            <Target className="h-4 w-4 mr-2" />
                            What are your main goals? (Select all that apply)
                        </Label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {goals.map((goal, index) => (
                                <motion.div
                                    key={goal}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.8 + index * 0.05 }}
                                    className="group"
                                >
                                    <label className="flex items-center space-x-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/30 dark:bg-slate-800/30 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 cursor-pointer transition-all duration-200 hover:border-emerald-300 dark:hover:border-emerald-600">
                                        <input
                                            type="checkbox"
                                            id={goal}
                                            checked={(data.profileData.goals || []).includes(goal)}
                                            onChange={(e) =>
                                                handleGoalsChange(goal, e.target.checked)
                                            }
                                            className="h-4 w-4 text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-600 rounded transition-colors duration-200"
                                        />
                                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors duration-200">
                                            {goal}
                                        </span>
                                    </label>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>

                    {/* Help Text */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 1.0 }}
                        className="bg-gradient-to-r from-blue-50 to-emerald-50 dark:from-blue-950/30 dark:to-emerald-950/30 rounded-2xl p-6 border border-blue-200/50 dark:border-blue-800/50"
                    >
                        <div className="flex items-start space-x-4">
                            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-emerald-500 rounded-xl flex items-center justify-center flex-shrink-0">
                                <span className="text-white text-lg">💡</span>
                            </div>
                            <div>
                                <h4 className="font-semibold text-slate-900 dark:text-white mb-2">
                                    Why do we ask this?
                                </h4>
                                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                                    This information helps us customize your experience and show you
                                    relevant features and templates for your role. You can always update
                                    these settings later in your profile.
                                </p>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
}
