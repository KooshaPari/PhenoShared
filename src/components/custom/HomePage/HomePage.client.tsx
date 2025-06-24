'use client';

import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { useProfile } from '@/hooks/queries/useProfile';
import { useUser } from '@/lib/providers/user.provider';
import { Organization } from '@/types/base/organizations.types';
import { ProjectWithOrg, RecentActivity, OnboardingProgress, PaginatedRecentActivity } from '@/lib/db/server/home.server';

import { RecentActivityWidget } from './RecentActivityWidget';
import { ProjectSelectionGrid } from './ProjectSelectionGrid';
import { OnboardingWidget } from './OnboardingWidget';
import { ServiceWorkerProvider } from './ServiceWorkerProvider';
import { PerformanceMonitor } from './PerformanceMonitor';

interface HomePageProps {
    initialProjects: ProjectWithOrg[];
    initialRecentActivity: RecentActivity[];
    initialRecentActivityData: PaginatedRecentActivity;
    initialOnboardingProgress: OnboardingProgress;
    organizations: Organization[];
    userId: string;
}

const containerVariants = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1,
            delayChildren: 0.2,
        },
    },
};

const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 },
};

export default function HomePage({
    initialProjects,
    initialRecentActivity,
    initialRecentActivityData,
    initialOnboardingProgress,
    organizations,
    userId
}: HomePageProps) {
    const router = useRouter();
    const { user } = useUser();
    const { data: profile } = useProfile(userId);
    const [greeting, setGreeting] = useState('Hello');

    // Set greeting based on time of day
    useEffect(() => {
        const hour = new Date().getHours();
        if (hour < 12) setGreeting('Good morning');
        else if (hour < 18) setGreeting('Good afternoon');
        else setGreeting('Good evening');
    }, []);

    const handleCreateProject = () => {
        // Navigate to organization selection or create project flow
        if (organizations.length === 1) {
            router.push(`/org/${organizations[0].id}`);
        } else {
            router.push('/home/user'); // Fallback to org selection
        }
    };

    const userName = profile?.full_name || user?.email?.split('@')[0] || 'there';
    const hasProjects = initialProjects.length > 0;

    return (
        <ServiceWorkerProvider>
            <div className="container mx-auto p-6 space-y-6">
            {/* Header */}
            <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="flex flex-col md:flex-row justify-between items-start md:items-center"
            >
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">
                        {greeting}, {userName}
                    </h1>
                    <p className="text-muted-foreground mt-1">
                        {hasProjects 
                            ? `You have access to ${initialProjects.length} project${initialProjects.length !== 1 ? 's' : ''} across ${organizations.length} organization${organizations.length !== 1 ? 's' : ''}.`
                            : 'Welcome to your workspace. Get started by creating your first project.'
                        }
                    </p>
                </div>
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.3 }}
                    className="mt-4 md:mt-0"
                >
                    <Button
                        size="lg"
                        onClick={handleCreateProject}
                        className="bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                        Create New Project
                    </Button>
                </motion.div>
            </motion.div>

            {/* Main Content Grid */}
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 lg:grid-cols-4 gap-6"
            >
                {/* Recent Activity - Left Column */}
                <motion.div variants={itemVariants} className="lg:col-span-1">
                    <RecentActivityWidget
                        activities={initialRecentActivity}
                        userId={userId}
                        totalCount={initialRecentActivityData.total}
                        hasMore={initialRecentActivityData.hasMore}
                    />
                </motion.div>

                {/* Project Selection - Center Column */}
                <motion.div variants={itemVariants} className="lg:col-span-2">
                    <ProjectSelectionGrid 
                        projects={initialProjects}
                        organizations={organizations}
                        onCreateProject={handleCreateProject}
                    />
                </motion.div>

                {/* Onboarding Widget - Right Column */}
                <motion.div variants={itemVariants} className="lg:col-span-1">
                    <OnboardingWidget 
                        progress={initialOnboardingProgress}
                        organizations={organizations}
                        userId={userId}
                    />
                </motion.div>
            </motion.div>

            {/* Performance Monitor (development only) */}
            <PerformanceMonitor />
        </div>
        </ServiceWorkerProvider>
    );
}
