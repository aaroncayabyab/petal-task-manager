"""Native macOS notifications from inside Petal.app, via Apple's UserNotifications framework.

The desktop app's web view can't post notifications, so the page asks the backend
(POST /api/notify), which runs in the same process as the app. Posting through
UNUserNotificationCenter makes them appear as Petal, with Petal's icon, and macOS asks the
user for permission the first time.

Only works inside the packaged app (it needs Petal's bundle identity). Elsewhere `ready()`
is false and the caller falls back.
"""

import logging
import sys
import threading
import uuid

log = logging.getLogger("petal.notify")

_center = None
_delegate = None  # kept alive: the center only holds a weak reference


def available() -> bool:
    """Packaged macOS app (PyInstaller sets sys.frozen)."""
    return sys.platform == "darwin" and bool(getattr(sys, "frozen", False))


def setup(ask: bool = True) -> None:
    """Ask for permission and make notifications show even while Petal is in front.

    Call once at launch, on the main thread, before the window opens. The background reminder
    helper passes ask=False: it only uses permission already given in the app.
    """
    global _center, _delegate
    if not available():
        return
    try:
        import UserNotifications as UN
        from Foundation import NSObject

        class _Delegate(NSObject):
            # By default macOS hides notifications from the frontmost app; a timer ending
            # while you're looking at Petal should still show.
            def userNotificationCenter_willPresentNotification_withCompletionHandler_(self, center, notification, handler):
                handler(UN.UNNotificationPresentationOptionBanner | UN.UNNotificationPresentationOptionList | UN.UNNotificationPresentationOptionSound)

        center = UN.UNUserNotificationCenter.currentNotificationCenter()
        _delegate = _Delegate.alloc().init()
        center.setDelegate_(_delegate)

        def _answered(granted, error):
            if error is not None:
                log.warning("notification permission error: %s", error)
            log.info("notifications %s", "allowed" if granted else "not allowed")

        if ask:
            center.requestAuthorizationWithOptions_completionHandler_(
                UN.UNAuthorizationOptionAlert | UN.UNAuthorizationOptionSound, _answered
            )
        _center = center
    except Exception:  # never let notifications stop the app from opening
        log.exception("native notifications unavailable")


def ready() -> bool:
    return _center is not None


def send(title: str, body: str) -> threading.Event:
    """Post a notification; the returned event is set once macOS has taken it."""
    import UserNotifications as UN

    done = threading.Event()

    content = UN.UNMutableNotificationContent.alloc().init()
    content.setTitle_(title)
    content.setBody_(body)
    request = UN.UNNotificationRequest.requestWithIdentifier_content_trigger_(str(uuid.uuid4()), content, None)

    def _done(error):
        if error is not None:
            log.warning("notification not shown: %s", error)
        done.set()

    _center.addNotificationRequest_withCompletionHandler_(request, _done)
    return done


def spin(seconds: float) -> None:
    """Run the main run loop briefly so callbacks can arrive (for the short-lived helper)."""
    from Foundation import NSDate, NSRunLoop

    NSRunLoop.currentRunLoop().runUntilDate_(NSDate.dateWithTimeIntervalSinceNow_(seconds))
