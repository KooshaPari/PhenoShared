import { Suspense } from 'react';
import { QueryClient, HydrationBoundary, dehydrate } from '@tanstack/react-query';

import LayoutView from '@/components/views/LayoutView';
import { getAuthUserServer, getUserOrganizationsServer } from '@/lib/db/server';
import { 
    getUserProjectsAcrossOrgsServer, 
    getUserRecentActivityServer, 
    getUserOnboardingProgressServer 
} from '@/lib/db/server/home.server';
import { queryKeys } from '@/lib/constants/queryKeys';
import HomePage from '@/components/custom/HomePage/HomePage.client';
import { HomePageSkeleton } from '@/components/custom/HomePage/HomePageSkeleton';

export default async function HomePageRoute() {
    const queryClient = new QueryClient();
    const user = await getAuthUserServer();
    const userId = user.user.id;

    // Fetch all data in parallel for better performance
    const [organizations, projects, recentActivity, onboardingProgress] = await Promise.all([
        getUserOrganizationsServer(userId),
        getUserProjectsAcrossOrgsServer(userId),
        getUserRecentActivityServer(userId, 15),
        getUserOnboardingProgressServer(userId)
    ]);

    // Prefetch data for client components
    await queryClient.prefetchQuery({
        queryKey: queryKeys.organizations.byMembership(userId),
        queryFn: async () => organizations,
    });

    await queryClient.prefetchQuery({
        queryKey: ['home', 'projects', userId],
        queryFn: async () => projects,
    });

    await queryClient.prefetchQuery({
        queryKey: ['home', 'recent-activity', userId],
        queryFn: async () => recentActivity,
    });

    await queryClient.prefetchQuery({
        queryKey: ['home', 'onboarding', userId],
        queryFn: async () => onboardingProgress,
    });

    return (
        <LayoutView>
            <HydrationBoundary state={dehydrate(queryClient)}>
                <Suspense fallback={<HomePageSkeleton />}>
                    <HomePage 
                        initialProjects={projects}
                        initialRecentActivity={recentActivity}
                        initialOnboardingProgress={onboardingProgress}
                        organizations={organizations}
                        userId={userId}
                    />
                </Suspense>
            </HydrationBoundary>
        </LayoutView>
    );
}
