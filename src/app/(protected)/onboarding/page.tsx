import { Suspense } from 'react';
import { redirect } from 'next/navigation';

import { getAuthUserServer, getUserOrganizationsServer } from '@/lib/db/server';
import { getUserOnboardingProgressServer } from '@/lib/db/server/home.server';
import { OnboardingFlow } from '@/components/custom/Onboarding/OnboardingFlow';
import { OnboardingLoadingSkeleton } from '@/components/custom/Onboarding/OnboardingLoadingSkeleton';

interface OnboardingPageProps {
    searchParams: Promise<{
        type?: 'account' | 'organization';
        orgId?: string;
        step?: string;
    }>;
}

export default async function OnboardingPage({ searchParams }: OnboardingPageProps) {
    const params = await searchParams;
    const authData = await getAuthUserServer();

    if (!authData?.user) {
        redirect('/login');
    }

    const user = authData.user;

    const [organizations, onboardingProgress] = await Promise.all([
        getUserOrganizationsServer(user.id),
        getUserOnboardingProgressServer(user.id)
    ]);

    // Determine onboarding type
    const onboardingType = params.type || 'account';
    const targetOrgId = params.orgId;
    const currentStep = params.step ? parseInt(params.step) : 0;

    // If organization onboarding is requested, verify user has access
    if (onboardingType === 'organization' && targetOrgId) {
        const hasAccess = organizations.some(org => 
            org.id === targetOrgId && 
            (org.role === 'owner' || org.role === 'admin')
        );
        
        if (!hasAccess) {
            redirect('/onboarding?type=account');
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
            <Suspense fallback={<OnboardingLoadingSkeleton />}>
                <OnboardingFlow
                    user={user}
                    organizations={organizations}
                    onboardingProgress={onboardingProgress}
                    onboardingType={onboardingType}
                    targetOrgId={targetOrgId}
                    initialStep={currentStep}
                />
            </Suspense>
        </div>
    );
}
