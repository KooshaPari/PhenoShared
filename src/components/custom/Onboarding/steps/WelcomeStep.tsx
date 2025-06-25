'use client';

import { motion } from 'framer-motion';
import { 
    Rocket, 
    FileText, 
    Users, 
    Brain, 
    BarChart3, 
    Shield,
    Zap,
    CheckCircle
} from 'lucide-react';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useOnboarding } from '../OnboardingContext';

const features = [
    {
        icon: <FileText className="h-6 w-6" />,
        title: 'Smart Requirements',
        description: 'Create, organize, and manage requirements with AI assistance',
        color: 'bg-blue-500'
    },
    {
        icon: <Users className="h-6 w-6" />,
        title: 'Team Collaboration',
        description: 'Work together in real-time with your team members',
        color: 'bg-green-500'
    },
    {
        icon: <Brain className="h-6 w-6" />,
        title: 'AI Analysis',
        description: 'Get intelligent insights and suggestions for your requirements',
        color: 'bg-purple-500'
    },
    {
        icon: <BarChart3 className="h-6 w-6" />,
        title: 'Traceability',
        description: 'Track relationships and dependencies between requirements',
        color: 'bg-orange-500'
    },
    {
        icon: <Shield className="h-6 w-6" />,
        title: 'SOC2 Compliant',
        description: 'Enterprise-grade security and compliance features',
        color: 'bg-red-500'
    },
    {
        icon: <Zap className="h-6 w-6" />,
        title: 'Fast & Reliable',
        description: 'Built for performance with modern web technologies',
        color: 'bg-yellow-500'
    }
];

export function WelcomeStep() {
    const { user } = useOnboarding();

    return (
        <div className="max-w-4xl mx-auto">
            <Card className="bg-white dark:bg-gray-800 shadow-xl border-0">
                <CardContent className="p-8">
                    {/* Header */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-center mb-8"
                    >
                        <div className="w-16 h-16 bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <Rocket className="h-8 w-8 text-white" />
                        </div>
                        
                        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                            Welcome to ATOMS.TECH, {user.user_metadata?.full_name?.split(' ')[0] || 'there'}!
                        </h1>
                        
                        <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
                            Your modern requirements management platform. Let's get you set up 
                            to create, manage, and collaborate on requirements like never before.
                        </p>
                    </motion.div>

                    {/* Features Grid */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8"
                    >
                        {features.map((feature, index) => (
                            <motion.div
                                key={feature.title}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.3 + index * 0.1 }}
                                className="p-4 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600 transition-colors"
                            >
                                <div className={`w-10 h-10 ${feature.color} rounded-lg flex items-center justify-center text-white mb-3`}>
                                    {feature.icon}
                                </div>
                                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                                    {feature.title}
                                </h3>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                    {feature.description}
                                </p>
                            </motion.div>
                        ))}
                    </motion.div>

                    {/* What's Next */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.8 }}
                        className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-lg p-6"
                    >
                        <div className="flex items-start space-x-4">
                            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                                <CheckCircle className="h-5 w-5 text-white" />
                            </div>
                            <div>
                                <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                                    What's next?
                                </h3>
                                <p className="text-gray-600 dark:text-gray-300 mb-4">
                                    We'll guide you through setting up your profile, creating your first project, 
                                    and exploring the key features that will make you productive right away.
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    <Badge variant="secondary" className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                                        5 minutes setup
                                    </Badge>
                                    <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                                        Interactive guide
                                    </Badge>
                                    <Badge variant="secondary" className="bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200">
                                        Skip anytime
                                    </Badge>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </CardContent>
            </Card>
        </div>
    );
}
