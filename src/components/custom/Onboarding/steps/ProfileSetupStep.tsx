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
        <div className="max-w-2xl mx-auto">
            <Card className="bg-white dark:bg-gray-800 shadow-xl border-0">
                <CardHeader className="text-center pb-6">
                    <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center mx-auto mb-4">
                        <User className="h-6 w-6 text-white" />
                    </div>
                    <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">
                        Set up your profile
                    </CardTitle>
                    <p className="text-gray-600 dark:text-gray-300">
                        Help us personalize your experience by telling us about yourself
                    </p>
                </CardHeader>

                <CardContent className="space-y-6">
                    {/* Display Name */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="space-y-2"
                    >
                        <Label htmlFor="displayName" className="text-sm font-medium">
                            Display Name *
                        </Label>
                        <Input
                            id="displayName"
                            value={data.profileData.displayName || ''}
                            onChange={(e) => handleInputChange('displayName', e.target.value)}
                            placeholder="How should we address you?"
                            className="w-full"
                        />
                    </motion.div>

                    {/* Role */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="space-y-2"
                    >
                        <Label className="text-sm font-medium flex items-center gap-2">
                            <Briefcase className="h-4 w-4" />
                            Your Role *
                        </Label>
                        <Select
                            value={data.profileData.role || ''}
                            onValueChange={(value) => handleInputChange('role', value)}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Select your role" />
                            </SelectTrigger>
                            <SelectContent>
                                {roles.map((role) => (
                                    <SelectItem key={role} value={role}>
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
                        transition={{ delay: 0.3 }}
                        className="space-y-2"
                    >
                        <Label className="text-sm font-medium flex items-center gap-2">
                            <Building className="h-4 w-4" />
                            Department
                        </Label>
                        <Select
                            value={data.profileData.department || ''}
                            onValueChange={(value) => handleInputChange('department', value)}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Select your department" />
                            </SelectTrigger>
                            <SelectContent>
                                {departments.map((dept) => (
                                    <SelectItem key={dept} value={dept}>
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
                        transition={{ delay: 0.4 }}
                        className="space-y-3"
                    >
                        <Label className="text-sm font-medium flex items-center gap-2">
                            <Target className="h-4 w-4" />
                            What are your main goals? (Select all that apply)
                        </Label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {goals.map((goal) => (
                                <div key={goal} className="flex items-center space-x-2">
                                    <input
                                        type="checkbox"
                                        id={goal}
                                        checked={(data.profileData.goals || []).includes(goal)}
                                        onChange={(e) =>
                                            handleGoalsChange(goal, e.target.checked)
                                        }
                                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                    />
                                    <Label
                                        htmlFor={goal}
                                        className="text-sm font-normal cursor-pointer"
                                    >
                                        {goal}
                                    </Label>
                                </div>
                            ))}
                        </div>
                    </motion.div>

                    {/* Help Text */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5 }}
                        className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4"
                    >
                        <p className="text-sm text-blue-800 dark:text-blue-200">
                            💡 This information helps us customize your experience and show you 
                            relevant features and templates for your role.
                        </p>
                    </motion.div>
                </CardContent>
            </Card>
        </div>
    );
}
