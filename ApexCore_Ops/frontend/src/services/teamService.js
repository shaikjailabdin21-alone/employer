import api, { withStepUp } from './api';

export const teamService = {
  async listDepartments(includeArchived = false) {
    const { data } = await api.get('/departments', { params: { includeArchived } });
    return data.data.departments;
  },
  async createDepartment(payload, stepUpAuth) {
    const { data } = await api.post('/departments', payload, withStepUp(stepUpAuth));
    return data;
  },
  async updateDepartment(id, payload, stepUpAuth) {
    const { data } = await api.patch(`/departments/${id}`, payload, withStepUp(stepUpAuth));
    return data;
  },
  async list(includeArchived = false) {
    const { data } = await api.get('/teams', { params: { includeArchived } });
    return data.data.teams;
  },
  async getById(id) {
    const { data } = await api.get(`/teams/${id}`);
    return data.data.team;
  },
  async create(payload, stepUpAuth) {
    const { data } = await api.post('/teams', payload, withStepUp(stepUpAuth));
    return data;
  },
  async update(id, payload, stepUpAuth) {
    const { data } = await api.patch(`/teams/${id}`, payload, withStepUp(stepUpAuth));
    return data;
  },
  async assignMember(teamId, employeeId) {
    const { data } = await api.post(`/teams/${teamId}/members`, { employeeId });
    return data;
  },
  async removeMember(teamId, employeeId, reason) {
    const { data } = await api.delete(`/teams/${teamId}/members/${employeeId}`, { data: { reason } });
    return data;
  },
};
