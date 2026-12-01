import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CustomTaskModal from './components/CustomTaskModal';
import ToastContainer from './components/ToastContainer';
import AssistantWidget from './components/AssistantWidget';

import LandingView from './views/LandingView';
import DashboardView from './views/DashboardView';
import ReposView from './views/ReposView';
import RepoIssuesView from './views/RepoIssuesView';
import NewJobView from './views/NewJobView';
import JobsView from './views/JobsView';
import JobDetailView from './views/JobDetailView';
import DiffsView from './views/DiffsView';
import PullRequestsView from './views/PullRequestsView';
import PullRequestDetailView from './views/PullRequestDetailView';
import BillingView from './views/BillingView';
import SettingsView from './views/SettingsView';

function MainRouter() {
  const { currentView, isAuthenticated } = useApp();
  const isLanding = currentView === 'landing' || !isAuthenticated;

  if (isLanding) {
    return (
      <main className="flex-grow w-full">
        <LandingView />
      </main>
    );
  }

  return (
    <main className="flex-grow w-full bg-[#F7F7F7]/65">
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {currentView === 'dashboard' && <DashboardView />}
        {currentView === 'repos' && <ReposView />}
        {currentView === 'repo-issues' && <RepoIssuesView />}
        {currentView === 'new-job' && <NewJobView />}
        {currentView === 'jobs' && <JobsView />}
        {currentView === 'job-detail' && <JobDetailView />}
        {currentView === 'diffs' && <DiffsView />}
        {currentView === 'pull-requests' && <PullRequestsView />}
        {currentView === 'pr-detail' && <PullRequestDetailView />}
        {currentView === 'billing' && <BillingView />}
        {currentView === 'settings' && <SettingsView />}
      </div>
    </main>
  );
}

export default function App() {
  return (
    <AppProvider>
      <div className="min-h-screen flex flex-col bg-white text-[#16191C]">
        <Navbar />
        <MainRouter />
        <Footer />
        <CustomTaskModal />
        <ToastContainer />
        <AssistantWidget />
      </div>
    </AppProvider>
  );
}
