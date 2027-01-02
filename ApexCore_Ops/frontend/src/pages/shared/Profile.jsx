import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { User, Save, Building2, Network, Calendar, BadgeCheck, KeyRound, ShieldCheck, LogOut, Award, Plus, Download, Trash2, Edit3 } from 'lucide-react';
import { employeeService } from '../../services/employeeService';
import { certificateService } from '../../services/certificateService';
import { authService } from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../services/api';
import { useNotifications } from '../../context/NotificationContext';
import { formatDate, formatBytes, ROLE_LABELS, getStatusBadgeClass } from '../../utils/formatters';
import ModuleHub from '../../components/common/ModuleHub';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';

const HASH_TO_TAB = {
  '#personal-profile': 'personal',
  '#certificates': 'certificates',
  '#account-security': 'security',
};

export default function Profile() {
  const { user: authUser, logout, refreshSession } = useAuth();
  const { addToast } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [certError, setCertError] = useState('');
  const [saving, setSaving] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [deletingCertId, setDeletingCertId] = useState('');
  const [form, setForm] = useState({ phone: '', address: '', skills: '', emergencyName: '', emergencyRelation: '', emergencyPhone: '' });

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPw, setSavingPw] = useState(false);

  const [certs, setCerts] = useState([]);
  const [certOpen, setCertOpen] = useState(false);
  const [editingCert, setEditingCert] = useState(null);
  const [savingCert, setSavingCert] = useState(false);
  const [certFile, setCertFile] = useState(null);
  const [certForm, setCertForm] = useState({
    title: '',
    issuer: '',
    notes: '',
  });

  const load = async () => {
    setLoading(true);
    setLoadError('');
    setCertError('');
    try {
      const data = await employeeService.getMe();
      setProfile(data);
      const emp = data.employee;
      if (emp) {
        setForm({
          phone: emp.phone || '',
          address: emp.address || '',
          skills: (emp.skills || []).join(', '),
          emergencyName: emp.emergencyContact?.name || '',
          emergencyRelation: emp.emergencyContact?.relation || '',
          emergencyPhone: emp.emergencyContact?.phone || '',
        });
      }
      try {
        setCerts(await certificateService.list({ scope: 'own' }));
      } catch (certErr) {
        setCertError(getApiErrorMessage(certErr, 'Unable to load certificates.'));
      }
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setLoadError(msg);
      addToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Translate legacy #hash anchors cleanly into ?tab= parameters for backwards compatibility.
  useEffect(() => {
    const mappedTab = HASH_TO_TAB[location.hash];
    if (mappedTab) {
      const next = new URLSearchParams(searchParams);
      next.set('tab', mappedTab);
      setSearchParams(next, { replace: true });
      navigate({ pathname: location.pathname, search: `?${next.toString()}`, hash: '' }, { replace: true });
    }
  }, [location.hash, location.pathname, navigate, searchParams, setSearchParams]);

  const tabs = useMemo(
    () => [
      {
        id: 'personal',
        label: 'Personal Information',
        icon: User,
        description: 'View your identity, organizational placement, team history, and update contact details.',
      },
      {
        id: 'certificates',
        label: 'Certificates',
        icon: Award,
        description: 'Upload and manage your certifications — visible to you and Administrators.',
        badge: certs.length,
      },
      {
        id: 'security',
        label: 'Account Security',
        icon: KeyRound,
        description: 'Change your login password and monitor or revoke active sessions.',
      },
    ],
    [certs.length]
  );

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await employeeService.updateMe({
        phone: form.phone,
        address: form.address,
        skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
        emergencyContact: {
          name: form.emergencyName,
          relation: form.emergencyRelation,
          phone: form.emergencyPhone,
        },
      });
      addToast('Profile updated successfully.', 'success');
      load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      addToast('New passwords do not match.', 'error');
      return;
    }
    setSavingPw(true);
    try {
      await authService.changePassword(pwForm);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      addToast('Login password changed and prior sessions invalidated.', 'success');
      await refreshSession();
      await load();
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSavingPw(false);
    }
  };

  const handleLogoutAll = async () => {
    setLoggingOutAll(true);
    try {
      await authService.logoutAll();
      await logout();
      addToast('All active sessions signed out.', 'success');
      navigate('/login');
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setLoggingOutAll(false);
    }
  };

  const openAddCertificate = () => {
    setEditingCert(null);
    setCertFile(null);
    setCertForm({ title: '', issuer: '', notes: '' });
    setCertOpen(true);
  };

  const openEditCertificate = (cert) => {
    setEditingCert(cert);
    setCertFile(null);
    setCertForm({
      title: cert.title || '',
      issuer: cert.issuer || '',
      notes: cert.notes || '',
    });
    setCertOpen(true);
  };

  const closeCertificateModal = () => {
    setCertOpen(false);
    setEditingCert(null);
    setCertFile(null);
  };

  const handleSaveCertificate = async (e) => {
    e.preventDefault();
    if (certForm.title.trim().length < 2) {
      addToast('Certificate Name must be at least 2 characters.', 'error');
      return;
    }
    if (certForm.issuer.trim().length < 2) {
      addToast('Issued By must be at least 2 characters.', 'error');
      return;
    }
    setSavingCert(true);
    try {
      const fd = new FormData();
      fd.append('title', certForm.title.trim());
      fd.append('issuer', certForm.issuer.trim());
      fd.append('notes', certForm.notes.trim());
      if (certFile) fd.append('file', certFile);
      if (editingCert) {
        await certificateService.update(editingCert._id, fd);
        addToast('Certificate updated successfully.', 'success');
      } else {
        await certificateService.create(fd);
        addToast('Certificate added successfully.', 'success');
      }
      closeCertificateModal();
      setCerts(await certificateService.list({ scope: 'own' }));
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setSavingCert(false);
    }
  };

  const handleDownloadCertificate = async (cert) => {
    try {
      await certificateService.download(cert._id, cert.file.originalName);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to download certificate file.'), 'error');
    }
  };

  const handleDeleteCertificate = async (id) => {
    setDeletingCertId(id);
    try {
      await certificateService.remove(id);
      addToast('Certificate removed.', 'success');
      setCerts((prev) => prev.filter((c) => c._id !== id));
    } catch (err) {
      addToast(getApiErrorMessage(err), 'error');
    } finally {
      setDeletingCertId('');
    }
  };

  if (loading) return <Loader label="Loading your profile..." />;

  if (loadError && !profile) {
    return (
      <div className="fade-in">
        <div className="alert alert-error" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span>{loadError}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={load}>Retry</button>
        </div>
      </div>
    );
  }

  const user = profile?.user || authUser;
  const employee = profile?.employee;

  return (
    <>
      <ModuleHub
        title="My Profile"
        description="Personal details, certificates, login password, and active session controls."
        tabs={tabs}
        defaultTab="personal"
      >
        {(activeTab) => {
          if (activeTab === 'certificates') {
            return (
              <div className="glass-card">
                <div className="card-header">
                  <div>
                    <div className="card-title"><Award size={18} color="#e5e5e5" /> My Certificates</div>
                    <div className="card-subtitle">Upload and manage your certifications — visible to you and Administrators</div>
                  </div>
                  {employee && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={openAddCertificate}>
                      <Plus size={15} /> Add Certificate
                    </button>
                  )}
                </div>
                {certError && (
                  <div className="alert alert-error" style={{ marginBottom: 14 }}>
                    <span>{certError}</span>
                  </div>
                )}
                {certs.length === 0 && !certError ? (
                  <div className="empty-state" style={{ padding: 28 }}>
                    <Award size={32} opacity={0.4} />
                    <div style={{ fontSize: '0.88rem' }}>No certificates uploaded yet.</div>
                  </div>
                ) : (
                  <div className="activity-list">
                    {certs.map((c) => (
                      <div key={c._id} className="activity-item" style={{ flexWrap: 'wrap', gap: 10 }}>
                        <div style={{ flex: 1, minWidth: 200 }}>
                          <div style={{ fontWeight: 700 }}>{c.title}</div>
                          <div className="form-hint">
                            Issued by {c.issuer}
                            {c.file?.originalName ? ` · ${c.file.originalName}` : ''}
                            {c.file?.sizeBytes ? ` (${formatBytes(c.file.sizeBytes)})` : ''}
                          </div>
                          {c.notes && (
                            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 4, whiteSpace: 'pre-wrap' }}>
                              {c.notes}
                            </div>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEditCertificate(c)} title="Edit certificate">
                            <Edit3 size={14} /> Edit
                          </button>
                          {c.file?.storedName && (
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDownloadCertificate(c)}>
                              <Download size={14} /> Download
                            </button>
                          )}
                          <button type="button" className="btn btn-danger btn-sm" disabled={deletingCertId === c._id} onClick={() => handleDeleteCertificate(c._id)} title="Remove certificate">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          if (activeTab === 'security') {
            return (
              <div className="grid-2">
                <div className="glass-card">
                  <div className="card-header">
                    <div className="card-title"><KeyRound size={18} color="#ffffff" /> Change Login Password</div>
                  </div>
                  <form onSubmit={handleChangePassword} className="form-grid form-grid-1">
                    <div className="form-group">
                      <label className="form-label">Current Password</label>
                      <input type="password" className="form-control" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} required autoComplete="current-password" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">New Password</label>
                      <input type="password" className="form-control" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} required autoComplete="new-password" />
                      <span className="form-hint">You may use any password (1–128 characters).</span>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Confirm New Password</label>
                      <input type="password" className="form-control" value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} required autoComplete="new-password" />
                    </div>
                    <button type="submit" className="btn btn-primary" disabled={savingPw}>
                      {savingPw ? 'Updating...' : 'Update Password'}
                    </button>
                  </form>
                </div>

                <div className="glass-card">
                  <div className="card-header">
                    <div className="card-title"><ShieldCheck size={18} color="#ffffff" /> Session Status</div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div className="activity-item">
                      <span className="form-hint">Account Status</span>
                      <span className="badge badge-success">{user?.accountStatus || 'Active'}</span>
                    </div>
                    <div className="activity-item">
                      <span className="form-hint">Account Approval</span>
                      <span className="badge badge-success">{user?.isApproved ? 'Approved' : user?.approvalStatus || 'Pending'}</span>
                    </div>
                    <div className="activity-item">
                      <span className="form-hint">Session Version</span>
                      <span className="mono">v{user?.sessionVersion ?? 0}</span>
                    </div>
                    <div className="activity-item">
                      <span className="form-hint">Last Password Change</span>
                      <span>{formatDate(user?.passwordChangedAt, true)}</span>
                    </div>
                    <div style={{ paddingTop: 10 }}>
                      <button type="button" className="btn btn-danger" style={{ width: '100%' }} disabled={loggingOutAll} onClick={handleLogoutAll}>
                        <LogOut size={16} /> {loggingOutAll ? 'Signing Out...' : 'Sign Out All Devices & Invalidate Sessions'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div className="grid-asymmetric">
              <div className="glass-card">
                <div className="card-header">
                  <div className="card-title"><User size={18} color="#ffffff" /> Identity &amp; Placement</div>
                  <span className={getStatusBadgeClass(employee?.employmentStatus || 'active')}>
                    {employee?.employmentStatus || 'Active'}
                  </span>
                </div>
                <div className="form-grid" style={{ gap: 16 }}>
                  <div><div className="form-hint">Full Name</div><div style={{ fontWeight: 600 }}>{user?.name}</div></div>
                  <div><div className="form-hint">Employee ID</div><div className="mono" style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{employee?.employeeId || '—'}</div></div>
                  <div><div className="form-hint">Email</div><div>{user?.email}</div></div>
                  <div><div className="form-hint">Username</div><div className="mono">@{user?.username}</div></div>
                  <div><div className="form-hint">Access Role</div><div><span className="badge badge-purple">{ROLE_LABELS[user?.role] || user?.role}</span></div></div>
                  <div><div className="form-hint">Designation / Role</div><div>{employee?.designation || '—'}</div></div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Building2 size={16} color="#e5e5e5" />
                    <div><div className="form-hint">Department</div><div>{employee?.department?.name || '—'}</div></div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Network size={16} color="#d4d4d4" />
                    <div><div className="form-hint">Primary Team</div><div>{employee?.primaryTeam?.name || 'Unassigned'}</div></div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Calendar size={16} color="#ffffff" />
                    <div><div className="form-hint">Joining Date</div><div>{formatDate(employee?.joiningDate)}</div></div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <BadgeCheck size={16} color="#ffffff" />
                    <div><div className="form-hint">Last Login</div><div>{formatDate(user?.lastLoginAt, true)}</div></div>
                  </div>
                </div>

                {employee?.teamHistory?.length > 0 && (
                  <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 10 }}>Team History</div>
                    <div className="activity-list">
                      {employee.teamHistory.map((h, i) => (
                        <div key={i} className="activity-item">
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{h.teamName} ({h.roleInTeam})</div>
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                              {formatDate(h.joinedAt)} → {h.leftAt ? formatDate(h.leftAt) : 'Present'} {h.reason ? `· ${h.reason}` : ''}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="glass-card">
                <div className="card-header">
                  <div className="card-title">Update Contact Information</div>
                </div>
                {!employee ? (
                  <p className="form-hint">No linked employee profile available for editing.</p>
                ) : (
                  <form onSubmit={handleSave} className="form-grid form-grid-1">
                    <div className="form-group">
                      <label className="form-label">Phone</label>
                      <input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Address</label>
                      <textarea className="form-control" rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Skills (comma separated)</label>
                      <input className="form-control" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} placeholder="React, Node.js, Security" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Emergency Contact Name</label>
                      <input className="form-control" value={form.emergencyName} onChange={(e) => setForm({ ...form, emergencyName: e.target.value })} />
                    </div>
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Relation</label>
                        <input className="form-control" value={form.emergencyRelation} onChange={(e) => setForm({ ...form, emergencyRelation: e.target.value })} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Emergency Phone</label>
                        <input className="form-control" value={form.emergencyPhone} onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })} />
                      </div>
                    </div>
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      <Save size={16} />
                      <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          );
        }}
      </ModuleHub>

      <Modal
        isOpen={certOpen}
        onClose={closeCertificateModal}
        title={editingCert ? 'Edit Certificate' : 'Add Certificate'}
        icon={<Award size={18} color="#e5e5e5" />}
      >
        <form onSubmit={handleSaveCertificate} className="form-grid form-grid-1">
          <div className="form-group">
            <label className="form-label" htmlFor="cert-name">Certificate Name *</label>
            <input
              id="cert-name"
              className="form-control"
              required
              minLength={2}
              maxLength={160}
              placeholder="e.g., AWS Certified Developer"
              value={certForm.title}
              onChange={(e) => setCertForm({ ...certForm, title: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="cert-issuer">Issued By *</label>
            <input
              id="cert-issuer"
              className="form-control"
              required
              minLength={2}
              maxLength={140}
              placeholder="e.g., Amazon Web Services"
              value={certForm.issuer}
              onChange={(e) => setCertForm({ ...certForm, issuer: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="cert-document">Certificate Document (Optional)</label>
            <input
              id="cert-document"
              type="file"
              className="form-control"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
              onChange={(e) => setCertFile(e.target.files?.[0] || null)}
            />
            <span className="form-hint">
              Supported: PDF, PNG, JPG, WEBP, DOC, DOCX · Max 10 MB.
              {editingCert?.file?.originalName ? ` Current file: ${editingCert.file.originalName} (leave empty to keep).` : ''}
            </span>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="cert-description">Description (Optional)</label>
            <textarea
              id="cert-description"
              className="form-control"
              rows={3}
              maxLength={600}
              placeholder="Brief summary of skills or achievement covered..."
              value={certForm.notes}
              onChange={(e) => setCertForm({ ...certForm, notes: e.target.value })}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={closeCertificateModal} disabled={savingCert}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={savingCert}>
              {savingCert ? 'Saving...' : editingCert ? 'Update Certificate' : 'Save Certificate'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
