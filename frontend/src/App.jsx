import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CustomTaskModal from './components/CustomTaskModal';
import ToastContainer from './components/ToastContainer';

import LandingView from './views/LandingView';
import ReposView from './views/ReposView';
import RepoIssuesView from './views/RepoIssuesView';
import NewJobView from './views/NewJobView';
import JobsView from './views/JobsView';
import JobDetailView from './views/JobDetailView';
import PullRequestsView from './views/PullRequestsView';
import PullRequestDetailView from './views/PullRequestDetailView';
import BillingView from './views/BillingView';
import SettingsView from './views/SettingsView';

function MainRouter() {
  const { currentView } = useApp();

  return (
    <main className="flex-grow max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
      {currentView === 'landing' && <LandingView />}
      {currentView === 'repos' && <ReposView />}
      {currentView === 'repo-issues' && <RepoIssuesView />}
      {currentView === 'new-job' && <NewJobView />}
      {currentView === 'jobs' && <JobsView />}
      {currentView === 'job-detail' && <JobDetailView />}
      {currentView === 'pull-requests' && <PullRequestsView />}
      {currentView === 'pr-detail' && <PullRequestDetailView />}
      {currentView === 'billing' && <BillingView />}
      {currentView === 'settings' && <SettingsView />}
    </main>
  );
}

export default function App() {
  return (
    <AppProvider>
      <div className="min-h-screen flex flex-col bg-[#090A0F] text-[#F8FAFC]">
        <Navbar />
        <MainRouter />
        <Footer />
        <CustomTaskModal />
        <ToastContainer />
      </div>
    </AppProvider>
  );
}
