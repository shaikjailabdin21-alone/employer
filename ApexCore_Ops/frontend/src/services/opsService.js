import api, { withStepUp } from './api';

export const opsService = {
  // Tests & Results
  async listTests(params = {}) {
    const { data } = await api.get('/tests', { params });
    return data.data.tests;
  },
  async createTest(payload) {
    const { data } = await api.post('/tests', payload);
    return data;
  },
  async updateTest(id, payload) {
    const { data } = await api.patch(`/tests/${id}`, payload);
    return data;
  },
  async listResults(params = {}) {
    const { data } = await api.get('/results', { params });
    return data.data.results;
  },
  async selectSubjects(payload) {
    const { data } = await api.post('/results/select-subjects', payload);
    return data;
  },
  async saveMarks(payload) {
    const { data } = await api.post('/results/marks', payload);
    return data;
  },
  async getEmployeeAssessmentProfile(employeeId) {
    const { data } = await api.get(`/results/employee/${employeeId}/profile`);
    return data.data;
  },
  async updateEmployeeAssessmentProfile(employeeId, payload) {
    const { data } = await api.patch(`/results/employee/${employeeId}/assessment-profile`, payload);
    return data;
  },
  async exportResultsCsv(params = {}) {
    const response = await api.get('/results/export', {
      params,
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'apexcore-marks-results.csv');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  // Policies
  async listPolicies(params = {}) {
    const { data } = await api.get('/policies', { params });
    return data.data.policies;
  },
  async getPolicyAcknowledgements(id) {
    const { data } = await api.get(`/policies/${id}/acknowledgements`);
    return data.data;
  },
  async createPolicy(payload, stepUpAuth) {
    const { data } = await api.post('/policies', payload, withStepUp(stepUpAuth));
    return data;
  },
  async updatePolicy(id, payload, stepUpAuth) {
    const { data } = await api.patch(`/policies/${id}`, payload, withStepUp(stepUpAuth));
    return data;
  },
  async acknowledgePolicy(id) {
    const { data } = await api.post(`/policies/${id}/acknowledge`);
    return data;
  },

  // Requests
  async listRequests(params = {}) {
    const { data } = await api.get('/requests', { params });
    return data.data.requests;
  },
  async createRequest(payload) {
    const { data } = await api.post('/requests', payload);
    return data;
  },
  async respondToRequest(id, payload) {
    const { data } = await api.patch(`/requests/${id}/respond`, payload);
    return data;
  },

  // Feedback
  async listFeedback(params = {}) {
    const { data } = await api.get('/feedback', { params });
    return data.data.feedback;
  },
  async submitFeedback(payload) {
    const { data } = await api.post('/feedback', payload);
    return data;
  },
  async reviewFeedback(id, payload) {
    const { data } = await api.patch(`/feedback/${id}/review`, payload);
    return data;
  },

  // Security
  async getSecurityStatus() {
    const { data } = await api.get('/security/status');
    return data.data;
  },
  async setupStepUp(payload) {
    const { data } = await api.post('/security/step-up/setup', payload);
    return data;
  },
  async changeStepUp(payload) {
    const { data } = await api.post('/security/step-up/change', payload);
    return data;
  },
  async verifyStepUp(stepUpPassword) {
    const { data } = await api.post('/security/step-up/verify', { stepUpPassword });
    return data.data;
  },
  async systemReset(payload, stepUpAuth) {
    const { data } = await api.post('/security/system-reset', payload, withStepUp(stepUpAuth));
    return data;
  },

  // Audit (Read-only)
  async listAuditLogs(params = {}) {
    const { data } = await api.get('/audit', { params });
    return data;
  },
  async verifyAuditIntegrity() {
    const { data } = await api.get('/audit/verify-integrity');
    return data.data;
  },

  // Backups
  async listBackups() {
    const { data } = await api.get('/backups');
    return data.data;
  },
  async createBackup(payload, stepUpAuth) {
    const { data } = await api.post('/backups', payload, withStepUp(stepUpAuth));
    return data;
  },
  async verifyBackup(id) {
    const { data } = await api.post(`/backups/${id}/verify`);
    return data;
  },
  async restoreBackup(id, stepUpAuth) {
    const { data } = await api.post(`/backups/${id}/restore`, {}, withStepUp(stepUpAuth));
    return data;
  },
  async toggleBackupRetention(id, retentionProtected, stepUpAuth) {
    const { data } = await api.patch(`/backups/${id}/retention`, { retentionProtected }, withStepUp(stepUpAuth));
    return data;
  },
  async deleteBackup(id, stepUpAuth) {
    const { data } = await api.delete(`/backups/${id}`, withStepUp(stepUpAuth));
    return data;
  },
  async downloadBackup(id, filename, stepUpAuth) {
    const response = await api.get(`/backups/${id}/download`, {
      ...withStepUp(stepUpAuth),
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename || 'backup.enc');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
