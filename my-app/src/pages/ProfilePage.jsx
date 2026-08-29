import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
    getUserProfile, 
    getConnectionCount, 
    sendConnectionRequest, 
    acceptConnectionRequest,
    uploadProfilePicture, 
    getResumes,
    uploadResume,
    setDefaultResume,
    deleteResume,
    updateProfileDetails,
    getUserPosts
} from '../services/api';

// 🌟 REQUIRED IMPORTS 🌟
import { FaUserCircle } from 'react-icons/fa'; 
import Navbar from '../components/common/Navbar.jsx';
import LeftSidebar from '../components/common/LeftSidebar.jsx';
import Modal from '../components/common/Modal.jsx'; 
import CreatePostForm from '../components/Post/CreatePostForm.jsx'; 
import Post from '../components/Post/Post.jsx';

// --- NEW HELPER COMPONENT FOR EDITING PROFILE (HEADLINE, SUMMARY & IMAGE) ---
const EditProfileModal = ({ isOpen, onClose, onUpdateSuccess, currentHeadline, currentSummary }) => {
    const [selectedFile, setSelectedFile] = useState(null);
    const [headline, setHeadline] = useState(currentHeadline || '');
    const [summary, setSummary] = useState(currentSummary || '');
    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState(null);

    useEffect(() => {
        setHeadline(currentHeadline || '');
        setSummary(currentSummary || '');
    }, [currentHeadline, currentSummary, isOpen]);

    const handleFileChange = (e) => {
        setSelectedFile(e.target.files[0]);
        setErrorMsg(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setErrorMsg(null);

        try {
            // Update Text Details
            await updateProfileDetails({
                headline,
                summary,
                open_to_referrals: 1
            });

            // Update Image if selected
            if (selectedFile) {
                const formData = new FormData();
                formData.append('profileImage', selectedFile); 
                await uploadProfilePicture(formData);
            }
            
            onUpdateSuccess();
        } catch (err) {
            console.error("Profile Edit Error:", err);
            setErrorMsg(err.response?.data?.error || "Failed to update profile details.");
        } finally {
            setSaving(false);
        }
    };

    if (!isOpen) return null;

    return (
        <Modal isOpen={isOpen} onClose={onClose}>
            <div className="p-6 bg-white rounded-lg shadow-xl" style={{ maxWidth: '400px', margin: 'auto', color: '#333' }}>
                <h3 className="text-xl font-bold mb-4" style={{ margin: '0 0 15px 0', color: '#111' }}>Edit Profile Details</h3>
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    <div>
                        <label style={{ fontSize: '0.85rem', fontWeight: 'bold', display: 'block', marginBottom: '4px', color: '#333' }}>Headline</label>
                        <input
                            type="text"
                            value={headline}
                            onChange={(e) => setHeadline(e.target.value)}
                            placeholder="e.g. Software Engineer Intern"
                            style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ccc', color: '#333', boxSizing: 'border-box' }}
                        />
                    </div>
                    <div>
                        <label style={{ fontSize: '0.85rem', fontWeight: 'bold', display: 'block', marginBottom: '4px', color: '#333' }}>Summary / Bio</label>
                        <textarea
                            value={summary}
                            onChange={(e) => setSummary(e.target.value)}
                            placeholder="Write a brief professional summary..."
                            rows={3}
                            style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #ccc', color: '#333', boxSizing: 'border-box' }}
                        />
                    </div>
                    <div>
                        <label style={{ fontSize: '0.85rem', fontWeight: 'bold', display: 'block', marginBottom: '4px', color: '#333' }}>Profile Picture (Optional)</label>
                        <input
                            type="file"
                            accept="image/*"
                            onChange={handleFileChange}
                            disabled={saving}
                            className="mb-4 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                        />
                    </div>
                    {errorMsg && <p className="text-red-500 text-sm mb-3" style={{ color: '#d32f2f', margin: 0 }}>{errorMsg}</p>}
                    
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px' }}>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            style={{ padding: '8px 16px', border: '1px solid #ccc', borderRadius: '6px', background: '#f5f5f5', color: '#333', cursor: 'pointer' }}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            style={{ padding: '8px 16px', border: 'none', borderRadius: '6px', background: 'var(--primary-green)', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}
                        >
                            {saving ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </div>
        </Modal>
    );
};
// -----------------------------------------------------

function ProfilePage() {
    const { userId } = useParams(); 
    const { currentUser } = useAuth();
    const navigate = useNavigate();

    const [profile, setProfile] = useState(null);
    const [connectionCount, setConnectionCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    
    // Using two different modal states for clarity
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false); 
    const [isPostModalOpen, setIsPostModalOpen] = useState(false); 

    // Resume Management states
    const [resumes, setResumes] = useState([]);
    const [selectedResumeFile, setSelectedResumeFile] = useState(null);
    const [resumeUploading, setResumeUploading] = useState(false);
    
    // User Posts state
    const [userPosts, setUserPosts] = useState([]);

    const isSelf = currentUser && currentUser.userId === parseInt(userId);

    const fetchResumes = useCallback(() => {
        if (!isSelf) return;
        getResumes()
            .then(res => setResumes(res.data))
            .catch(err => console.error("Error fetching resumes:", err));
    }, [isSelf]);

    const fetchProfileData = useCallback(() => {
        setLoading(true);
        
        const profilePromise = getUserProfile(userId);
        const countPromise = getConnectionCount(userId);
        const postsPromise = getUserPosts(userId);

        Promise.all([profilePromise, countPromise, postsPromise])
            .then(([profileRes, countRes, postsRes]) => {
                setProfile(profileRes.data);
                setConnectionCount(countRes.data.count);
                setUserPosts(postsRes.data || []);
                fetchResumes();
            })
            .catch(err => {
                console.error("Error fetching profile data:", err);
                if (err.response && err.response.status === 404) {
                    setError("Profile not found.");
                } else {
                    setError("Could not load profile due to a network error.");
                }
            })
            .finally(() => {
                setLoading(false);
            });
    }, [userId, fetchResumes]); 

    useEffect(() => {
        fetchProfileData();
    }, [fetchProfileData]);

    const handleConnectionAction = async () => {
        if (!profile) return;
        
        const status = profile.connectionStatus;
        try {
            if (status === 'not_connected') {
                await sendConnectionRequest(userId);
            } else if (status === 'pending_received') {
                await acceptConnectionRequest(userId); 
            }
            fetchProfileData(); 
        } catch (err) {
            console.error("Error in connection action:", err);
            setError("An error occurred. Please try again.");
        }
    };

    const handleProfileUploadSuccess = () => {
        setIsUploadModalOpen(false); 
        fetchProfileData(); 
    };

    const handleReferralToggle = async (e) => {
        const newValue = e.target.checked ? 1 : 0;
        try {
            await updateProfileDetails({
                headline: profile.headline,
                summary: profile.summary,
                open_to_referrals: newValue
            });
            setProfile(prev => ({ ...prev, open_to_referrals: newValue }));
        } catch (err) {
            console.error("Failed to update referral setting:", err);
            alert("Failed to save referral setting.");
        }
    };

    const handleResumeUpload = async (e) => {
        e.preventDefault();
        if (!selectedResumeFile) return;

        setResumeUploading(true);
        const formData = new FormData();
        formData.append('resumeFile', selectedResumeFile);

        try {
            await uploadResume(formData);
            setSelectedResumeFile(null);
            const fileInput = document.getElementById('resume-file-input');
            if (fileInput) fileInput.value = '';
            fetchResumes();
        } catch (err) {
            console.error("Resume Upload Error:", err);
            alert("Failed to upload resume.");
        } finally {
            setResumeUploading(false);
        }
    };

    const handleSetDefault = async (resumeId) => {
        try {
            await setDefaultResume(resumeId);
            fetchResumes();
        } catch (err) {
            console.error("Set Default Resume Error:", err);
        }
    };

    const handleDeleteResume = async (resumeId) => {
        try {
            await deleteResume(resumeId);
            fetchResumes();
        } catch (err) {
            console.error("Delete Resume Error:", err);
        }
    };

    const renderActionButtons = () => {
        if (isSelf) {
            return (
                <button 
                    className="connect-button connected" 
                    onClick={() => setIsUploadModalOpen(true)}
                >
                    Edit Profile
                </button>
            );
        }

        if (!profile) return null;

        switch (profile.connectionStatus) {
            case 'not_connected':
                return <button className="connect-button not_connected" onClick={handleConnectionAction}>Connect</button>;
            case 'pending_sent':
                return <button className="connect-button pending_sent" disabled>Request Sent</button>;
            case 'pending_received':
                return <button className="connect-button pending_received" onClick={handleConnectionAction}>Accept</button>;
            case 'connected':
                return <button className="message-button" onClick={() => navigate(`/messages/${userId}`)}>Message</button>;
            default:
                return null;
        }
    };

    const handlePostCreated = () => {
        setIsPostModalOpen(false);
    };

    const getRoleDisplay = (description) => {
        if (description === '0') {
            return "Employer";
        } else if (description === '1') {
            return "Employee";
        }
        return "Role not specified";
    };

    // Show loading/error states...

    if (loading) {
        return (
            <div>
                <Navbar />
                <div className="page-layout">
                    <LeftSidebar onOpenCreatePostModal={() => setIsPostModalOpen(true)} />
                    <main className="profile-container"><div>Loading profile...</div></main>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div>
                <Navbar />
                <div className="page-layout">
                    <LeftSidebar onOpenCreatePostModal={() => setIsPostModalOpen(true)} />
                    <main className="profile-container"><div style={{ color: 'red' }}>{error}</div></main>
                </div>
            </div>
        );
    }

    // Show main content
    return (
        <div>
            <Navbar />
            
            {/* Sidebar Create Post Modal */}
            <Modal isOpen={isPostModalOpen} onClose={() => setIsPostModalOpen(false)}>
                <CreatePostForm onPostCreated={handlePostCreated} />
            </Modal>
            
            {/* Edit Profile Modal */}
            <EditProfileModal 
                isOpen={isUploadModalOpen}
                onClose={() => setIsUploadModalOpen(false)}
                onUpdateSuccess={handleProfileUploadSuccess}
                currentHeadline={profile?.headline}
                currentSummary={profile?.summary}
            />

            <div className="page-layout">
                <LeftSidebar onOpenCreatePostModal={() => setIsPostModalOpen(true)} />
                
                <main className="profile-container">
                    <div className="profile-card">
                        
                        {/* 🌟 PROFILE PICTURE DISPLAY LOGIC (WITH CIRCLE STYLES) 🌟 */}
                        <div className="profile-picture-container">
                            {profile.profile_image_url ? (
                                <img 
                                    src={`http://localhost:3001/${profile.profile_image_url}`} 
                                    alt={`${profile.name}'s profile`} 
                                    className="profile-picture"
                                    // 🌟 INLINE STYLES FOR CIRCLE AND SIZE 🌟
                                    style={{ 
                                        width: '96px', 
                                        height: '96px', 
                                        borderRadius: '50%', 
                                        objectFit: 'cover',
                                        border: '3px solid #0077b5'
                                    }}
                                />
                            ) : (
                                <FaUserCircle 
                                    className="profile-picture-placeholder" 
                                    size={96} 
                                    color="#0077b5" 
                                    style={{ borderRadius: '50%', border: '3px solid #0077b5' }}
                                />
                            )}
                        </div>
                        {/* ----------------------------------- */}

                        <h1>{profile.name}</h1>
                        <p className="profile-headline">{profile.headline || "No headline provided"}</p>
                        
                        <p className="profile-role" style={{ color: '#555', marginBottom: '10px' }}>
                            Role: {getRoleDisplay(profile.description)}
                        </p>
                        
                        {isSelf ? (
                            <div style={{ margin: '8px 0 12px 0', padding: '8px 12px', background: 'rgba(1,107,97,0.05)', borderRadius: '8px', border: '1px solid rgba(1,107,97,0.1)', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                                <input 
                                    type="checkbox" 
                                    id="referral-opt-in"
                                    checked={profile.open_to_referrals === 1}
                                    onChange={handleReferralToggle}
                                    style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                                />
                                <label htmlFor="referral-opt-in" style={{ cursor: 'pointer', fontSize: '0.92rem', fontWeight: '600', color: 'var(--primary-green)' }}>
                                    Announce I am open to giving referrals
                                </label>
                            </div>
                        ) : (
                            profile.open_to_referrals === 1 && (
                                <div style={{ margin: '8px 0 12px 0', display: 'inline-block' }}>
                                    <span style={{ background: '#e8f5e9', color: '#2e7d32', padding: '4px 10px', borderRadius: '4px', fontSize: '0.85rem', fontWeight: 'bold' }}>
                                        ✓ Open to giving referrals
                                    </span>
                                </div>
                            )
                        )}

                        <div style={{ marginBottom: '10px' }}>
                            <Link to="/connections" className="profile-connections">
                                {connectionCount} {connectionCount === 1 ? 'Connection' : 'Connections'}
                            </Link>
                        </div>

                        <div className="profile-actions">
                            {renderActionButtons()}
                        </div>
                        
                        <div className="profile-summary">
                            <h2>About</h2>
                            <p>{profile.summary || "No summary provided."}</p>
                        </div>

                        {isSelf && (
                            <div className="profile-resumes" style={{ marginTop: '25px', borderTop: '1px solid #eee', paddingTop: '20px' }}>
                                <h2>Manage Resumes</h2>
                                
                                <form onSubmit={handleResumeUpload} style={{ display: 'flex', gap: '10px', marginBottom: '20px', alignItems: 'center' }}>
                                    <input 
                                        type="file" 
                                        id="resume-file-input"
                                        accept=".pdf,.doc,.docx"
                                        onChange={(e) => setSelectedResumeFile(e.target.files[0])}
                                        style={{ fontSize: '0.9rem' }}
                                    />
                                    <button 
                                        type="submit" 
                                        disabled={resumeUploading || !selectedResumeFile}
                                        style={{ padding: '8px 15px', background: '#0073b1', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 'bold' }}
                                    >
                                        {resumeUploading ? 'Uploading...' : 'Upload Resume'}
                                    </button>
                                </form>

                                <div className="resume-list">
                                    {resumes.map(r => (
                                        <div key={r.resume_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', background: '#f9f9f9', border: '1px solid #eee', borderRadius: '6px', marginBottom: '10px' }}>
                                            <div>
                                                <span style={{ fontWeight: 'bold', fontSize: '0.95rem', color: '#333' }}>{r.filename}</span>
                                                {r.is_default === 1 && (
                                                    <span style={{ marginLeft: '10px', padding: '2px 8px', background: '#e1f5fe', color: '#0288d1', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold' }}>Default</span>
                                                )}
                                                <div style={{ fontSize: '0.8rem', color: '#666', marginTop: '4px' }}>
                                                    Uploaded: {new Date(r.created_at).toLocaleDateString()}
                                                </div>
                                            </div>
                                            <div style={{ display: 'flex', gap: '10px' }}>
                                                {r.is_default !== 1 && (
                                                    <button 
                                                        onClick={() => handleSetDefault(r.resume_id)}
                                                        style={{ padding: '6px 12px', background: '#fff', border: '1px solid #ccc', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem', color: '#333' }}
                                                    >
                                                        Set Default
                                                    </button>
                                                )}
                                                <button 
                                                    onClick={() => handleDeleteResume(r.resume_id)}
                                                    style={{ padding: '6px 12px', background: '#ffebee', color: '#c62828', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 'bold' }}
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                    {resumes.length === 0 && (
                                        <p style={{ fontStyle: 'italic', color: '#666', fontSize: '0.9rem' }}>No resumes uploaded yet. Upload a resume to apply directly to jobs.</p>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* User Posts Section */}
                        <div className="profile-posts" style={{ marginTop: '25px', borderTop: '1px solid #eee', paddingTop: '20px' }}>
                            <h2 style={{ marginBottom: '15px' }}>Posts by {profile.name}</h2>
                            <div className="post-list">
                                {userPosts.length === 0 ? (
                                    <p style={{ fontStyle: 'italic', color: 'rgba(255, 255, 255, 0.7)', fontSize: '0.9rem' }}>No posts made yet.</p>
                                ) : (
                                    userPosts.map(post => (
                                        <Post key={post.post_id} post={post} />
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                </main>
                
                <aside className="right-sidebar">
                    {/* Placeholder */}
                </aside>
            </div>
        </div>
    );
}

export default ProfilePage;