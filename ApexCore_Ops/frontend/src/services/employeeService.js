import api, { withStepUp } from './api';

export const employeeService = {
  async getDashboardStats() {
    const { data } = await api.get('/employees/dashboard-stats');
    return data.data;
  },
  async getLeadership() {
    const { data } = await api.get('/employees/leadership');
    return data.data.leaders;
  },
  async list(params = {}) {
    const { data } = await api.get('/employees', { params });
    return data.data.employees;
  },
  async getById(id) {
    const { data } = await api.get(`/employees/${id}`);
    return data.data;
  },
  async getMe() {
    const { data } = await api.get('/employees/me');
    return data.data;
  },
  async updateMe(payload) {
    const { data } = await api.patch('/employees/me', payload);
    return data.data.employee;
  },
  async create(payload, stepUpAuth) {
    const { data } = await api.post('/employees', payload, withStepUp(stepUpAuth));
    return data;
  },
  async update(id, payload, stepUpAuth) {
    const { data } = await api.patch(`/employees/${id}`, payload, withStepUp(stepUpAuth));
    return data;
  },
  async getRegistrations(status = 'pending') {
    const { data } = await api.get('/employees/registrations', { params: { status } });
    return data.data.registrations;
  },
  async approveRegistration(userId, payload, stepUpAuth) {
    const { data } = await api.post(`/employees/registrations/${userId}/approve`, payload, withStepUp(stepUpAuth));
    return data;
  },
  async rejectRegistration(userId, reason, stepUpAuth) {
    const { data } = await api.post(`/employees/registrations/${userId}/reject`, { reason }, withStepUp(stepUpAuth));
    return data;
  },
  async listUsers(params = {}) {
    const { data } = await api.get('/users', { params });
    return data.data.users;
  },
  async createUser(payload, stepUpAuth) {
    const { data } = await api.post('/users', payload, withStepUp(stepUpAuth));
    return data;
  },
  async updateUser(id, payload, stepUpAuth) {
    const { data } = await api.patch(`/users/${id}`, payload, withStepUp(stepUpAuth));
    return data;
  },
};
