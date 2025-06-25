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
        <div className="relative overflow-hidden">
            {/* Background Pattern */}
            <div className="absolute inset-0 bg-gradient-to-br from-blue-50/50 to-indigo-50/50 dark:from-blue-950/20 dark:to-indigo-950/20" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(59,130,246,0.1),transparent_50%)]" />

            <div className="relative p-12">
                {/* Header */}
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6 }}
                    className="text-center mb-12"
                >
                    <motion.div
                        initial={{ scale: 0, rotate: -180 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ duration: 0.8, delay: 0.2, type: "spring", stiffness: 200 }}
                        className="w-20 h-20 bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-blue-600/25"
                    >
                        <Rocket className="h-10 w-10 text-white" />
                    </motion.div>

                    <motion.h1
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, delay: 0.4 }}
                        className="text-4xl font-bold bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 dark:from-white dark:via-blue-100 dark:to-indigo-100 bg-clip-text text-transparent mb-4"
                    >
                        Welcome to ATOMS.TECH{user.user_metadata?.full_name?.split(' ')[0] ? `, ${user.user_metadata.full_name.split(' ')[0]}` : ''}!
                    </motion.h1>

                    <motion.p
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, delay: 0.6 }}
                        className="text-xl text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed"
                    >
                        Your modern requirements management platform. Let's get you set up
                        to create, manage, and collaborate on requirements like never before.
                    </motion.p>
                </motion.div>

                {/* Features Grid */}
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.8 }}
                    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12"
                >
                    {features.map((feature, index) => (
                        <motion.div
                            key={feature.title}
                            initial={{ opacity: 0, y: 30, scale: 0.9 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{
                                duration: 0.5,
                                delay: 1.0 + index * 0.1,
                                type: "spring",
                                stiffness: 200
                            }}
                            whileHover={{
                                y: -5,
                                transition: { duration: 0.2 }
                            }}
                            className="group relative p-6 rounded-2xl bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm border border-slate-200/50 dark:border-slate-700/50 hover:border-blue-300/50 dark:hover:border-blue-600/50 transition-all duration-300 hover:shadow-xl hover:shadow-blue-600/10"
                        >
                            {/* Gradient overlay on hover */}
                            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-blue-50/0 to-indigo-50/0 group-hover:from-blue-50/50 group-hover:to-indigo-50/50 dark:group-hover:from-blue-950/20 dark:group-hover:to-indigo-950/20 transition-all duration-300" />

                            <div className="relative">
                                <div className={`w-12 h-12 ${feature.color} rounded-2xl flex items-center justify-center text-white mb-4 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                                    {feature.icon}
                                </div>
                                <h3 className="font-semibold text-slate-900 dark:text-white mb-3 text-lg">
                                    {feature.title}
                                </h3>
                                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                                    {feature.description}
                                </p>
                            </div>
                        </motion.div>
                    ))}
                </motion.div>

                {/* What's Next */}
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 1.4 }}
                    className="relative"
                >
                    <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 dark:from-blue-950/30 dark:via-indigo-950/30 dark:to-purple-950/30 rounded-2xl p-8 border border-blue-200/50 dark:border-blue-800/50">
                        <div className="flex items-start space-x-6">
                            <motion.div
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                transition={{ duration: 0.5, delay: 1.6, type: "spring" }}
                                className="w-12 h-12 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg"
                            >
                                <CheckCircle className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                                <h3 className="text-2xl font-semibold text-slate-900 dark:text-white mb-3">
                                    What's next?
                                </h3>
                                <p className="text-lg text-slate-600 dark:text-slate-300 mb-6 leading-relaxed">
                                    We'll guide you through setting up your profile, creating your first project,
                                    and exploring the key features that will make you productive right away.
                                </p>
                                <div className="flex flex-wrap gap-3">
                                    <motion.div
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 1.8 }}
                                    >
                                        <Badge variant="secondary" className="bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 px-4 py-2 text-sm font-medium rounded-full">
                                            ⏱️ 5 minutes setup
                                        </Badge>
                                    </motion.div>
                                    <motion.div
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 2.0 }}
                                    >
                                        <Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300 px-4 py-2 text-sm font-medium rounded-full">
                                            🎯 Interactive guide
                                        </Badge>
                                    </motion.div>
                                    <motion.div
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 2.2 }}
                                    >
                                        <Badge variant="secondary" className="bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300 px-4 py-2 text-sm font-medium rounded-full">
                                            ⏭️ Skip anytime
                                        </Badge>
                                    </motion.div>
                                </div>
                            </div>
                        </div>
                    </div>
                </motion.div>
            </div>
        </div>
    );
}
