import api from './api';

export const notificationService = {
  async list(unreadOnly = false) {
    const { data } = await api.get('/notifications', { params: { unreadOnly } });
    return data.data;
  },
  async getUnreadCount() {
    const { data } = await api.get('/notifications/unread-count');
    return data.data.unreadCount;
  },
  async markAsRead(id) {
    const { data } = await api.patch(`/notifications/${id}/read`);
    return data.data;
  },
  async markAllAsRead() {
    const { data } = await api.patch('/notifications/read-all');
    return data.data;
  },
};
