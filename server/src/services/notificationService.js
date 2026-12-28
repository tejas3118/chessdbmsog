export function createNotificationService({ notificationRepo, io = null }) {
  let ioRef = io;

  function setIo(nextIo) {
    ioRef = nextIo;
  }

  function emitToUser(userId, event, payload) {
    if (!ioRef) return;
    ioRef.to(`user:${userId}`).emit(event, payload);
  }

  function emitToAll(event, payload) {
    if (!ioRef) return;
    ioRef.emit(event, payload);
  }

  return {
    setIo,
    emitToUser,
    emitToAll,

    notify({ userId, type, payload }) {
      const notification = notificationRepo.create({ userId, type, payload });
      const unreadCount = notificationRepo.unreadCount(userId);
      emitToUser(userId, 'notification:new', { notification, unreadCount });
      return notification;
    },

    list(userId, limit = 30) {
      const notifications = notificationRepo.listForUser(userId, limit);
      const unreadCount = notificationRepo.unreadCount(userId);
      return { notifications, unreadCount };
    },

    markRead(userId, ids = null) {
      const unreadCount = notificationRepo.markRead(userId, ids);
      return { unreadCount };
    },
  };
}
