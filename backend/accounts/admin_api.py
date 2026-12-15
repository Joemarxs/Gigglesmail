"""Staff-only user management for the in-app admin page: who is signed up, who is online, and what they have paid for."""
from datetime import timedelta

from django.db.models import Count, F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from wallet.models import Payment

from .models import AdminEmail, User
from .services import delete_user

STAFF = [permissions.IsAdminUser]
ONLINE_WINDOW = timedelta(minutes=5)
PAGE = 30


def _row(user, now):
    seen = user.last_seen
    return {
        "id": user.id, "email": user.email, "display_name": user.display_name, "phone": user.phone,
        "is_staff": user.is_staff, "is_active": user.is_active,
        "date_joined": user.date_joined, "last_login": user.last_login, "last_seen": seen,
        "online": bool(seen and now - seen <= ONLINE_WINDOW),
        "cards": user.card_total, "paid": user.paid_total,
    }


def _detail(user):
    now = timezone.now()
    data = _row(user, now)
    data["payments"] = [
        {"id": p.id, "label": p.label, "amount": p.amount, "currency": p.currency, "status": p.status, "created_at": p.created_at}
        for p in user.payments.all()[:8]
    ]
    return data


def _users():
    return User.objects.annotate(card_total=Count("cards", distinct=True),
                                 paid_total=Count("payments", filter=Q(payments__status="success"), distinct=True))


def _may_not_touch(request, user, verb):
    if user.pk == request.user.pk:
        return Response({"detail": f"You can't {verb} your own account."}, status=status.HTTP_400_BAD_REQUEST)
    if (user.is_staff or user.is_superuser) and not request.user.is_superuser:
        return Response({"detail": f"Only a superuser can {verb} another admin."}, status=status.HTTP_403_FORBIDDEN)
    return None


class AdminUserList(APIView):
    permission_classes = STAFF

    def get(self, request):
        now = timezone.now()
        qs = _users().order_by(F("last_seen").desc(nulls_last=True), "-date_joined")
        q = request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(Q(email__icontains=q) | Q(display_name__icontains=q) | Q(phone__icontains=q))
        flt = request.query_params.get("filter", "all")
        if flt == "online":
            qs = qs.filter(last_seen__gte=now - ONLINE_WINDOW)
        elif flt == "paying":
            qs = qs.filter(paid_total__gt=0)
        elif flt == "notpaying":
            qs = qs.filter(paid_total=0)
        elif flt == "suspended":
            qs = qs.filter(is_active=False)
        elif flt == "staff":
            qs = qs.filter(is_staff=True)
        try:
            offset = max(0, int(request.query_params.get("offset", 0)))
        except ValueError:
            offset = 0
        total = qs.count()
        rows = [_row(u, now) for u in qs[offset:offset + PAGE]]
        stats = {
            "total": User.objects.count(),
            "online": User.objects.filter(last_seen__gte=now - ONLINE_WINDOW).count(),
            "paying": User.objects.filter(payments__status="success").distinct().count(),
            "suspended": User.objects.filter(is_active=False).count(),
        }
        return Response({"count": total, "results": rows, "stats": stats, "next_offset": offset + PAGE if offset + PAGE < total else None})


class AdminUserDetail(APIView):
    permission_classes = STAFF

    def get(self, request, pk):
        return Response(_detail(get_object_or_404(_users(), pk=pk)))

    def delete(self, request, pk):
        """Remove the account for good (cards and files). Payment records stay, unlinked."""
        user = get_object_or_404(User, pk=pk)
        blocked = _may_not_touch(request, user, "delete")
        if blocked:
            return blocked
        delete_user(user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminUserSuspend(APIView):
    """Suspend (they can't log in and their open sessions stop working) or reactivate an account."""
    permission_classes = STAFF

    def post(self, request, pk):
        user = get_object_or_404(User, pk=pk)
        suspend = bool(request.data.get("suspended", True))
        if suspend:
            blocked = _may_not_touch(request, user, "suspend")
            if blocked:
                return blocked
        user.is_active = not suspend
        user.save(update_fields=["is_active"])
        return Response(_detail(get_object_or_404(_users(), pk=pk)))


class AdminEmailView(APIView):
    """GET: what has been sent. POST: send a message to everyone, to chosen people, or a test to yourself."""
    permission_classes = STAFF

    @staticmethod
    def _row(m):
        return {"id": m.id, "audience": m.audience, "subject": m.subject, "recipient_count": m.recipient_count,
                "sent_count": m.sent_count, "failed_count": m.failed_count, "finished": m.finished, "last_error": m.last_error,
                "sent_by": m.sent_by.email if m.sent_by else None, "created_at": m.created_at}

    def get(self, request):
        return Response([self._row(m) for m in AdminEmail.objects.select_related("sent_by")[:30]])

    def post(self, request):
        from .broadcast import MAX_ALL, MAX_SELECTED, start_send
        from cards.models import SiteSettings
        d = request.data
        subject = " ".join(str(d.get("subject") or "").split())
        message = str(d.get("message") or "").replace("\r\n", "\n").strip()
        audience = d.get("audience")
        if not subject or len(subject) > 150:
            return Response({"detail": "Write a subject of up to 150 letters."}, status=status.HTTP_400_BAD_REQUEST)
        if not message or len(message) > 10000:
            return Response({"detail": "Write a message of up to 10,000 letters."}, status=status.HTTP_400_BAD_REQUEST)
        live = User.objects.filter(is_active=True).exclude(email="")
        if audience == AdminEmail.Audience.TEST:
            users = [request.user]
        elif audience == AdminEmail.Audience.ALL:
            users = list(live[:MAX_ALL + 1])
            if len(users) > MAX_ALL:
                return Response({"detail": f"That is more than {MAX_ALL} people. Send to chosen people instead."}, status=status.HTTP_400_BAD_REQUEST)
        elif audience == AdminEmail.Audience.SELECTED:
            ids = d.get("user_ids")
            if not isinstance(ids, list) or not ids or len(ids) > MAX_SELECTED or not all(isinstance(i, int) for i in ids):
                return Response({"detail": f"Choose between 1 and {MAX_SELECTED} people."}, status=status.HTTP_400_BAD_REQUEST)
            users = list(live.filter(pk__in=ids))
            if not users:
                return Response({"detail": "None of the chosen people can receive email (suspended or removed)."}, status=status.HTTP_400_BAD_REQUEST)
        else:
            return Response({"detail": "Choose who to send to."}, status=status.HTTP_400_BAD_REQUEST)
        record = AdminEmail.objects.create(sent_by=request.user, audience=audience, subject=subject, message=message, recipient_count=len(users))
        start_send(record, users, SiteSettings.get().support_email)
        return Response(self._row(record), status=status.HTTP_201_CREATED)
