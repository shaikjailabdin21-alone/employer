import api, { withStepUp } from './api';

export const projectService = {
  async list(params = {}) {
    const { data } = await api.get('/projects', { params });
    return data.data.projects;
  },
  async getById(id) {
    const { data } = await api.get(`/projects/${id}`);
    return data.data;
  },
  async create(payload) {
    const { data } = await api.post('/projects', payload);
    return data;
  },
  async createMine(payload) {
    const { data } = await api.post('/projects/my', payload);
    return data;
  },
  async update(id, payload) {
    const { data } = await api.patch(`/projects/${id}`, payload);
    return data;
  },
  async addMember(projectId, employeeId, roleInProject = 'member') {
    const { data } = await api.post(`/projects/${projectId}/members`, { employeeId, roleInProject });
    return data;
  },
  async removeMember(projectId, employeeId, reason) {
    const { data } = await api.delete(`/projects/${projectId}/members/${employeeId}`, { data: { reason } });
    return data;
  },
  async uploadDocument(projectId, file, description = '') {
    const formData = new FormData();
    formData.append('document', file);
    formData.append('description', description);
    const { data } = await api.post(`/projects/${projectId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  async downloadDocument(projectId, docId, filename) {
    const response = await api.get(`/projects/${projectId}/documents/${docId}/download`, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename || 'document');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
  async deleteDocument(projectId, docId, stepUpAuth) {
    const { data } = await api.delete(`/projects/${projectId}/documents/${docId}`, withStepUp(stepUpAuth));
    return data;
  },
};
