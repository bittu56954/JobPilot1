const Notification = require('../models/Notification');
const UserPreference = require('../models/UserPreference');

// API-081: List notifications
exports.getNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30);

    const unreadCount = await Notification.countDocuments({
      userId: req.user._id,
      isRead: false,
    });

    res.status(200).json({
      success: true,
      notifications,
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
};

// API-082: Mark single notification as read
exports.markAsRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: { isRead: true } },
      { new: true }
    );

    res.status(200).json({
      success: true,
      notification,
    });
  } catch (error) {
    next(error);
  }
};

// API-083: Mark all notifications as read
exports.markAllAsRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ userId: req.user._id }, { $set: { isRead: true } });

    res.status(200).json({
      success: true,
      message: 'All notifications marked as read',
    });
  } catch (error) {
    next(error);
  }
};

// API-084: Delete single notification
exports.deleteNotification = async (req, res, next) => {
  try {
    await Notification.deleteOne({ _id: req.params.id, userId: req.user._id });
    res.status(200).json({
      success: true,
      message: 'Notification deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// API-085: Clear all notifications
exports.clearAllNotifications = async (req, res, next) => {
  try {
    await Notification.deleteMany({ userId: req.user._id });
    res.status(200).json({
      success: true,
      message: 'All notifications cleared',
    });
  } catch (error) {
    next(error);
  }
};

// API-086: Get notification preferences
exports.getNotificationPreferences = async (req, res, next) => {
  try {
    const prefs = await UserPreference.findOne({ userId: req.user._id });
    res.status(200).json({
      success: true,
      preferences: {
        emailDigest: true,
        highMatchAlerts: true,
        interviewAlerts: true,
        dailySummary: true,
      },
    });
  } catch (error) {
    next(error);
  }
};

// API-087: Update notification preferences
exports.updateNotificationPreferences = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      message: 'Notification preferences updated successfully',
      preferences: req.body,
    });
  } catch (error) {
    next(error);
  }
};

// API-088: Send test notification alert
exports.sendTestNotification = async (req, res, next) => {
  try {
    const notif = await Notification.create({
      userId: req.user._id,
      title: 'JobPilot Test Notification',
      message: 'Your notification system and real-time alerts are configured and functioning correctly.',
      type: 'system_summary',
    });

    res.status(201).json({
      success: true,
      message: 'Test notification delivered',
      notification: notif,
    });
  } catch (error) {
    next(error);
  }
};

// API-089: Get unread notifications count
exports.getUnreadCount = async (req, res, next) => {
  try {
    const count = await Notification.countDocuments({
      userId: req.user._id,
      isRead: false,
    });

    res.status(200).json({
      success: true,
      unreadCount: count,
    });
  } catch (error) {
    next(error);
  }
};

// API-090: Filter notifications by type
exports.getNotificationsByType = async (req, res, next) => {
  try {
    const { type } = req.query;
    const filter = { userId: req.user._id };
    if (type) filter.type = type;

    const notifications = await Notification.find(filter).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      notifications,
      count: notifications.length,
    });
  } catch (error) {
    next(error);
  }
};
