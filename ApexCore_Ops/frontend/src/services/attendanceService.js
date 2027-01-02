import api from './api';

export const attendanceService = {
  async getMy() {
    const { data } = await api.get('/attendance/my');
    return data.data;
  },
  async checkIn(payload = {}) {
    const { data } = await api.post('/attendance/check-in', payload);
    return data;
  },
  async checkOut(payload = {}) {
    const { data } = await api.post('/attendance/check-out', payload);
    return data;
  },
  async list(params = {}) {
    const { data } = await api.get('/attendance', { params });
    return data.data;
  },
  async upsert(payload) {
    const { data } = await api.post('/attendance', payload);
    return data;
  },
  async update(id, payload) {
    const { data } = await api.patch(`/attendance/${id}`, payload);
    return data;
  },
};
