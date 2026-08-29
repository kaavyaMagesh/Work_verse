import React, { useState, useEffect } from 'react';
import { getJobApplications, updateApplicationStatus, createInterview } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/common/Navbar.jsx';
import LeftSidebar from '../components/common/LeftSidebar.jsx';

function ApplicationsPage() {
  const { currentUser } = useAuth();
  const [appliedList, setAppliedList] = useState([]);
  const [receivedList, setReceivedList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const isEmployer = currentUser && currentUser.description === '0';

  // Submit interview experience form state
  const [companyInput, setCompanyInput] = useState('');
  const [roleInput, setRoleInput] = useState('');
  const [yearInput, setYearInput] = useState(2026);
  const [difficultyInput, setDifficultyInput] = useState('Medium');
  const [oaInput, setOaInput] = useState('');
  const [r1Input, setR1Input] = useState('');
  const [r2Input, setR2Input] = useState('');
  const [hrInput, setHrInput] = useState('');
  const [topicsInput, setTopicsInput] = useState('');
  const [submittingInterview, setSubmittingInterview] = useState(false);

  const handleAddInterviewSubmit = async (e) => {
    e.preventDefault();
    if (!companyInput || !roleInput || !oaInput) {
      alert("Company, Role, and OA details are required.");
      return;
    }
    setSubmittingInterview(true);
    const rounds = {
      "OA": oaInput,
      "Round 1": r1Input,
      "Round 2": r2Input,
      "HR": hrInput
    };
    
    const interviewData = {
      companyName: companyInput,
      role: roleInput,
      year: parseInt(yearInput),
      difficulty: difficultyInput,
      rounds,
      topics: topicsInput
    };

    createInterview(interviewData)
      .then(() => {
        alert("Interview experience shared successfully!");
        setCompanyInput('');
        setRoleInput('');
        setOaInput('');
        setR1Input('');
        setR2Input('');
        setHrInput('');
        setTopicsInput('');
      })
      .catch(err => {
        console.error("Error submitting experience:", err);
        alert("Failed to submit experience. Ensure no NDA-violating verbatim questions are included.");
      })
      .finally(() => {
        setSubmittingInterview(false);
      });
  };

  const fetchApplications = () => {
    setLoading(true);
    getJobApplications()
      .then(res => {
        setAppliedList(res.data.applied || []);
        setReceivedList(res.data.received || []);
      })
      .catch(err => {
        console.error("Error fetching applications:", err);
        setError("Failed to load applications.");
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const handleStatusChange = (applicationId, newStatus) => {
    updateApplicationStatus(applicationId, newStatus)
      .then(() => {
        alert("Status updated successfully!");
        fetchApplications(); // refresh
      })
      .catch(err => {
        console.error("Error updating status:", err);
        alert("Failed to update status.");
      });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Applied': return '#e3f2fd';
      case 'Screening': return '#fff3e0';
      case 'Interview': return '#e8f5e9';
      case 'Rejected': return '#ffebee';
      case 'Selected': return '#e8f5e9';
      default: return '#f5f5f5';
    }
  };

  const getStatusTextColor = (status) => {
    switch (status) {
      case 'Applied': return '#0d47a1';
      case 'Screening': return '#e65100';
      case 'Interview': return '#1b5e20';
      case 'Rejected': return '#b71c1c';
      case 'Selected': return '#1b5e20';
      default: return '#333';
    }
  };

  return (
    <div>
      <Navbar />
      <div className="page-layout" style={{ maxWidth: '1440px', display: 'flex', gap: '20px', padding: '20px', alignItems: 'flex-start' }}>
        <LeftSidebar />
        
        {/* Main dashboard content area */}
        <main className="feed-container" style={{ flex: 1, padding: '20px' }}>
          <h1>Job Applications Dashboard</h1>

          {loading && <div>Loading applications...</div>}
          {error && <div style={{ color: 'red' }}>{error}</div>}

          {!loading && !error && (
            <div>
              {/* Employee Section: Applied Jobs */}
              {!isEmployer && (
                <section style={{ marginBottom: '40px' }}>
                  <h2>My Applications (Job Seeker History)</h2>
                  {appliedList.length === 0 ? (
                    <p style={{ fontStyle: 'italic', color: '#666' }}>You have not applied for any jobs yet.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                      {appliedList.map(app => (
                        <div key={app.application_id} style={{ border: '1px solid #ddd', borderRadius: '8px', padding: '16px', background: '#fff', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                            <div>
                              <h3 style={{ margin: 0 }}>{app.title}</h3>
                              <p style={{ margin: '4px 0', color: '#666', fontWeight: 'bold' }}>{app.company} - {app.location}</p>
                            </div>
                            <span style={{
                              padding: '6px 12px',
                              borderRadius: '20px',
                              background: getStatusColor(app.status),
                              color: getStatusTextColor(app.status),
                              fontWeight: 'bold',
                              fontSize: '0.85rem'
                            }}>
                              {app.status}
                            </span>
                          </div>
                          
                          <div style={{ fontSize: '0.9rem', color: '#444' }}>
                            <p style={{ margin: '4px 0' }}>📄 Submitted Resume: <a href={`http://localhost:3001/${app.resume_url}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-green)', fontWeight: 'bold' }}>View Resume File</a></p>
                            {app.notes && <p style={{ margin: '4px 0', background: '#f5f5f5', padding: '8px', borderRadius: '4px' }}>💬 Notes: {app.notes}</p>}
                            <span style={{ fontSize: '0.8rem', color: '#888' }}>Applied on: {new Date(app.created_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Employer Section: Received Applications */}
              {isEmployer && (
                <section>
                  <h2>Received Applications (Recruiter Suite)</h2>
                  {receivedList.length === 0 ? (
                    <p style={{ fontStyle: 'italic', color: '#666' }}>No applications received for your jobs yet.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                      {receivedList.map(app => (
                        <div key={app.application_id} style={{ border: '1px solid #ddd', borderRadius: '8px', padding: '16px', background: '#fff', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                            <div>
                              <h3 style={{ margin: 0 }}>{app.title}</h3>
                              <p style={{ margin: '4px 0', color: '#666' }}>Applicant: <strong>{app.applicant_name}</strong> ({app.applicant_email})</p>
                            </div>
                            <div>
                              <label style={{ marginRight: '8px', fontSize: '0.85rem', fontWeight: 'bold' }}>Status: </label>
                              <select 
                                value={app.status} 
                                onChange={(e) => handleStatusChange(app.application_id, e.target.value)}
                                style={{
                                  padding: '6px 12px',
                                  borderRadius: '4px',
                                  border: '1px solid #ccc',
                                  background: getStatusColor(app.status),
                                  color: getStatusTextColor(app.status),
                                  fontWeight: 'bold',
                                  cursor: 'pointer'
                                }}
                              >
                                <option value="Applied">Applied</option>
                                <option value="Screening">Screening</option>
                                <option value="Interview">Interview</option>
                                <option value="Rejected">Rejected</option>
                                <option value="Selected">Selected</option>
                              </select>
                            </div>
                          </div>

                          <div style={{ fontSize: '0.9rem', color: '#444' }}>
                            <p style={{ margin: '4px 0' }}>📄 Resume: <a href={`http://localhost:3001/${app.resume_url}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-green)', fontWeight: 'bold' }}>View Resume File</a></p>
                            {app.notes && <p style={{ margin: '4px 0', background: '#f5f5f5', padding: '8px', borderRadius: '4px' }}>💬 Applicant Notes: {app.notes}</p>}
                            <span style={{ fontSize: '0.8rem', color: '#888' }}>Applied on: {new Date(app.created_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </main>

        {/* Share Your Experience Panel on the right */}
        {!isEmployer && (
          <aside className="glass-card" style={{ width: '360px', flexShrink: 0, padding: '20px', background: 'rgba(255, 255, 255, 0.15)', border: '1px solid rgba(255, 255, 255, 0.25)', borderRadius: '24px', backdropFilter: 'blur(20px)', color: '#fff' }}>
            <h3 style={{ marginTop: 0, marginBottom: '15px', color: '#fff', fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              💡 Share Your Experience
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.7)', marginBottom: '15px' }}>
              Help others prepare by anonymously sharing your recent interview experiences.
            </p>
            <form onSubmit={handleAddInterviewSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Company</label>
                <input type="text" value={companyInput} onChange={e => setCompanyInput(e.target.value)} placeholder="e.g. Anthropic" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Role / Position</label>
                  <input type="text" value={roleInput} onChange={e => setRoleInput(e.target.value)} placeholder="e.g. SDE Intern" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Year</label>
                  <input type="number" value={yearInput} onChange={e => setYearInput(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }} required />
                </div>
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Difficulty</label>
                <select value={difficultyInput} onChange={e => setDifficultyInput(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(30, 58, 95, 0.8)', color: '#fff', fontSize: '0.85rem' }}>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Online Assessment (OA)</label>
                <input type="text" value={oaInput} onChange={e => setOaInput(e.target.value)} placeholder="e.g. 2 DSA questions (Graph)" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }} required />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Technical Round 1</label>
                <input type="text" value={r1Input} onChange={e => setR1Input(e.target.value)} placeholder="e.g. Live coding on Trees" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Technical Round 2</label>
                <input type="text" value={r2Input} onChange={e => setR2Input(e.target.value)} placeholder="e.g. System Design (URL Shortener)" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>HR / Behavioral</label>
                <input type="text" value={hrInput} onChange={e => setHrInput(e.target.value)} placeholder="e.g. Why this company?" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Topics Covered (comma separated)</label>
                <input type="text" value={topicsInput} onChange={e => setTopicsInput(e.target.value)} placeholder="e.g. Graph, Redis, OOP" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: '0.85rem' }} />
              </div>
              <button type="submit" disabled={submittingInterview} style={{ marginTop: '10px', width: '100%', padding: '10px', background: 'linear-gradient(135deg, #016B61, #008891)', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 4px 12px rgba(0, 136, 145, 0.3)' }}>
                {submittingInterview ? 'Sharing...' : 'Share Experience'}
              </button>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}

export default ApplicationsPage;
