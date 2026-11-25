const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const notifCtrl = require('../controllers/notificationController');

router.use(protect);

// API-081: List notifications
router.get('/', notifCtrl.getNotifications);

// API-082: Mark single notification as read
router.patch('/:id/read', notifCtrl.markAsRead);

// API-083: Mark all notifications as read
router.post('/read-all', notifCtrl.markAllAsRead);

// API-084: Delete single notification
router.delete('/:id', notifCtrl.deleteNotification);

// API-085: Clear all notifications
router.delete('/', notifCtrl.clearAllNotifications);

// API-086: Get notification preferences
router.get('/preferences', notifCtrl.getNotificationPreferences);

// API-087: Update notification preferences
router.put('/preferences', notifCtrl.updateNotificationPreferences);

// API-088: Send test notification alert
router.post('/test', notifCtrl.sendTestNotification);

// API-089: Get unread notifications count
router.get('/unread-count', notifCtrl.getUnreadCount);

// API-090: Filter notifications by type
router.get('/filter/by-type', notifCtrl.getNotificationsByType);

module.exports = router;
