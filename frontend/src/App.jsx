import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './components/Login';
import Signup from './components/Signup';
import Navbar from './components/Navbar';
import Dashboard from './components/Dashboard';
import ProjectList from './components/ProjectList';
import ProjectDetails from './components/ProjectDetails';

function MainAppContent() {
  const { token, apiCall } = useAuth();
  const [authView, setAuthView] = useState('login'); // login or signup
  const [activeTab, setActiveTab] = useState('dashboard'); // dashboard or projects
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState(null);

  // Sync projects list
  const fetchProjects = async () => {
    if (!token) return;
    try {
      setLoadingProjects(true);
      const data = await apiCall('/api/projects');
      setProjects(data);
    } catch (err) {
      console.error('Error fetching projects list:', err);
    } finally {
      setLoadingProjects(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [token]);

  // Handle auto-jump to projects tab and open specific project (triggered from Dashboard click)
  const handleSelectProjectFromDashboard = (projectId) => {
    setSelectedProjectId(projectId);
    setActiveTab('projects');
  };

  // Render unauthenticated screens
  if (!token) {
    return authView === 'login'
      ? <Login onToggleAuth={() => setAuthView('signup')} />
      : <Signup onToggleAuth={() => setAuthView('login')} />;
  }

  // Render main application shell
  return (
    <div className="app-container">
      {/* Sidebar navigation */}
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main viewport panels */}
      <main className="main-content">
        {activeTab === 'dashboard' && (
          <Dashboard
            projects={projects}
            loading={loadingProjects}
            refreshData={fetchProjects}
            onSelectProject={handleSelectProjectFromDashboard}
          />
        )}

        {activeTab === 'projects' && (
          selectedProjectId === null ? (
            <ProjectList
              projects={projects}
              loading={loadingProjects}
              refreshData={fetchProjects}
              onSelectProject={setSelectedProjectId}
            />
          ) : (
            <ProjectDetails
              projectId={selectedProjectId}
              onBack={() => {
                setSelectedProjectId(null);
                fetchProjects(); // Sync back stats on return
              }}
            />
          )
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      {/* ─── Creator Credit Top Navbar ─── */}
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: '36px',
        zIndex: 9999,
        background: 'linear-gradient(90deg, hsl(263, 90%, 10%) 0%, hsl(224, 32%, 9%) 45%, hsl(290, 85%, 10%) 100%)',
        borderBottom: '1px solid rgba(139, 92, 246, 0.25)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.6rem',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}>
        {/* Left fade line */}
        <div style={{
          flex: 1,
          maxWidth: '140px',
          height: '1px',
          background: 'linear-gradient(90deg, transparent, rgba(139, 92, 246, 0.35))',
        }} />

        {/* Code icon */}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="rgba(167,139,250,0.9)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="16 18 22 12 16 6"/>
          <polyline points="8 6 2 12 8 18"/>
        </svg>

        <span style={{
          fontSize: '0.72rem',
          letterSpacing: '0.05em',
          color: 'rgba(148, 163, 184, 0.85)',
          fontWeight: 400,
          fontFamily: "'Inter', sans-serif",
          whiteSpace: 'nowrap',
        }}>
          Developed by&nbsp;
          <strong style={{
            fontWeight: 700,
            background: 'linear-gradient(90deg, #a78bfa, #c084fc)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            fontFamily: "'Outfit', sans-serif",
            letterSpacing: '0.01em',
          }}>
            Daksh Bhadouria
          </strong>
          &nbsp;&middot;&nbsp;
          <span style={{ color: 'rgba(167, 139, 250, 0.85)', fontWeight: 500 }}>MITS Gwalior</span>
          &nbsp;&middot;&nbsp;
          <span style={{ color: 'rgba(148, 163, 184, 0.6)' }}>4th Year IoT</span>
        </span>

        {/* Right fade line */}
        <div style={{
          flex: 1,
          maxWidth: '140px',
          height: '1px',
          background: 'linear-gradient(90deg, rgba(192, 132, 252, 0.35), transparent)',
        }} />
      </div>

      {/* Offset content below the fixed top bar */}
      <div style={{ paddingTop: '36px', minHeight: '100vh' }}>
        <MainAppContent />
      </div>
    </AuthProvider>
  );
}
