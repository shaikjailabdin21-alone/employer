import api from './api';

export const certificateService = {
  async list(params = {}) {
    const { data } = await api.get('/certificates', { params });
    return data.data.certificates;
  },
  async create(formData) {
    const { data } = await api.post('/certificates', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  async update(id, formData) {
    const { data } = await api.patch(`/certificates/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  async download(id, filename) {
    const response = await api.get(`/certificates/${id}/download`, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename || 'certificate');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
  async remove(id) {
    const { data } = await api.delete(`/certificates/${id}`);
    return data;
  },
};
