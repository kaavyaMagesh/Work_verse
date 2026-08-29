// src/pages/JobOffersPage.jsx
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getJobs, getResumes, uploadResume, applyToJob, getReferralsForJob, getInterviews, createInterview, getJobMatchScore } from '../services/api';
import { useAuth } from '../context/AuthContext'; 
import Navbar from '../components/common/Navbar.jsx';
import LeftSidebar from '../components/common/LeftSidebar.jsx';
import Modal from '../components/common/Modal.jsx';

// Simple function to format date
const formatDate = (dateString) => {
  if (!dateString) return 'No deadline specified';
  const options = { year: 'numeric', month: 'long', day: 'numeric' };
  return new Date(dateString).toLocaleDateString(undefined, options);
};

// Application Modal component
const ApplicationModal = ({ isOpen, onClose, jobId, onApplySuccess }) => {
  const [resumes, setResumes] = useState([]);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [notes, setNotes] = useState('');
  const [applying, setApplying] = useState(false);
  const [newResumeFile, setNewResumeFile] = useState(null);
  const [uploadingResume, setUploadingResume] = useState(false);

  const fetchUserResumes = () => {
    getResumes()
      .then(res => {
        setResumes(res.data);
        const defaultResume = res.data.find(r => r.is_default === 1);
        if (defaultResume) {
          setSelectedResumeId(defaultResume.resume_url);
        } else if (res.data.length > 0) {
          setSelectedResumeId(res.data[0].resume_url);
        }
      })
      .catch(err => console.error("Error fetching resumes:", err));
  };

  useEffect(() => {
    if (isOpen) {
      fetchUserResumes();
    }
  }, [isOpen]);

  const handleUploadResumeOnSpot = async (e) => {
    e.preventDefault();
    if (!newResumeFile) return;
    setUploadingResume(true);
    const formData = new FormData();
    formData.append('resumeFile', newResumeFile);
    try {
      const res = await uploadResume(formData);
      setNewResumeFile(null);
      const fileInput = document.getElementById('modal-resume-upload');
      if (fileInput) fileInput.value = '';
      
      // Fetch resumes again and select the newly uploaded one
      getResumes().then(rList => {
        setResumes(rList.data);
        setSelectedResumeId(res.data.resume.resume_url);
      });
    } catch (err) {
      console.error(err);
      alert("Failed to upload resume.");
    } finally {
      setUploadingResume(false);
    }
  };

  const handleApply = async () => {
    if (!selectedResumeId) {
      alert("Please select or upload a resume.");
      return;
    }
    setApplying(true);
    try {
      await applyToJob(jobId, {
        resumeUrl: selectedResumeId,
        notes: notes
      });
      onApplySuccess();
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.error || "Failed to submit application.");
    } finally {
      setApplying(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div style={{ padding: '24px', background: '#fff', borderRadius: '8px', maxWidth: '500px', margin: 'auto' }}>
        <h2 style={{ marginTop: 0 }}>Apply to Job</h2>
        
        <div style={{ marginBottom: '15px' }}>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '5px' }}>Select Resume:</label>
          <select 
            value={selectedResumeId} 
            onChange={(e) => setSelectedResumeId(e.target.value)}
            style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
          >
            <option value="">-- Select a Resume --</option>
            {resumes.map(r => (
              <option key={r.resume_id} value={r.resume_url}>
                {r.filename} {r.is_default === 1 ? '(Default)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div style={{ background: '#f5f5f5', padding: '10px', borderRadius: '6px', marginBottom: '15px' }}>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '5px', fontSize: '0.9rem' }}>Or Upload New Resume:</label>
          <div style={{ display: 'flex', gap: '10px' }}>
            <input 
              type="file" 
              id="modal-resume-upload" 
              accept=".pdf,.doc,.docx"
              onChange={(e) => setNewResumeFile(e.target.files[0])}
              style={{ fontSize: '0.85rem' }}
            />
            <button 
              onClick={handleUploadResumeOnSpot}
              disabled={uploadingResume || !newResumeFile}
              style={{ padding: '4px 10px', background: 'var(--primary-green)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem' }}
            >
              {uploadingResume ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '5px' }}>Cover Letter / Notes (Optional):</label>
          <textarea 
            value={notes} 
            onChange={(e) => setNotes(e.target.value)}
            rows="4" 
            style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }}
            placeholder="Introduce yourself or share details..."
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'end', gap: '10px' }}>
          <button 
            onClick={onClose} 
            disabled={applying}
            style={{ padding: '8px 15px', background: '#eee', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
          >
            Cancel
          </button>
          <button 
            onClick={handleApply} 
            disabled={applying || !selectedResumeId}
            style={{ padding: '8px 15px', background: 'var(--primary-green)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
          >
            {applying ? 'Submitting...' : 'Submit Application'}
          </button>
        </div>
      </div>
    </Modal>
  );
};


// --- STATEFUL JOBCARD COMPONENT ---
const JobCard = ({ job, isEmployee, isEmployer, currentUser, triggerApplyFlow, formatDate, isDeadlineSoon }) => {
  const [referrals, setReferrals] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [aggregatedStats, setAggregatedStats] = useState({ weightedDifficulty: 0, topTopics: [] });
  const [showReferrals, setShowReferrals] = useState(false);
  const [showInterviews, setShowInterviews] = useState(false);
  const [showScore, setShowScore] = useState(false);
  
  // Submit interview experience form state
  const [showAddInterview, setShowAddInterview] = useState(false);
  const [roleInput, setRoleInput] = useState('');
  const [yearInput, setYearInput] = useState(2026);
  const [difficultyInput, setDifficultyInput] = useState('Medium');
  const [oaInput, setOaInput] = useState('');
  const [r1Input, setR1Input] = useState('');
  const [r2Input, setR2Input] = useState('');
  const [hrInput, setHrInput] = useState('');
  const [topicsInput, setTopicsInput] = useState('');
  const [submittingInterview, setSubmittingInterview] = useState(false);

  const [referralRequested, setReferralRequested] = useState({});

  const fetchReferrals = () => {
    getReferralsForJob(job.job_id)
      .then(res => {
        setReferrals(res.data.referrers || []);
      })
      .catch(err => console.error("Error fetching referrals:", err));
  };

  const fetchInterviews = () => {
    getInterviews({ company: job.company })
      .then(res => {
        setInterviews(res.data.interviews || []);
        setAggregatedStats(res.data.aggregatedStats || { weightedDifficulty: 0, topTopics: [] });
      })
      .catch(err => console.error("Error fetching interviews:", err));
  };

  const [scoreData, setScoreData] = useState({ score: 0, strengths: [], weaknesses: [], resumeFilename: null });

  const fetchScore = () => {
    getJobMatchScore(job.job_id)
      .then(res => {
        setScoreData(res.data);
      })
      .catch(err => console.error("Error fetching score:", err));
  };

  useEffect(() => {
    if (isEmployee) {
      fetchReferrals();
      fetchInterviews();
      fetchScore();
    }
  }, [job.job_id, isEmployee]);

  const handleRequestReferral = (userId) => {
    setReferralRequested(prev => ({ ...prev, [userId]: true }));
    alert("Referral request submitted successfully!");
  };

  const handleAddInterviewSubmit = async (e) => {
    e.preventDefault();
    if (!roleInput || !oaInput) {
      alert("Role and OA details are required.");
      return;
    }
    setSubmittingInterview(true);
    const rounds = {
      "OA": oaInput,
      "Round 1": r1Input,
      "Round 2": r2Input,
      "HR": hrInput
    };

    try {
      await createInterview({
        companyName: job.company,
        role: roleInput,
        year: parseInt(yearInput),
        difficulty: difficultyInput,
        rounds,
        topics: topicsInput
      });
      alert("Interview experience posted anonymously!");
      setShowAddInterview(false);
      // Reset form
      setRoleInput('');
      setOaInput('');
      setR1Input('');
      setR2Input('');
      setHrInput('');
      setTopicsInput('');
      fetchInterviews();
    } catch (err) {
      console.error(err);
      alert("Failed to submit experience.");
    } finally {
      setSubmittingInterview(false);
    }
  };

  const openReferrals = referrals.filter(r => r.open_to_referrals === 1);

  return (
    <div className="glass-card" style={{ padding: '20px', marginBottom: '20px', borderRadius: '12px', background: 'rgba(255, 255, 255, 0.7)', backdropFilter: 'blur(10px)', border: '1px solid rgba(255, 255, 255, 0.3)', boxShadow: '0 8px 32px 0 rgba(31, 38, 135, 0.07)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
        <div>
          <h2 style={{ margin: '0 0 4px 0', color: 'var(--primary-green)' }}>{job.title}</h2>
          <p style={{ margin: 0, fontWeight: 'bold', fontSize: '1.1rem' }}>{job.company}</p>
          <p style={{ margin: '4px 0 0 0', color: 'var(--secondary-text-color)', fontSize: '0.95rem' }}>📍 {job.location}</p>
        </div>
        <div style={{ textAlign: 'right', fontSize: '0.85rem', color: 'var(--secondary-text-color)' }}>
          <div>Posted by {job.posted_by_name}</div>
          <div style={{ marginTop: '4px' }}>{formatDate(job.created_at)}</div>
          {job.deadline && (
            <div style={{ marginTop: '6px', fontWeight: 'bold', color: isDeadlineSoon ? '#c62828' : '#2e7d32' }}>
              ⏰ Deadline: {formatDate(job.deadline)}
            </div>
          )}
        </div>
      </div>

      <div style={{ margin: '15px 0', fontSize: '0.98rem', lineHeight: '1.6' }}>
        <p style={{ fontWeight: '600', marginBottom: '6px' }}>Job Description:</p>
        <p style={{ whiteSpace: 'pre-wrap', color: '#333' }}>{job.description}</p>
      </div>

      {isEmployee && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '15px', paddingTop: '15px', borderTop: '1px solid rgba(0,0,0,0.06)' }}>
          <button 
            onClick={() => setShowScore(!showScore)}
            style={{ background: 'rgba(1, 107, 97, 0.1)', color: 'var(--primary-green)', border: '1px solid var(--primary-green)', padding: '6px 12px', borderRadius: '20px', fontSize: '0.88rem', fontWeight: '600' }}
          >
            ⭐ Application Score: {scoreData.score}/100
          </button>
          
          <button 
            onClick={() => setShowReferrals(!showReferrals)}
            style={{ background: 'rgba(112, 178, 178, 0.15)', color: '#016B61', border: '1px solid var(--secondary-teal)', padding: '6px 12px', borderRadius: '20px', fontSize: '0.88rem', fontWeight: '600' }}
          >
            👥 Referral Opportunities ({referrals.length})
          </button>

          <button 
            onClick={() => setShowInterviews(!showInterviews)}
            style={{ background: '#f0f2f5', color: '#1c1e21', border: '1px solid #d1d5db', padding: '6px 12px', borderRadius: '20px', fontSize: '0.88rem', fontWeight: '600' }}
          >
            💡 Interview Intelligence ({interviews.length})
          </button>
        </div>
      )}

      {/* Dynamic Application Success Score Widget */}
      {showScore && isEmployee && (
        <div className="glass-card" style={{ marginTop: '15px', padding: '15px', background: 'rgba(240, 248, 247, 0.7)', border: '1px solid rgba(1, 107, 97, 0.15)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <h4 style={{ margin: 0, color: 'var(--primary-green)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              📊 Application Success Score: <span style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{scoreData.score}/100</span>
            </h4>
            {scoreData.resumeFilename && (
              <span style={{ fontSize: '0.8rem', background: 'rgba(1, 107, 97, 0.1)', color: 'var(--primary-green)', padding: '4px 10px', borderRadius: '4px', fontWeight: '500' }}>
                📄 Parsed Resume: {scoreData.resumeFilename}
              </span>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <div>
              <p style={{ margin: '0 0 6px 0', fontWeight: 'bold', color: '#2e7d32', fontSize: '0.9rem' }}>✓ Why you're likely to get shortlisted:</p>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.88rem', color: '#2e7d32' }}>
                {scoreData.strengths && scoreData.strengths.length > 0 ? (
                  scoreData.strengths.map((p, i) => <li key={i}>{p}</li>)
                ) : (
                  <li>No matching keywords found.</li>
                )}
              </ul>
            </div>
            <div>
              <p style={{ margin: '0 0 6px 0', fontWeight: 'bold', color: '#c62828', fontSize: '0.9rem' }}>✗ What's hurting your chances:</p>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.88rem', color: '#c62828' }}>
                {scoreData.weaknesses && scoreData.weaknesses.length > 0 ? (
                  scoreData.weaknesses.map((p, i) => <li key={i}>{p}</li>)
                ) : (
                  <li>No missing requirements detected!</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Referral Matching Widget */}
      {showReferrals && isEmployee && (
        <div className="glass-card" style={{ marginTop: '15px', padding: '15px', background: 'rgba(112, 178, 178, 0.05)', border: '1px solid rgba(112, 178, 178, 0.2)' }}>
          <h4 style={{ margin: '0 0 8px 0', color: 'var(--primary-green)' }}>👥 Referral Matching Network</h4>
          <p style={{ margin: '0 0 12px 0', fontSize: '0.9rem', color: 'var(--secondary-text-color)' }}>
            We identified <strong>{referrals.length}</strong> connection(s) in your network at <strong>{job.company}</strong>. 
            <strong> {openReferrals.length}</strong> publicly open to giving referrals.
          </p>

          {referrals.length === 0 ? (
            <p style={{ margin: 0, fontSize: '0.88rem', fontStyle: 'italic', color: '#777' }}>
              No direct connections currently work at {job.company}. Try building more connections!
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {referrals.map(ref => (
                <div key={ref.user_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff', padding: '8px 12px', borderRadius: '6px', border: '1px solid rgba(0,0,0,0.05)' }}>
                  <div>
                    <span style={{ fontWeight: 'bold', fontSize: '0.95rem' }}>{ref.name}</span>
                    <span style={{ fontSize: '0.85rem', color: 'var(--secondary-text-color)', marginLeft: '10px' }}>{ref.job_title}</span>
                    {ref.open_to_referrals === 1 && (
                      <span style={{ marginLeft: '10px', background: '#e8f5e9', color: '#2e7d32', padding: '2px 6px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold' }}>
                        Open to Referrals
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => handleRequestReferral(ref.user_id)}
                    disabled={referralRequested[ref.user_id]}
                    style={{
                      padding: '4px 10px',
                      fontSize: '0.8rem',
                      background: referralRequested[ref.user_id] ? '#999' : 'var(--primary-green)',
                      border: 'none',
                      borderRadius: '4px',
                      color: '#fff',
                      cursor: referralRequested[ref.user_id] ? 'default' : 'pointer'
                    }}
                  >
                    {referralRequested[ref.user_id] ? 'Requested ✓' : 'Request Referral'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Real Interview Intelligence Widget */}
      {showInterviews && isEmployee && (
        <div className="glass-card" style={{ marginTop: '15px', padding: '15px', background: 'rgba(255, 255, 255, 0.9)', border: '1px solid rgba(0,0,0,0.1)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <h4 style={{ margin: 0, color: 'var(--primary-green)' }}>💡 Interview Intelligence for {job.company}</h4>
            <button 
              onClick={() => setShowAddInterview(!showAddInterview)}
              style={{ padding: '4px 10px', fontSize: '0.8rem', background: 'var(--primary-green)' }}
            >
              {showAddInterview ? 'View Experiences' : '+ Share Experience'}
            </button>
          </div>

          {aggregatedStats && aggregatedStats.weightedDifficulty > 0 && (
            <div style={{ marginBottom: '12px', background: 'rgba(255, 255, 255, 0.15)', padding: '10px', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.25)', fontSize: '0.85rem', color: '#fff' }}>
              <div><strong>Weighted Avg Difficulty:</strong> {aggregatedStats.weightedDifficulty} / 5.0</div>
              {aggregatedStats.topTopics && aggregatedStats.topTopics.length > 0 && (
                <div style={{ marginTop: '4px' }}>
                  <strong>Top Topics:</strong> {aggregatedStats.topTopics.map(t => `${t.topic} (${t.weightedFrequency})`).join(', ')}
                </div>
              )}
            </div>
          )}

          {showAddInterview ? (
            <form onSubmit={handleAddInterviewSubmit} style={{ background: '#f9f9f9', padding: '12px', borderRadius: '8px', border: '1px solid #ddd' }}>
              <h5 style={{ margin: '0 0 10px 0' }}>Share Your Interview Experience Anonymously</h5>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '8px' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', display: 'block', fontWeight: 'bold' }}>Role / Position</label>
                  <input type="text" value={roleInput} onChange={e => setRoleInput(e.target.value)} placeholder="e.g. SDE Intern" style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #ccc' }} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', display: 'block', fontWeight: 'bold' }}>Interview Year</label>
                  <input type="number" value={yearInput} onChange={e => setYearInput(e.target.value)} style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #ccc' }} />
                </div>
              </div>
              <div style={{ marginBottom: '8px' }}>
                <label style={{ fontSize: '0.8rem', display: 'block', fontWeight: 'bold' }}>Difficulty Level</label>
                <select value={difficultyInput} onChange={e => setDifficultyInput(e.target.value)} style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #ccc' }}>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
              <div style={{ marginBottom: '8px' }}>
                <label style={{ fontSize: '0.8rem', display: 'block', fontWeight: 'bold' }}>Online Assessment (OA) / Initial Round Details</label>
                <input type="text" value={oaInput} onChange={e => setOaInput(e.target.value)} placeholder="e.g. DSA + SQL" style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #ccc' }} required />
              </div>
              <div style={{ marginBottom: '8px' }}>
                <label style={{ fontSize: '0.8rem', display: 'block', fontWeight: 'bold' }}>Technical Round 1 Details</label>
                <input type="text" value={r1Input} onChange={e => setR1Input(e.target.value)} placeholder="e.g. Arrays + Trees" style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #ccc' }} />
              </div>
              <div style={{ marginBottom: '8px' }}>
                <label style={{ fontSize: '0.8rem', display: 'block', fontWeight: 'bold' }}>Technical Round 2 / System Design Details</label>
                <input type="text" value={r2Input} onChange={e => setR2Input(e.target.value)} placeholder="e.g. System Design" style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #ccc' }} />
              </div>
              <div style={{ marginBottom: '8px' }}>
                <label style={{ fontSize: '0.8rem', display: 'block', fontWeight: 'bold' }}>HR / Behavioral Details</label>
                <input type="text" value={hrInput} onChange={e => setHrInput(e.target.value)} placeholder="e.g. Fit questions" style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #ccc' }} />
              </div>
              <div style={{ marginBottom: '10px' }}>
                <label style={{ fontSize: '0.8rem', display: 'block', fontWeight: 'bold' }}>Topics covered (comma-separated)</label>
                <input type="text" value={topicsInput} onChange={e => setTopicsInput(e.target.value)} placeholder="e.g. Graph, Redis, OOP" style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #ccc' }} />
              </div>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setShowAddInterview(false)} style={{ background: '#eee', color: '#333' }}>Cancel</button>
                <button type="submit" disabled={submittingInterview} style={{ background: 'var(--primary-green)' }}>
                  {submittingInterview ? 'Submitting...' : 'Post Experience'}
                </button>
              </div>
            </form>
          ) : (
            <div>
              {interviews.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.88rem', fontStyle: 'italic', color: '#777' }}>
                  No interview experiences shared yet for {job.company}. Be the first to share!
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {interviews.map(int => (
                    <div key={int.interview_id} style={{ background: '#f9f9f9', padding: '12px', borderRadius: '8px', border: '1px solid rgba(0,0,0,0.05)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 'bold', color: 'var(--primary-green)', fontSize: '0.92rem' }}>
                          {int.role} (Year: {int.year})
                        </span>
                        <span style={{ fontSize: '0.78rem', background: '#ffe0b2', color: '#e65100', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                          Difficulty: {int.difficulty}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.85rem', color: '#444' }}>
                        <div style={{ margin: '3px 0' }}>📝 <strong>OA:</strong> {int.rounds.OA}</div>
                        {int.rounds['Round 1'] && <div style={{ margin: '3px 0' }}>💻 <strong>Round 1:</strong> {int.rounds['Round 1']}</div>}
                        {int.rounds['Round 2'] && <div style={{ margin: '3px 0' }}>💻 <strong>Round 2:</strong> {int.rounds['Round 2']}</div>}
                        {int.rounds.HR && <div style={{ margin: '3px 0' }}>🤝 <strong>HR:</strong> {int.rounds.HR}</div>}
                        {int.topics && <div style={{ margin: '5px 0 0 0', fontStyle: 'italic', fontSize: '0.8rem', color: '#666' }}>Topics: {int.topics}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Contact & Direct Application flow */}
      {isEmployee && (
        <div style={{ marginTop: '15px', paddingTop: '15px', borderTop: '1px solid rgba(0,0,0,0.06)' }}>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '10px' }}>
            <button 
              onClick={() => triggerApplyFlow(job.job_id)}
              style={{ padding: '8px 16px', background: 'var(--primary-green)', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.9rem' }}
            >
              ⚡ Apply directly on Platform
            </button>
            {job.application_link && (
              <a href={job.application_link} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', padding: '8px 16px', background: '#fff', border: '1px solid var(--border-color)', borderRadius: '6px', color: 'var(--primary-text-color)', fontWeight: 'bold', fontSize: '0.9rem', textAlign: 'center' }}>
                🔗 Apply Externally
              </a>
            )}
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--secondary-text-color)' }}>
            {job.contact_email && <span style={{ marginRight: '15px' }}>📧 Recruiter: {job.contact_email}</span>}
            {job.contact_phone && <span>📞 Phone: {job.contact_phone}</span>}
          </div>
        </div>
      )}
    </div>
  );
};

function JobOffersPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { currentUser } = useAuth();

  // Modal application state
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);

  // Check if the user is an employer (description === '0')
  const isEmployer = currentUser && currentUser.description === '0';
  // Check if the user is an employee (description === '1') - they are the job seekers
  const isEmployee = currentUser && currentUser.description === '1';

  const fetchJobs = () => {
    setLoading(true);
    getJobs()
      .then(res => {
        setJobs(res.data);
      })
      .catch(err => {
        console.error("Error fetching jobs:", err);
        setError("Could not load job offers.");
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const triggerApplyFlow = (jobId) => {
    setSelectedJobId(jobId);
    setIsApplyModalOpen(true);
  };

  const handleApplySuccess = () => {
    setIsApplyModalOpen(false);
    alert("Application submitted successfully!");
  };

  return (
    <div>
      <Navbar />
      
      <ApplicationModal 
        isOpen={isApplyModalOpen} 
        onClose={() => setIsApplyModalOpen(false)} 
        jobId={selectedJobId} 
        onApplySuccess={handleApplySuccess}
      />

      <div className="page-layout">
        <LeftSidebar />
        <main className="feed-container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h1>Job Offers</h1>
            
            {/* Button for Employer to Post a Job */}
            {isEmployer && (
              <Link to="/post-job" className="navbar-button" style={{ textDecoration: 'none' }}>
                Post a Job
              </Link>
            )}
          </div>

          <div className="job-list" style={{marginTop: '20px'}}>
            {loading && <div>Loading jobs...</div>}
            {error && <div style={{ color: 'red' }}>{error}</div>}
            
            {!loading && !error && jobs.length === 0 && (
              <p>No job offers posted yet.</p>
            )}

            {!loading && !error && jobs.map(job => {
              const isDeadlineSoon = job.deadline && (new Date(job.deadline) - new Date() < 3 * 24 * 60 * 60 * 1000);
              return (
                <JobCard 
                  key={job.job_id}
                  job={job}
                  isEmployee={isEmployee}
                  isEmployer={isEmployer}
                  currentUser={currentUser}
                  triggerApplyFlow={triggerApplyFlow}
                  formatDate={formatDate}
                  isDeadlineSoon={isDeadlineSoon}
                />
              );
            })}
          </div>
        </main>
        <aside className="right-sidebar">
          {/* Placeholder */}
        </aside>
      </div>
    </div>
  );
}

export default JobOffersPage;